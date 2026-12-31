import crypto from "node:crypto";
import { NextResponse } from "next/server";
import { requireApiUser } from "@/lib/auth/guards";
import { getSql, runInTransaction, toIsoStringSafe } from "@/lib/db";
import { writeAuditLog } from "@/lib/db/audit";
import {
  createBulkNotifications,
  isAdvancedNotificationsReady,
  recordChannelDeliveryAttempts,
  resolveRecipientsForActor,
  type BulkNotificationRow,
} from "@/lib/db/notifications";
import { dispatchPushForNotifications, type PushDispatchItem } from "@/lib/db/push";
import {
  canRoleUsePriority,
  normalizeLinkPath,
  sanitizePlainText,
  updateCampaignActionSchema,
  type NotificationCategory,
  type NotificationPriority,
  type RecipientSelectionInput,
  type TargetableRole,
} from "@/lib/notifications";

export async function GET(
  _request: Request,
  context: { params: Promise<{ id: string }> }
) {
  const auth = await requireApiUser();
  if (auth.error) return auth.error;

  const isAdmin = auth.user.role === "OWNER" || auth.user.role === "ADMIN";
  const isTeacher = auth.user.role === "TEACHER";
  if (!isAdmin && !isTeacher) {
    return NextResponse.json({ error: "forbidden" }, { status: 403 });
  }

  const { id } = await context.params;
  const sql = getSql();
  const ready = await isAdvancedNotificationsReady(sql);
  if (!ready) {
    return NextResponse.json({ error: "migrationPending" }, { status: 503 });
  }

  const campRows = await sql<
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
      status: string;
      sent_at: Date | string | null;
      created_by: string | null;
      sender_name: string | null;
      created_at: Date | string;
    }[]
  >`
    SELECT nc.*, u.full_name AS sender_name
    FROM notification_campaigns nc
    LEFT JOIN users u ON u.id = nc.created_by
    WHERE nc.id = ${id}
    LIMIT 1
  `;
  const camp = campRows[0];
  if (!camp) return NextResponse.json({ error: "notFound" }, { status: 404 });
  if (!isAdmin && camp.created_by !== auth.user.id) {
    return NextResponse.json({ error: "forbidden" }, { status: 403 });
  }

  const recipients = await sql<
    {
      id: string;
      recipient_user_id: string;
      recipient_name: string;
      recipient_role: string;
      related_student_name: string | null;
      delivery_status: string;
      is_read: boolean;
      read_at: Date | string | null;
      created_at: Date | string;
    }[]
  >`
    SELECT
      n.id, n.recipient_user_id, ru.full_name AS recipient_name, ru.role AS recipient_role,
      su.full_name AS related_student_name,
      n.delivery_status, n.is_read, n.read_at, n.created_at
    FROM notifications n
    JOIN users ru ON ru.id = n.recipient_user_id
    LEFT JOIN users su ON su.id = n.related_student_user_id
    WHERE n.campaign_id = ${id}
    ORDER BY n.is_read ASC, ru.full_name ASC
    LIMIT 200
  `;

  return NextResponse.json({
    campaign: {
      ...camp,
      sent_at: camp.sent_at ? toIsoStringSafe(camp.sent_at) : null,
      created_at: toIsoStringSafe(camp.created_at),
    },
    recipients: recipients.map((r) => ({
      ...r,
      read_at: r.read_at ? toIsoStringSafe(r.read_at) : null,
      created_at: toIsoStringSafe(r.created_at),
    })),
  });
}

