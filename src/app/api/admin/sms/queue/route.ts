import { NextResponse } from "next/server";
import { requireApiAdmin } from "@/lib/auth/guards";
import { getSql, runInTransaction, toIsoStringSafe, toNumber } from "@/lib/db";
import { writeAuditLog } from "@/lib/db/audit";
import { isSmsSchemaReady, processSmsQueueBatch } from "@/lib/db/sms";
import { smsQueueActionSchema } from "@/lib/sms/core";

export async function GET(request: Request) {
  const auth = await requireApiAdmin();
  if (auth.error) return auth.error;

  const sql = getSql();
  if (!(await isSmsSchemaReady(sql))) {
    return NextResponse.json({
      schemaReady: false,
      items: [],
      attempts: {},
      total: 0,
      page: 1,
      totalPages: 1,
    });
  }

  const { searchParams } = new URL(request.url);
  const status = (searchParams.get("status") ?? "").trim().toUpperCase();
  const category = (searchParams.get("category") ?? "").trim().toUpperCase();
  const q = (searchParams.get("q") ?? "").trim().toLowerCase();
  const fromDate = (searchParams.get("from") ?? "").trim();
  const toDate = (searchParams.get("to") ?? "").trim();
  const page = Math.max(1, Number.parseInt(searchParams.get("page") ?? "1", 10) || 1);
  const pageSize = Math.min(100, Math.max(10, Number.parseInt(searchParams.get("pageSize") ?? "25", 10) || 25));

  // Never select or return phone_e164 — masked_phone ONLY!
  const [rows, countRows] = await Promise.all([
    sql<
      {
        id: string;
        recipient_user_id: string | null;
        student_code: string | null;
        recipient_name: string;
        masked_phone: string;
        category: string;
        locale: string;
        message_body: string;
        char_count: number;
        segment_count: number;
        estimated_cost_inr: string;
        status: string;
        attempt_count: number;
        max_attempts: number;
        failure_reason: string | null;
        skip_reason: string | null;
        provider_key: string;
        provider_message_id: string | null;
        source_type: string;
        period_key: string | null;
        scheduled_at: Date | string;
        processed_at: Date | string | null;
        created_at: Date | string;
      }[]
    >`
      SELECT
        id, recipient_user_id, student_code, recipient_name, masked_phone,
        category, locale, message_body, char_count, segment_count,
        estimated_cost_inr::text, status, attempt_count, max_attempts,
        failure_reason, skip_reason, provider_key, provider_message_id,
        source_type, period_key, scheduled_at, processed_at, created_at
      FROM sms_messages
      WHERE (${status} = '' OR status = ${status})
        AND (${category} = '' OR category = ${category})
        AND (${fromDate} = '' OR created_at::date >= ${fromDate}::date)
        AND (${toDate} = '' OR created_at::date <= ${toDate}::date)
        AND (
          ${q} = ''
          OR LOWER(recipient_name) LIKE ${`%${q}%`}
          OR LOWER(COALESCE(student_code, '')) LIKE ${`%${q}%`}
          OR LOWER(message_body) LIKE ${`%${q}%`}
        )
      ORDER BY created_at DESC
      LIMIT ${pageSize} OFFSET ${(page - 1) * pageSize}
    `,
    sql<{ count: number }[]>`
      SELECT COUNT(*)::int AS count
      FROM sms_messages
      WHERE (${status} = '' OR status = ${status})
        AND (${category} = '' OR category = ${category})
        AND (${fromDate} = '' OR created_at::date >= ${fromDate}::date)
        AND (${toDate} = '' OR created_at::date <= ${toDate}::date)
        AND (
          ${q} = ''
          OR LOWER(recipient_name) LIKE ${`%${q}%`}
          OR LOWER(COALESCE(student_code, '')) LIKE ${`%${q}%`}
          OR LOWER(message_body) LIKE ${`%${q}%`}
        )
    `,
  ]);

  const ids = rows.map((r) => r.id);
  const attemptsMap: Record<
    string,
    {
      attemptNumber: number;
      providerKey: string;
      status: string;
      providerRef: string | null;
      errorCode: string | null;
      errorMessage: string | null;
      createdAt: string;
    }[]
  > = {};

  if (ids.length > 0) {
    const attemptRows = await sql<
      {
        sms_message_id: string;
        attempt_number: number;
        provider_key: string;
        status: string;
        provider_ref: string | null;
        error_code: string | null;
        error_message: string | null;
        created_at: Date | string;
      }[]
    >`
      SELECT sms_message_id, attempt_number, provider_key, status,
             provider_ref, error_code, error_message, created_at
      FROM sms_delivery_attempts
      WHERE sms_message_id = ANY(${ids}::text[])
      ORDER BY attempt_number DESC
    `;
    for (const a of attemptRows) {
      const list = attemptsMap[a.sms_message_id] ?? [];
      list.push({
        attemptNumber: a.attempt_number,
        providerKey: a.provider_key,
        status: a.status,
        providerRef: a.provider_ref,
        errorCode: a.error_code,
        errorMessage: a.error_message,
        createdAt: toIsoStringSafe(a.created_at),
      });
      attemptsMap[a.sms_message_id] = list;
    }
  }

  const total = countRows[0]?.count ?? 0;
  return NextResponse.json({
    schemaReady: true,
    items: rows.map((r) => ({
      id: r.id,
      recipientUserId: r.recipient_user_id,
      studentCode: r.student_code,
      recipientName: r.recipient_name,
      maskedPhone: r.masked_phone,
      category: r.category,
      locale: r.locale,
      messageBody: r.message_body,
      charCount: r.char_count,
      segmentCount: r.segment_count,
      estimatedCostInr: toNumber(r.estimated_cost_inr),
      status: r.status,
      attemptCount: r.attempt_count,
      maxAttempts: r.max_attempts,
      failureReason: r.failure_reason,
      skipReason: r.skip_reason,
      providerKey: r.provider_key,
      providerMessageId: r.provider_message_id,
      sourceType: r.source_type,
      periodKey: r.period_key,
      scheduledAt: toIsoStringSafe(r.scheduled_at),
      processedAt: r.processed_at ? toIsoStringSafe(r.processed_at) : null,
      createdAt: toIsoStringSafe(r.created_at),
    })),
    attempts: attemptsMap,
    total,
    page,
    totalPages: Math.max(1, Math.ceil(total / pageSize)),
  });
}

