import crypto from "node:crypto";
import { NextResponse } from "next/server";
import { requireApiUser } from "@/lib/auth/guards";
import { getSql, runInTransaction, toIsoStringSafe } from "@/lib/db";
import { writeAuditLog } from "@/lib/db/audit";
import {
  createBulkNotifications,
  isAdvancedNotificationsReady,
  isPushAcceptanceSchemaReady,
  isReliabilitySchemaReady,
  recordChannelDeliveryAttempts,
  resolveRecipientsForActor,
  type BulkNotificationRow,
} from "@/lib/db/notifications";
import { dispatchPushForNotifications, type PushDispatchItem } from "@/lib/db/push";
import {
  evaluateSmsChannelPlaceholder,
  summarizeChannelResults,
} from "@/lib/notification-channels";
import {
  canRoleUsePriority,
  createCampaignSchema,
  normalizeLinkPath,
  sanitizePlainText,
} from "@/lib/notifications";

export async function GET(request: Request) {
  const auth = await requireApiUser();
  if (auth.error) return auth.error;

  const isAdmin = auth.user.role === "OWNER" || auth.user.role === "ADMIN";
  const isTeacher = auth.user.role === "TEACHER";
  if (!isAdmin && !isTeacher) {
    return NextResponse.json({ error: "forbidden" }, { status: 403 });
  }

  const sql = getSql();
  const ready = await isAdvancedNotificationsReady(sql);
  if (!ready) {
    return NextResponse.json({
      migrationPending: true,
      stats: { totalSent: 0, totalRecipients: 0, unreadTotal: 0, failedTotal: 0, draftsCount: 0 },
      items: [],
    });
  }

  const { searchParams } = new URL(request.url);
  const status = (searchParams.get("status") ?? "").trim().toUpperCase();
  const q = (searchParams.get("q") ?? "").trim().toLowerCase();

  const [rows, statsRows] = await Promise.all([
    sql<
      {
        id: string;
        title: string;
        body: string;
        category: string;
        custom_category: string | null;
        priority: string;
        link_path: string | null;
        target_mode: string;
        target_summary: Record<string, unknown>;
        include_parents: boolean;
        total_recipients: number;
        delivered_count: number;
        failed_count: number;
        read_count: number;
        status: string;
        scheduled_for: Date | string | null;
        sent_at: Date | string | null;
        created_by: string | null;
        sender_name: string | null;
        created_at: Date | string;
      }[]
    >`
      SELECT
        nc.id, nc.title, nc.body, nc.category, nc.custom_category, nc.priority,
        nc.link_path, nc.target_mode, nc.target_summary, nc.include_parents,
        nc.total_recipients, nc.delivered_count, nc.failed_count, nc.status,
        nc.scheduled_for, nc.sent_at, nc.created_by,
        u.full_name AS sender_name, nc.created_at,
        COALESCE((
          SELECT COUNT(*)::int FROM notifications n
          WHERE n.campaign_id = nc.id AND n.is_read = TRUE
        ), 0) AS read_count
      FROM notification_campaigns nc
      LEFT JOIN users u ON u.id = nc.created_by
      WHERE (${isAdmin} = TRUE OR nc.created_by = ${auth.user.id})
        AND (${status} = '' OR nc.status = ${status})
        AND (${q} = '' OR LOWER(nc.title) LIKE ${`%${q}%`} OR LOWER(nc.body) LIKE ${`%${q}%`})
      ORDER BY nc.created_at DESC
      LIMIT 100
    `,
    sql<
      {
        total_sent: number;
        total_recipients: number;
        failed_total: number;
        drafts_count: number;
      }[]
    >`
      SELECT
        COUNT(*) FILTER (WHERE status = 'SENT')::int AS total_sent,
        COALESCE(SUM(total_recipients) FILTER (WHERE status = 'SENT'), 0)::int AS total_recipients,
        COALESCE(SUM(failed_count) FILTER (WHERE status = 'SENT'), 0)::int AS failed_total,
        COUNT(*) FILTER (WHERE status = 'DRAFT')::int AS drafts_count
      FROM notification_campaigns
      WHERE (${isAdmin} = TRUE OR created_by = ${auth.user.id})
    `,
  ]);

  const unreadRows = await sql<{ unread_total: number }[]>`
    SELECT COUNT(*)::int AS unread_total
    FROM notifications n
    JOIN notification_campaigns nc ON nc.id = n.campaign_id
    WHERE n.is_read = FALSE
      AND n.archived_at IS NULL
      AND (${isAdmin} = TRUE OR nc.created_by = ${auth.user.id})
  `;

  return NextResponse.json({
    migrationPending: false,
    stats: {
      totalSent: statsRows[0]?.total_sent ?? 0,
      totalRecipients: statsRows[0]?.total_recipients ?? 0,
      unreadTotal: unreadRows[0]?.unread_total ?? 0,
      failedTotal: statsRows[0]?.failed_total ?? 0,
      draftsCount: statsRows[0]?.drafts_count ?? 0,
    },
    items: rows.map((r) => ({
      ...r,
      scheduled_for: r.scheduled_for ? toIsoStringSafe(r.scheduled_for) : null,
      sent_at: r.sent_at ? toIsoStringSafe(r.sent_at) : null,
      created_at: toIsoStringSafe(r.created_at),
    })),
  });
}