export async function PATCH(
  request: Request,
  context: { params: Promise<{ id: string }> }
) {
  const auth = await requireApiUser();
  if (auth.error) return auth.error;

  const isAdmin = auth.user.role === "OWNER" || auth.user.role === "ADMIN";
  const isTeacher = auth.user.role === "TEACHER";
  if (!isAdmin && !isTeacher) {
    return NextResponse.json({ error: "forbidden" }, { status: 403 });
  }

  const { id } = await context.params;
  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ error: "invalidRequest" }, { status: 400 });
  }

  const parsed = updateCampaignActionSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json({ error: "validationError" }, { status: 400 });
  }

  const sql = getSql();
  const ready = await isAdvancedNotificationsReady(sql);
  if (!ready) {
    return NextResponse.json({ error: "migrationPending" }, { status: 503 });
  }

  const rows = await sql<
    {
      id: string;
      title: string;
      body: string;
      category: NotificationCategory;
      custom_category: string | null;
      priority: NotificationPriority;
      link_path: string | null;
      target_mode: string;
      target_summary: RecipientSelectionInput & Record<string, unknown>;
      include_parents: boolean;
      status: string;
      created_by: string | null;
    }[]
  >`SELECT * FROM notification_campaigns WHERE id = ${id} LIMIT 1`;
  const camp = rows[0];
  if (!camp) return NextResponse.json({ error: "notFound" }, { status: 404 });
  if (!isAdmin && camp.created_by !== auth.user.id) {
    return NextResponse.json({ error: "forbidden" }, { status: 403 });
  }

  const d = parsed.data;

  if (d.action === "DUPLICATE") {
    const dupPriority: NotificationPriority = canRoleUsePriority(auth.user.role, camp.priority)
      ? camp.priority
      : "HIGH";
    const newId = crypto.randomUUID();
    await runInTransaction(async (tx) => {
      await tx`
        INSERT INTO notification_campaigns (
          id, title, body, category, custom_category, priority, link_path,
          target_mode, target_summary, include_parents, status, created_by
        ) VALUES (
          ${newId}, ${`${camp.title} (Copy)`.slice(0, 180)}, ${camp.body},
          ${camp.category}, ${camp.custom_category}, ${dupPriority}, ${camp.link_path},
          ${camp.target_mode}, ${JSON.stringify(camp.target_summary ?? {})}::jsonb,
          ${camp.include_parents}, 'DRAFT', ${auth.user.id}
        )
      `;
      await writeAuditLog(tx, {
        actorUserId: auth.user.id,
        action: "NOTIFICATION_CAMPAIGN_DUPLICATED",
        entityType: "NOTIFICATION_CAMPAIGN",
        entityId: newId,
        newValue: {
          sourceCampaignId: camp.id,
          senderRole: auth.user.role,
          priority: dupPriority,
          timestamp: new Date().toISOString(),
        },
      });
    });
    return NextResponse.json({ ok: true, id: newId });
  }

  if (d.action === "ARCHIVE") {
    await runInTransaction(async (tx) => {
      await tx`
        UPDATE notification_campaigns SET status = 'ARCHIVED', updated_at = NOW()
        WHERE id = ${id}
      `;
      await writeAuditLog(tx, {
        actorUserId: auth.user.id,
        action: "NOTIFICATION_CAMPAIGN_ARCHIVED",
        entityType: "NOTIFICATION_CAMPAIGN",
        entityId: id,
        newValue: {
          senderRole: auth.user.role,
          timestamp: new Date().toISOString(),
        },
      });
    });
    return NextResponse.json({ ok: true });
  }

  if (d.action === "CANCEL") {
    if (camp.status === "SENT") {
      return NextResponse.json({ error: "cannotCancelSentCampaign" }, { status: 400 });
    }
    await runInTransaction(async (tx) => {
      await tx`
        UPDATE notification_campaigns SET status = 'CANCELLED', updated_at = NOW()
        WHERE id = ${id}
      `;
      await writeAuditLog(tx, {
        actorUserId: auth.user.id,
        action: "NOTIFICATION_CAMPAIGN_CANCELLED",
        entityType: "NOTIFICATION_CAMPAIGN",
        entityId: id,
        newValue: {
          senderRole: auth.user.role,
          timestamp: new Date().toISOString(),
        },
      });
    });
    return NextResponse.json({ ok: true });
  }

  if (d.action === "RESEND_FAILED") {
    let recoveredCount = 0;
    let stillFailedCount = 0;
    const retryPushItems: PushDispatchItem[] = [];

    await runInTransaction(async (tx) => {
      // Lock campaign row to prevent concurrent retry races
      await tx`SELECT id FROM notification_campaigns WHERE id = ${id} FOR UPDATE`;

      // Only mark in-app notifications DELIVERED if the recipient account is still ACTIVE
      const updated = await tx<
        {
          id: string;
          recipient_user_id: string;
          category: string;
          priority: NotificationPriority;
          title: string;
          body: string;
          link_path: string | null;
        }[]
      >`
        UPDATE notifications n
        SET delivery_status = 'DELIVERED'
        FROM users u
        WHERE n.campaign_id = ${id}
          AND n.delivery_status = 'FAILED'
          AND u.id = n.recipient_user_id
          AND u.status = 'ACTIVE'
        RETURNING n.id, n.recipient_user_id, n.category, n.priority, n.title, n.body, n.link_path
      `;
      recoveredCount = updated.length;
      for (const row of updated) {
        retryPushItems.push({
          notificationId: row.id,
          recipientUserId: row.recipient_user_id,
          category: row.category,
          priority: row.priority,
          title: row.title,
          body: row.body,
          linkPath: row.link_path,
        });
      }

      if (recoveredCount > 0) {
        await recordChannelDeliveryAttempts(
          tx,
          updated.map((row) => ({
            notificationId: row.id,
            channel: "IN_APP" as const,
            status: "DELIVERED" as const,
          }))
        );
      }

      const newCounts = await tx<{ delivered: number; failed: number }[]>`
        SELECT
          COUNT(*) FILTER (WHERE delivery_status = 'DELIVERED')::int AS delivered,
          COUNT(*) FILTER (WHERE delivery_status = 'FAILED')::int AS failed
        FROM notifications WHERE campaign_id = ${id}
      `;
      stillFailedCount = newCounts[0]?.failed ?? 0;
      await tx`
        UPDATE notification_campaigns
        SET delivered_count = ${newCounts[0]?.delivered ?? 0},
            failed_count = ${stillFailedCount},
            updated_at = NOW()
        WHERE id = ${id}
      `;

      await writeAuditLog(tx, {
        actorUserId: auth.user.id,
        action: "NOTIFICATION_CAMPAIGN_RETRY",
        entityType: "NOTIFICATION_CAMPAIGN",
        entityId: id,
        newValue: {
          senderRole: auth.user.role,
          timestamp: new Date().toISOString(),
          recoveredCount,
          stillFailedCount,
        },
      });
    });

    const pushStats =
      retryPushItems.length > 0
        ? await dispatchPushForNotifications(retryPushItems).catch(() => null)
        : null;

    return NextResponse.json({
      ok: true,
      retriedCount: recoveredCount,
      stillFailedCount,
      pushStats,
    });
  }

  // Only DRAFT campaigns can be edited or sent (prevents rewriting historical delivered notifications)
  if (camp.status !== "DRAFT") {
    return NextResponse.json({ error: "onlyDraftsEditable" }, { status: 400 });
  }

  const nextTitle = d.title ? sanitizePlainText(d.title, 180) : camp.title;
  const nextBody = d.body ? sanitizePlainText(d.body, 4000) : camp.body;
  const nextCategory = d.category ?? camp.category;
  const nextPriority = d.priority ?? camp.priority;

  // Enforce role-based priority permission strictly from server-verified session role
  if (!canRoleUsePriority(auth.user.role, nextPriority)) {
    return NextResponse.json({ error: "urgentPriorityForbidden" }, { status: 403 });
  }

  const nextLink = d.linkPath !== undefined ? normalizeLinkPath(d.linkPath) : camp.link_path;
  const nextRecip: RecipientSelectionInput = d.recipients ?? {
    allStudents: Boolean(camp.target_summary?.allStudents),
    courseIds: Array.isArray(camp.target_summary?.courseIds)
      ? (camp.target_summary.courseIds as string[])
      : [],
    batchIds: Array.isArray(camp.target_summary?.batchIds)
      ? (camp.target_summary.batchIds as string[])
      : [],
    studentUserIds: Array.isArray(camp.target_summary?.studentUserIds)
      ? (camp.target_summary.studentUserIds as string[])
      : [],
    roles: Array.isArray(camp.target_summary?.roles)
      ? (camp.target_summary.roles as TargetableRole[])
      : [],
    includeParents: camp.include_parents,
  };

  if (d.action === "UPDATE_DRAFT") {
    await sql`
      UPDATE notification_campaigns
      SET title = ${nextTitle}, body = ${nextBody}, category = ${nextCategory},
          priority = ${nextPriority}, link_path = ${nextLink},
          updated_at = NOW()
      WHERE id = ${id} AND status = 'DRAFT'
    `;
    return NextResponse.json({ ok: true });
  }

  // SEND_DRAFT
  const resolved = await resolveRecipientsForActor(auth.user, nextRecip);
  if (resolved.error || !resolved.result) {
    return NextResponse.json(
      { error: resolved.error || "invalidRecipients" },
      { status: resolved.status || 400 }
    );
  }
  const target = resolved.result;
  if (
    target.students.length === 0 &&
    target.parents.length === 0 &&
    target.roleUsers.length === 0
  ) {
    return NextResponse.json({ error: "noEligibleRecipients" }, { status: 400 });
  }

  const notifRows: BulkNotificationRow[] = [];
  const seenRecipients = new Set<string>();
  for (const s of target.students) {
    if (seenRecipients.has(s.userId)) continue;
    seenRecipients.add(s.userId);
    notifRows.push({
      recipientUserId: s.userId,
      category: nextCategory,
      priority: nextPriority,
      title: nextTitle,
      body: nextBody,
      linkPath: nextLink,
      campaignId: id,
      senderUserId: auth.user.id,
      sourceType: "MANUAL",
      sourceId: id,
      dedupeKey: `CAMP:${id}:S:${s.userId}`,
    });
  }
  for (const r of target.roleUsers) {
    if (seenRecipients.has(r.userId)) continue;
    seenRecipients.add(r.userId);
    notifRows.push({
      recipientUserId: r.userId,
      category: nextCategory,
      priority: nextPriority,
      title: nextTitle,
      body: nextBody,
      linkPath: nextLink || "/notifications",
      campaignId: id,
      senderUserId: auth.user.id,
      sourceType: "MANUAL",
      sourceId: id,
      dedupeKey: `CAMP:${id}:R:${r.userId}`,
    });
  }
  for (const p of target.parents) {
    notifRows.push({
      recipientUserId: p.parentUserId,
      category: nextCategory,
      priority: nextPriority,
      title: `${nextTitle} (${p.relatedStudentName})`,
      body: nextBody,
      linkPath: nextLink && nextLink.startsWith("/student/")
        ? nextLink.replace("/student/", "/parent/")
        : "/notifications",
      campaignId: id,
      relatedStudentUserId: p.relatedStudentUserId,
      senderUserId: auth.user.id,
      sourceType: "MANUAL",
      sourceId: id,
      dedupeKey: `CAMP:${id}:P:${p.parentUserId}:${p.relatedStudentUserId}`,
    });
  }

  let deliveredCount = 0;
  let failedCount = 0;
  let pushedItems: PushDispatchItem[] = [];
  try {
    await runInTransaction(async (tx) => {
      // Lock campaign row FOR UPDATE so concurrent SEND_DRAFT calls cannot double-process
      const locked = await tx<{ status: string }[]>`
        SELECT status FROM notification_campaigns WHERE id = ${id} FOR UPDATE
      `;
      if (!locked[0] || locked[0].status !== "DRAFT") {
        throw new Error("CAMPAIGN_ALREADY_SENT");
      }

      const bulkRes = await createBulkNotifications(tx, notifRows);
      deliveredCount = bulkRes.inserted;
      pushedItems = bulkRes.insertedItems;
      failedCount = Math.max(0, notifRows.length - bulkRes.inserted - bulkRes.skipped);
      if (pushedItems.length > 0) {
        await recordChannelDeliveryAttempts(
          tx,
          pushedItems.map((it) => ({
            notificationId: it.notificationId,
            channel: "IN_APP" as const,
            status: "DELIVERED" as const,
          }))
        );
      }

      await tx`
        UPDATE notification_campaigns
        SET title = ${nextTitle}, body = ${nextBody}, category = ${nextCategory},
            priority = ${nextPriority}, link_path = ${nextLink},
            total_recipients = ${notifRows.length}, delivered_count = ${deliveredCount},
            failed_count = ${failedCount},
            status = 'SENT', sent_at = NOW(), updated_at = NOW()
        WHERE id = ${id} AND status = 'DRAFT'
      `;
      await writeAuditLog(tx, {
        actorUserId: auth.user.id,
        action: "NOTIFICATION_DRAFT_SENT",
        entityType: "NOTIFICATION_CAMPAIGN",
        entityId: id,
        newValue: {
          senderRole: auth.user.role,
          priority: nextPriority,
          timestamp: new Date().toISOString(),
          deliveredCount,
          failedCount,
          totalRecipients: notifRows.length,
        },
      });
    });
  } catch (err) {
    if (err instanceof Error && err.message === "CAMPAIGN_ALREADY_SENT") {
      return NextResponse.json({ error: "campaignAlreadySent" }, { status: 409 });
    }
    return NextResponse.json({ error: "sendFailed" }, { status: 500 });
  }

  let pushStats: { sent: number; failed: number; skipped: number; invalidTokensRemoved: number } | null = null;
  if (pushedItems.length > 0) {
    pushStats = await dispatchPushForNotifications(pushedItems).catch(() => null);
  }

  return NextResponse.json({ ok: true, deliveredCount, failedCount, pushStats });
}