export async function POST(request: Request) {
  const auth = await requireApiAdmin();
  if (auth.error) return auth.error;

  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ error: "invalidRequest" }, { status: 400 });
  }

  const parsed = smsQueueActionSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json({ error: "validationError" }, { status: 400 });
  }

  const sql = getSql();
  if (!(await isSmsSchemaReady(sql))) {
    return NextResponse.json({ error: "migrationPending" }, { status: 503 });
  }

  const d = parsed.data;

  if (d.action === "PAUSE" || d.action === "RESUME") {
    const paused = d.action === "PAUSE";
    await runInTransaction(async (tx) => {
      await tx`
        UPDATE sms_settings
        SET processing_paused = ${paused}, updated_by = ${auth.user.id}, updated_at = NOW()
        WHERE id = 'default'
      `;
      await writeAuditLog(tx, {
        actorUserId: auth.user.id,
        action: paused ? "SMS_QUEUE_PAUSED" : "SMS_QUEUE_RESUMED",
        entityType: "SMS_SETTINGS",
        entityId: "default",
      });
    });
    return NextResponse.json({ ok: true, processingPaused: paused });
  }

  if (d.action === "PROCESS_BATCH") {
    const res = await processSmsQueueBatch({ limit: d.limit, actorUserId: auth.user.id });
    if (!res.ok) {
      return NextResponse.json(
        { error: res.error || "processFailed" },
        { status: res.error === "queuePaused" ? 409 : 503 }
      );
    }
    return NextResponse.json(res);
  }

  const messageId = d.messageId;
  if (!messageId) {
    return NextResponse.json({ error: "messageIdRequired" }, { status: 400 });
  }

  if (d.action === "CANCEL") {
    let cancelled = false;
    await runInTransaction(async (tx) => {
      const updated = await tx<{ id: string }[]>`
        UPDATE sms_messages
        SET status = 'CANCELLED', locked_at = NULL, updated_at = NOW()
        WHERE id = ${messageId}
          AND status IN ('QUEUED', 'FAILED')
        RETURNING id
      `;
      if (updated.length > 0) {
        cancelled = true;
        await writeAuditLog(tx, {
          actorUserId: auth.user.id,
          action: "SMS_MESSAGE_CANCELLED",
          entityType: "SMS_MESSAGE",
          entityId: messageId,
        });
      }
    });
    if (!cancelled) {
      return NextResponse.json({ error: "cannotCancelMessage" }, { status: 409 });
    }
    return NextResponse.json({ ok: true });
  }

  if (d.action === "RETRY") {
    let retried = false;
    await runInTransaction(async (tx) => {
      const updated = await tx<{ id: string }[]>`
        UPDATE sms_messages
        SET status = 'QUEUED', next_retry_at = NULL, locked_at = NULL, updated_at = NOW()
        WHERE id = ${messageId}
          AND status = 'FAILED'
          AND attempt_count < max_attempts
        RETURNING id
      `;
      if (updated.length > 0) {
        retried = true;
        await writeAuditLog(tx, {
          actorUserId: auth.user.id,
          action: "SMS_MESSAGE_RETRY_QUEUED",
          entityType: "SMS_MESSAGE",
          entityId: messageId,
        });
      }
    });
    if (!retried) {
      return NextResponse.json({ error: "cannotRetryMessage" }, { status: 409 });
    }
    return NextResponse.json({ ok: true });
  }

  return NextResponse.json({ error: "unsupportedAction" }, { status: 400 });
}