export async function POST(request: Request) {
  const auth = await requireApiUser();
  if (auth.error) return auth.error;

  const isAdmin = auth.user.role === "OWNER" || auth.user.role === "ADMIN";
  const isTeacher = auth.user.role === "TEACHER";
  if (!isAdmin && !isTeacher) {
    return NextResponse.json({ error: "forbidden" }, { status: 403 });
  }

  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ error: "invalidRequest" }, { status: 400 });
  }

  const parsed = createCampaignSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { error: "validationError", fieldErrors: parsed.error.flatten().fieldErrors },
      { status: 400 }
    );
  }

  const d = parsed.data;

  // Enforce role-based priority permission strictly from server-verified session role
  if (!canRoleUsePriority(auth.user.role, d.priority)) {
    return NextResponse.json({ error: "urgentPriorityForbidden" }, { status: 403 });
  }

  const sql = getSql();
  const [ready, reliabilityReady] = await Promise.all([
    isAdvancedNotificationsReady(sql),
    isReliabilitySchemaReady(sql),
  ]);
  if (!ready) {
    return NextResponse.json({ error: "migrationPending" }, { status: 503 });
  }

  const idempotencyKey = d.idempotencyKey?.trim() || null;

  // Idempotent duplicate-request protection (safe retry without double-creating campaigns)
  if (idempotencyKey && reliabilityReady) {
    const existing = await sql<{ id: string; status: string; delivered_count: number; total_recipients: number }[]>`
      SELECT id, status, delivered_count, total_recipients
      FROM notification_campaigns
      WHERE idempotency_key = ${idempotencyKey}
      LIMIT 1
    `;
    if (existing[0]) {
      return NextResponse.json(
        {
          ok: true,
          duplicate: true,
          id: existing[0].id,
          status: existing[0].status,
          deliveredCount: existing[0].delivered_count,
          totalRecipients: existing[0].total_recipients,
        },
        { status: 200 }
      );
    }
  }

  // Server-authoritative recipient resolution & RBAC check
  const resolved = await resolveRecipientsForActor(auth.user, d.recipients);
  if (resolved.error || !resolved.result) {
    return NextResponse.json(
      { error: resolved.error || "invalidRecipients" },
      { status: resolved.status || 400 }
    );
  }

  const target = resolved.result;
  if (
    d.action === "SEND" &&
    target.students.length === 0 &&
    target.parents.length === 0 &&
    target.roleUsers.length === 0
  ) {
    return NextResponse.json({ error: "noEligibleRecipients" }, { status: 400 });
  }

  const campaignId = crypto.randomUUID();
  const cleanTitle = sanitizePlainText(d.title, 180);
  const cleanBody = sanitizePlainText(d.body, 4000);
  const cleanLink = normalizeLinkPath(d.linkPath);
  const targetSummary = {
    allStudents: Boolean(d.recipients.allStudents && isAdmin),
    courseIds: d.recipients.courseIds ?? [],
    batchIds: d.recipients.batchIds ?? [],
    studentUserIds: d.recipients.studentUserIds ?? [],
    roles: target.selectedRoles,
    courseNames: target.selectedCourses.map((c) => c.name),
    batchNames: target.selectedBatches.map((b) => b.name),
    studentCount: target.students.length,
    roleUserCount: target.roleUsers.length,
    parentCount: target.parents.length,
  };

  const notifRows: BulkNotificationRow[] = [];
  const seenRecipients = new Set<string>();
  if (d.action === "SEND") {
    for (const s of target.students) {
      if (seenRecipients.has(s.userId)) continue;
      seenRecipients.add(s.userId);
      notifRows.push({
        recipientUserId: s.userId,
        category: d.category,
        priority: d.priority,
        title: cleanTitle,
        body: cleanBody,
        linkPath: cleanLink,
        campaignId,
        senderUserId: auth.user.id,
        sourceType: "MANUAL",
        sourceId: campaignId,
        dedupeKey: `CAMP:${campaignId}:S:${s.userId}`,
      });
    }
    for (const r of target.roleUsers) {
      if (seenRecipients.has(r.userId)) continue;
      seenRecipients.add(r.userId);
      notifRows.push({
        recipientUserId: r.userId,
        category: d.category,
        priority: d.priority,
        title: cleanTitle,
        body: cleanBody,
        linkPath: cleanLink || "/notifications",
        campaignId,
        senderUserId: auth.user.id,
        sourceType: "MANUAL",
        sourceId: campaignId,
        dedupeKey: `CAMP:${campaignId}:R:${r.userId}`,
      });
    }
    for (const p of target.parents) {
      // A parent may have multiple linked children; dedupeKey includes relatedStudentUserId
      notifRows.push({
        recipientUserId: p.parentUserId,
        category: d.category,
        priority: d.priority,
        title: `${cleanTitle} (${p.relatedStudentName})`,
        body: cleanBody,
        linkPath: cleanLink && cleanLink.startsWith("/student/")
          ? cleanLink.replace("/student/", "/parent/")
          : "/notifications",
        campaignId,
        relatedStudentUserId: p.relatedStudentUserId,
        senderUserId: auth.user.id,
        sourceType: "MANUAL",
        sourceId: campaignId,
        dedupeKey: `CAMP:${campaignId}:P:${p.parentUserId}:${p.relatedStudentUserId}`,
      });
    }
  }

  let deliveredCount = 0;
  let failedCount = 0;
  let pushedItems: PushDispatchItem[] = [];

  try {
    await runInTransaction(async (tx) => {
      if (reliabilityReady) {
        await tx`
          INSERT INTO notification_campaigns (
            id, title, body, category, custom_category, priority, link_path,
            target_mode, target_summary, include_parents,
            total_recipients, delivered_count, failed_count,
            status, sent_at, created_by, idempotency_key, target_roles
          ) VALUES (
            ${campaignId}, ${cleanTitle}, ${cleanBody}, ${d.category},
            ${d.customCategory?.trim() || null}, ${d.priority}, ${cleanLink},
            ${target.targetMode}, ${JSON.stringify(targetSummary)}::jsonb,
            ${Boolean(d.recipients.includeParents)},
            ${notifRows.length}, 0, 0,
            ${d.action === "SEND" ? "SENT" : "DRAFT"},
            ${d.action === "SEND" ? new Date().toISOString() : null},
            ${auth.user.id},
            ${idempotencyKey},
            ${JSON.stringify(target.selectedRoles)}::jsonb
          )
        `;
      } else {
        await tx`
          INSERT INTO notification_campaigns (
            id, title, body, category, custom_category, priority, link_path,
            target_mode, target_summary, include_parents,
            total_recipients, delivered_count, failed_count,
            status, sent_at, created_by
          ) VALUES (
            ${campaignId}, ${cleanTitle}, ${cleanBody}, ${d.category},
            ${d.customCategory?.trim() || null}, ${d.priority}, ${cleanLink},
            ${target.targetMode}, ${JSON.stringify(targetSummary)}::jsonb,
            ${Boolean(d.recipients.includeParents)},
            ${notifRows.length}, 0, 0,
            ${d.action === "SEND" ? "SENT" : "DRAFT"},
            ${d.action === "SEND" ? new Date().toISOString() : null},
            ${auth.user.id}
          )
        `;
      }

      if (d.action === "SEND" && notifRows.length > 0) {
        const bulkRes = await createBulkNotifications(tx, notifRows);
        deliveredCount = bulkRes.inserted;
        pushedItems = bulkRes.insertedItems;
        failedCount = Math.max(0, notifRows.length - bulkRes.inserted - bulkRes.skipped);
        await tx`
          UPDATE notification_campaigns
          SET delivered_count = ${deliveredCount}, failed_count = ${failedCount}, updated_at = NOW()
          WHERE id = ${campaignId}
        `;
        if (reliabilityReady && pushedItems.length > 0) {
          await recordChannelDeliveryAttempts(
            tx,
            pushedItems.map((it) => ({
              notificationId: it.notificationId,
              channel: "IN_APP" as const,
              status: "DELIVERED" as const,
            }))
          );
        }
      }

      await writeAuditLog(tx, {
        actorUserId: auth.user.id,
        action: d.action === "SEND" ? "NOTIFICATION_CAMPAIGN_SENT" : "NOTIFICATION_DRAFT_CREATED",
        entityType: "NOTIFICATION_CAMPAIGN",
        entityId: campaignId,
        newValue: {
          title: cleanTitle,
          category: d.category,
          priority: d.priority,
          senderRole: auth.user.role,
          timestamp: new Date().toISOString(),
          targetMode: target.targetMode,
          targetRoles: target.selectedRoles,
          studentCount: target.students.length,
          roleUserCount: target.roleUsers.length,
          parentCount: target.parents.length,
          deliveredCount,
          failedCount,
        },
      });
    });
  } catch (err) {
    const pgCode =
      (err as { code?: string; cause?: { code?: string } })?.code ||
      (err as { cause?: { code?: string } })?.cause?.code;
    if (pgCode === "23505" && idempotencyKey && reliabilityReady) {
      const existing = await sql<{ id: string; status: string; delivered_count: number; total_recipients: number }[]>`
        SELECT id, status, delivered_count, total_recipients
        FROM notification_campaigns
        WHERE idempotency_key = ${idempotencyKey}
        LIMIT 1
      `;
      if (existing[0]) {
        return NextResponse.json(
          {
            ok: true,
            duplicate: true,
            id: existing[0].id,
            status: existing[0].status,
            deliveredCount: existing[0].delivered_count,
            totalRecipients: existing[0].total_recipients,
          },
          { status: 200 }
        );
      }
    }
    return NextResponse.json({ error: "campaignSaveFailed" }, { status: 500 });
  }

  // Dispatch independent delivery channels AFTER authoritative DB commit
  let pushStats: { sent: number; failed: number; skipped: number; invalidTokensRemoved: number } | null = null;
  if (d.action === "SEND" && pushedItems.length > 0) {
    pushStats = await dispatchPushForNotifications(pushedItems).catch(() => null);
  }
  const smsOutcome =
    d.action === "SEND" && pushedItems.length > 0
      ? evaluateSmsChannelPlaceholder(
          pushedItems.map((it) => ({
            notificationId: it.notificationId,
            recipientUserId: it.recipientUserId,
            category: it.category,
            priority: it.priority,
            templateHint: cleanTitle,
          }))
        )
      : null;

  const channelSummary =
    d.action === "SEND"
      ? summarizeChannelResults({
          inAppPersisted: deliveredCount,
          inAppFailed: failedCount,
          push: pushStats,
          sms: smsOutcome,
        })
      : null;

  // Record independent PUSH/SMS channel status safely (never alters IN_APP persistence)
  // An FCM HTTP v1 200 OK means ACCEPTED_BY_FCM — never falsely mark it DELIVERED.
  if (d.action === "SEND" && reliabilityReady && pushedItems.length > 0) {
    const acceptReady = await isPushAcceptanceSchemaReady(sql);
    const pushStatus: "ACCEPTED_BY_FCM" | "QUEUED" | "FAILED" | "SKIPPED" = pushStats
      ? pushStats.sent > 0
        ? acceptReady
          ? "ACCEPTED_BY_FCM"
          : "QUEUED"
        : pushStats.failed > 0
        ? "FAILED"
        : "SKIPPED"
      : "SKIPPED";
    await recordChannelDeliveryAttempts(sql, [
      ...pushedItems.map((it) => ({
        notificationId: it.notificationId,
        channel: "PUSH" as const,
        status: pushStatus,
        errorCode: pushStats ? null : "FCM_NOT_DISPATCHED",
      })),
      ...pushedItems.map((it) => ({
        notificationId: it.notificationId,
        channel: "SMS" as const,
        status: "SKIPPED" as const,
        errorCode: "SMS_NOT_CONFIGURED",
        errorMessage: "SMS gateway is not configured in this phase.",
      })),
    ]).catch(() => {});
  }

  return NextResponse.json(
    {
      ok: true,
      id: campaignId,
      status: d.action === "SEND" ? "SENT" : "DRAFT",
      deliveredCount,
      failedCount,
      studentCount: target.students.length,
      roleUserCount: target.roleUsers.length,
      parentCount: target.parents.length,
      totalRecipients: notifRows.length,
      pushStats,
      channelSummary,
    },
    { status: 201 }
  );
}
