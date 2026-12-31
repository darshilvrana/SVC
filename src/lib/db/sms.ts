import "server-only";
import crypto from "node:crypto";
import { getSql, runInTransaction, toIsoStringSafe, toNumber, type DbClient } from "@/lib/db";
import { writeAuditLog } from "@/lib/db/audit";
import { computeFeeSummary } from "@/lib/db/queries";
import {
  computeInstallmentAccountState,
  type AcademicCategory,
  type FeePlanMode,
  type InstallmentNumber,
} from "@/lib/fees/installment-fees";
import {
  calculateSmsSegments,
  computeRetryDelaySeconds,
  currentMonthPeriodKey,
  estimateSmsCostInr,
  formatInrAmount,
  getActiveSmsProvider,
  maskMobileNumber,
  normalizeIndianMobile,
  renderSmsTemplate,
  validateTemplatePlaceholders,
  type SmsCategory,
  type SmsLocale,
  type SmsStatus,
} from "@/lib/sms/core";

let smsSchemaCache: { ready: boolean; checkedAt: number } | null = null;
const SMS_SCHEMA_CACHE_TTL_MS = 60_000;

function hashMobileNumber(phoneE164: string): string {
  return crypto.createHash("sha256").update(`svc-sms:${phoneE164}`).digest("hex");
}

export async function isSmsSchemaReady(sqlOverride?: DbClient): Promise<boolean> {
  const now = Date.now();
  if (smsSchemaCache && now - smsSchemaCache.checkedAt < SMS_SCHEMA_CACHE_TTL_MS) {
    return smsSchemaCache.ready;
  }
  const sql = sqlOverride ?? getSql();
  try {
    const rows = await sql<{ count: number }[]>`
      SELECT COUNT(*)::int AS count
      FROM information_schema.tables
      WHERE table_schema = 'public'
        AND table_name IN (
          'sms_settings', 'sms_templates', 'sms_reminder_runs',
          'sms_messages', 'sms_delivery_attempts'
        )
    `;
    const ready = (rows[0]?.count ?? 0) === 5;
    smsSchemaCache = { ready, checkedAt: now };
    return ready;
  } catch {
    return false;
  }
}

export interface SmsSettingsRecord {
  smsEnabled: boolean;
  simulationMode: true;
  processingPaused: boolean;
  providerKey: "NOT_CONFIGURED";
  monthlyReminderEnabled: boolean;
  estimatedRateInr: number;
  maxRetries: number;
  updatedAt: string | null;
}

export const DEFAULT_SMS_SETTINGS: SmsSettingsRecord = {
  smsEnabled: false,
  simulationMode: true,
  processingPaused: false,
  providerKey: "NOT_CONFIGURED",
  monthlyReminderEnabled: false,
  estimatedRateInr: 0.2,
  maxRetries: 3,
  updatedAt: null,
};

export async function getSmsSettings(sqlOverride?: DbClient): Promise<SmsSettingsRecord> {
  const sql = sqlOverride ?? getSql();
  if (!(await isSmsSchemaReady(sql))) return { ...DEFAULT_SMS_SETTINGS };

  const rows = await sql<
    {
      sms_enabled: boolean;
      processing_paused: boolean;
      monthly_reminder_enabled: boolean;
      estimated_rate_inr: string;
      max_retries: number;
      updated_at: Date | string;
    }[]
  >`SELECT sms_enabled, processing_paused, monthly_reminder_enabled,
           estimated_rate_inr::text, max_retries, updated_at
    FROM sms_settings WHERE id = 'default' LIMIT 1`;

  const r = rows[0];
  if (!r) return { ...DEFAULT_SMS_SETTINGS };
  return {
    smsEnabled: Boolean(r.sms_enabled),
    simulationMode: true,
    processingPaused: Boolean(r.processing_paused),
    providerKey: "NOT_CONFIGURED",
    monthlyReminderEnabled: Boolean(r.monthly_reminder_enabled),
    estimatedRateInr: toNumber(r.estimated_rate_inr),
    maxRetries: Number(r.max_retries),
    updatedAt: toIsoStringSafe(r.updated_at),
  };
}

export async function getSmsOverviewStats(sqlOverride?: DbClient) {
  const sql = sqlOverride ?? getSql();
  const ready = await isSmsSchemaReady(sql);
  const settings = await getSmsSettings(sql);
  const periodKey = currentMonthPeriodKey();

  if (!ready) {
    return {
      schemaReady: false,
      providerStatus: "NOT_CONFIGURED" as const,
      settings,
      periodKey,
      counts: {
        queued: 0,
        processing: 0,
        simulated: 0,
        sent: 0,
        delivered: 0,
        failed: 0,
        cancelled: 0,
        skipped: 0,
        retryable: 0,
      },
      monthlySegments: 0,
      monthlyEstimatedCostInr: 0,
      lastReminderRun: null,
    };
  }

  const [countRows, monthRows, runRows] = await Promise.all([
    sql<
      {
        queued: number;
        processing: number;
        simulated: number;
        sent: number;
        delivered: number;
        failed: number;
        cancelled: number;
        skipped: number;
        retryable: number;
      }[]
    >`
      SELECT
        COUNT(*) FILTER (WHERE status = 'QUEUED')::int AS queued,
        COUNT(*) FILTER (WHERE status = 'PROCESSING')::int AS processing,
        COUNT(*) FILTER (WHERE status = 'SIMULATED')::int AS simulated,
        COUNT(*) FILTER (WHERE status = 'SENT')::int AS sent,
        COUNT(*) FILTER (WHERE status = 'DELIVERED')::int AS delivered,
        COUNT(*) FILTER (WHERE status = 'FAILED')::int AS failed,
        COUNT(*) FILTER (WHERE status = 'CANCELLED')::int AS cancelled,
        COUNT(*) FILTER (WHERE status = 'SKIPPED')::int AS skipped,
        COUNT(*) FILTER (
          WHERE status = 'FAILED' AND attempt_count < max_attempts
        )::int AS retryable
      FROM sms_messages
    `,
    sql<{ segments: number; cost: string }[]>`
      SELECT
        COALESCE(SUM(segment_count), 0)::int AS segments,
        COALESCE(SUM(estimated_cost_inr), 0)::text AS cost
      FROM sms_messages
      WHERE created_at >= date_trunc('month', NOW())
        AND status NOT IN ('CANCELLED', 'SKIPPED')
    `,
    sql<
      {
        period_key: string;
        status: string;
        eligible_count: number;
        queued_count: number;
        skipped_count: number;
        duplicate_count: number;
        executed_at: Date | string;
      }[]
    >`
      SELECT period_key, status, eligible_count, queued_count, skipped_count, duplicate_count, executed_at
      FROM sms_reminder_runs
      ORDER BY executed_at DESC
      LIMIT 1
    `,
  ]);

  const c = countRows[0];
  const lastRun = runRows[0];
  return {
    schemaReady: true,
    providerStatus: "NOT_CONFIGURED" as const,
    settings,
    periodKey,
    counts: {
      queued: c?.queued ?? 0,
      processing: c?.processing ?? 0,
      simulated: c?.simulated ?? 0,
      sent: c?.sent ?? 0,
      delivered: c?.delivered ?? 0,
      failed: c?.failed ?? 0,
      cancelled: c?.cancelled ?? 0,
      skipped: c?.skipped ?? 0,
      retryable: c?.retryable ?? 0,
    },
    monthlySegments: monthRows[0]?.segments ?? 0,
    monthlyEstimatedCostInr: toNumber(monthRows[0]?.cost ?? 0),
    lastReminderRun: lastRun
      ? {
          periodKey: lastRun.period_key,
          status: lastRun.status,
          eligibleCount: lastRun.eligible_count,
          queuedCount: lastRun.queued_count,
          skippedCount: lastRun.skipped_count,
          duplicateCount: lastRun.duplicate_count,
          executedAt: toIsoStringSafe(lastRun.executed_at),
        }
      : null,
  };
}

export interface FeeReminderCandidate {
  studentUserId: string;
  studentCode: string;
  studentName: string;
  maskedPhone: string;
  pendingAmount: number;
  segmentCount: number;
  estimatedCostInr: number;
  eligible: boolean;
  skipReason: "MISSING_PHONE" | "INVALID_PHONE" | "ALREADY_QUEUED" | null;
  previewMessage: string;
}

/**
 * Computes eligible monthly fee reminder SMS recipients using SVC's existing
 * authoritative fee calculation logic (without altering any fee record or balance).
 * - Never exposes full mobile numbers in returned candidate objects.
 * - Strictly skips students with 0 pending fees, inactive accounts, missing/invalid
 *   numbers, or already-queued idempotency keys for the period.
 */
export async function prepareMonthlyFeeReminders(options: {
  periodKey?: string;
  locale?: SmsLocale;
  templateId?: string;
  actorUserId: string;
  dryRun: boolean;
}): Promise<{
  ok: boolean;
  error?: string;
  periodKey: string;
  dryRun: boolean;
  eligibleCount: number;
  queuedCount: number;
  skippedCount: number;
  duplicateCount: number;
  estimatedTotalSegments: number;
  estimatedTotalCostInr: number;
  ratePerSegmentInr: number;
  candidates: FeeReminderCandidate[];
}> {
  const periodKey = options.periodKey || currentMonthPeriodKey();
  const locale: SmsLocale = options.locale ?? "en";
  const sql = getSql();

  const ready = await isSmsSchemaReady(sql);
  if (!ready) {
    return {
      ok: false,
      error: "migrationPending",
      periodKey,
      dryRun: options.dryRun,
      eligibleCount: 0,
      queuedCount: 0,
      skippedCount: 0,
      duplicateCount: 0,
      estimatedTotalSegments: 0,
      estimatedTotalCostInr: 0,
      ratePerSegmentInr: 0.2,
      candidates: [],
    };
  }

  const settings = await getSmsSettings(sql);

  // Resolve fee reminder template (or fallback default text)
  const tplRows = options.templateId
    ? await sql<{ id: string; body: string }[]>`
        SELECT id, body FROM sms_templates WHERE id = ${options.templateId} AND is_active = TRUE LIMIT 1
      `
    : await sql<{ id: string; body: string }[]>`
        SELECT id, body FROM sms_templates
        WHERE category = 'FEE_REMINDER' AND locale = ${locale} AND is_active = TRUE
        ORDER BY created_at ASC LIMIT 1
      `;
  const templateId = tplRows[0]?.id ?? null;
  const templateBody =
    tplRows[0]?.body ??
    "Dear {{student_name}}, your fee of {{amount}} is pending. Please contact Shree Vidhya Coaching Classes for details.";

  const [studentRows, feePayments, existingKeys] = await Promise.all([
    sql<
      {
        user_id: string;
        full_name: string;
        phone: string | null;
        student_code: string;
        guardian_phone: string | null;
        branch: string | null;
        academic_category: AcademicCategory | null;
        class_label: string | null;
        fee_account_id: string | null;
        total_fees: string;
        paid_fees: string;
        fee_plan_mode: FeePlanMode | null;
        first_installment_amount: string | null;
        second_installment_amount: string | null;
        installment_total_amount: string | null;
        full_payment_discount_amount: string | null;
        adjustments_total: string;
      }[]
    >`
      SELECT
        u.id AS user_id, u.full_name, u.phone,
        sp.student_code, sp.guardian_phone, sp.branch, sp.academic_category, sp.class_label,
        fa.id AS fee_account_id,
        COALESCE(fa.total_fees, 0)::text AS total_fees,
        fa.fee_plan_mode,
        fa.first_installment_amount::text,
        fa.second_installment_amount::text,
        fa.installment_total_amount::text,
        fa.full_payment_discount_amount::text,
        COALESCE((
          SELECT SUM(fp.amount) FROM fee_payments fp
          WHERE fp.fee_account_id = fa.id AND fp.status = 'CONFIRMED'
        ), 0)::text AS paid_fees,
        COALESCE((
          SELECT SUM(adj.amount) FROM fee_adjustments adj
          WHERE adj.fee_account_id = fa.id
        ), 0)::text AS adjustments_total
      FROM users u
      JOIN student_profiles sp ON sp.user_id = u.id
      JOIN fee_accounts fa ON fa.student_user_id = u.id AND fa.academic_year = sp.academic_year
      WHERE u.role = 'STUDENT' AND u.status = 'ACTIVE'
      ORDER BY u.full_name ASC
    `,
    sql<
      {
        id: string;
        fee_account_id: string;
        amount: string;
        status: string;
        payment_plan_type: FeePlanMode | null;
        installment_number: number | null;
        reversed_amount: string;
      }[]
    >`
      SELECT fp.id, fp.fee_account_id, fp.amount::text, fp.status,
             fp.payment_plan_type, fp.installment_number,
             COALESCE((
               SELECT SUM(pr.reversal_amount) FROM payment_reversals pr WHERE pr.payment_id = fp.id
             ), 0)::text AS reversed_amount
      FROM fee_payments fp
      WHERE fp.status = 'CONFIRMED'
    `,
    sql<{ idempotency_key: string }[]>`
      SELECT idempotency_key FROM sms_messages
      WHERE period_key = ${periodKey} AND source_type = 'MONTHLY_FEE_REMINDER' AND idempotency_key IS NOT NULL
    `,
  ]);

  const existingKeySet = new Set(existingKeys.map((r) => r.idempotency_key));
  type PaymentRow = (typeof feePayments)[number];
  const paymentsByAccount = new Map<string, PaymentRow[]>();
  for (const p of feePayments) {
    const arr = paymentsByAccount.get(p.fee_account_id);
    if (arr) arr.push(p);
    else paymentsByAccount.set(p.fee_account_id, [p]);
  }

  const candidates: FeeReminderCandidate[] = [];
  const toInsert: {
    userId: string;
    studentCode: string;
    studentName: string;
    maskedPhone: string;
    phoneHash: string | null;
    phoneE164: string | null;
    messageBody: string;
    charCount: number;
    segmentCount: number;
    estimatedCostInr: number;
    status: SmsStatus;
    skipReason: string | null;
    idempotencyKey: string;
  }[] = [];

  let eligibleCount = 0;
  let skippedCount = 0;
  let duplicateCount = 0;
  let estimatedTotalSegments = 0;
  let estimatedTotalCostInr = 0;

  for (const r of studentRows) {
    let remainingFees = computeFeeSummary(toNumber(r.total_fees), toNumber(r.paid_fees)).remainingFees;

    if (
      r.fee_account_id &&
      r.installment_total_amount !== null &&
      r.first_installment_amount !== null &&
      r.second_installment_amount !== null &&
      r.full_payment_discount_amount !== null
    ) {
      const inst = computeInstallmentAccountState(
        {
          branch: r.branch,
          academicCategory: r.academic_category,
          classLabel: r.class_label,
          feePlanMode: r.fee_plan_mode,
          firstInstallmentAmount: toNumber(r.first_installment_amount),
          secondInstallmentAmount: toNumber(r.second_installment_amount),
          installmentTotalAmount: toNumber(r.installment_total_amount),
          fullPaymentDiscountAmount: toNumber(r.full_payment_discount_amount),
        },
        (paymentsByAccount.get(r.fee_account_id) ?? []).map((p) => ({
          id: p.id,
          amount: p.amount,
          status: p.status,
          paymentPlanType: p.payment_plan_type,
          installmentNumber: (p.installment_number === 1 || p.installment_number === 2
            ? p.installment_number
            : null) as InstallmentNumber | null,
          reversedAmount: p.reversed_amount,
        })),
        toNumber(r.adjustments_total)
      );
      remainingFees = inst.remainingBalance;
    }

    if (remainingFees <= 0) continue;

    const idempotencyKey = `SMS_FEE:${periodKey}:${r.user_id}`;
    const rawPhone = (r.phone || r.guardian_phone || "").trim();
    const normalizedPhone = normalizeIndianMobile(rawPhone);
    const maskedPhone = maskMobileNumber(rawPhone);
    const messageBody = renderSmsTemplate(templateBody, {
      student_name: r.full_name,
      amount: formatInrAmount(remainingFees),
      month: periodKey,
      school_name: "Shree Vidhya Coaching Classes",
    });
    const seg = calculateSmsSegments(messageBody);
    const cost = estimateSmsCostInr(seg.segmentCount, settings.estimatedRateInr);

    let skipReason: FeeReminderCandidate["skipReason"] = null;
    if (existingKeySet.has(idempotencyKey)) {
      skipReason = "ALREADY_QUEUED";
      duplicateCount += 1;
    } else if (!rawPhone) {
      skipReason = "MISSING_PHONE";
      skippedCount += 1;
    } else if (!normalizedPhone) {
      skipReason = "INVALID_PHONE";
      skippedCount += 1;
    } else {
      eligibleCount += 1;
      estimatedTotalSegments += seg.segmentCount;
      estimatedTotalCostInr += cost;
    }

    candidates.push({
      studentUserId: r.user_id,
      studentCode: r.student_code,
      studentName: r.full_name,
      maskedPhone,
      pendingAmount: remainingFees,
      segmentCount: seg.segmentCount,
      estimatedCostInr: cost,
      eligible: skipReason === null,
      skipReason,
      previewMessage: messageBody,
    });

    if (!options.dryRun && skipReason !== "ALREADY_QUEUED") {
      toInsert.push({
        userId: r.user_id,
        studentCode: r.student_code,
        studentName: r.full_name,
        maskedPhone,
        phoneHash: normalizedPhone ? hashMobileNumber(normalizedPhone) : null,
        phoneE164: normalizedPhone,
        messageBody,
        charCount: seg.charCount,
        segmentCount: seg.segmentCount,
        estimatedCostInr: normalizedPhone ? cost : 0,
        status: normalizedPhone ? "QUEUED" : "SKIPPED",
        skipReason: normalizedPhone ? null : skipReason,
        idempotencyKey,
      });
    }
  }

  let queuedCount = 0;
  if (!options.dryRun) {
    await runInTransaction(async (tx) => {
      for (const item of toInsert) {
        const res = await tx<{ id: string }[]>`
          INSERT INTO sms_messages (
            id, recipient_user_id, student_code, recipient_name, masked_phone,
            phone_hash, phone_e164, template_id, category, locale, message_body,
            char_count, segment_count, estimated_cost_inr, status, max_attempts,
            skip_reason, provider_key, idempotency_key, source_type, period_key,
            created_by
          ) VALUES (
            ${crypto.randomUUID()}, ${item.userId}, ${item.studentCode}, ${item.studentName},
            ${item.maskedPhone}, ${item.phoneHash}, ${item.phoneE164}, ${templateId},
            'FEE_REMINDER', ${locale}, ${item.messageBody}, ${item.charCount},
            ${item.segmentCount}, ${item.estimatedCostInr}, ${item.status}, ${settings.maxRetries},
            ${item.skipReason}, 'NOT_CONFIGURED', ${item.idempotencyKey},
            'MONTHLY_FEE_REMINDER', ${periodKey}, ${options.actorUserId}
          )
          ON CONFLICT (idempotency_key) DO NOTHING
          RETURNING id
        `;
        if (res.length > 0 && item.status === "QUEUED") {
          queuedCount += 1;
        }
      }

      await tx`
        INSERT INTO sms_reminder_runs (
          id, period_key, status, eligible_count, queued_count, skipped_count, duplicate_count, triggered_by, executed_at
        ) VALUES (
          ${crypto.randomUUID()}, ${periodKey}, 'COMPLETED',
          ${eligibleCount}, ${queuedCount}, ${skippedCount}, ${duplicateCount},
          ${options.actorUserId}, NOW()
        )
        ON CONFLICT (period_key) DO UPDATE SET
          status = 'COMPLETED',
          eligible_count = EXCLUDED.eligible_count,
          queued_count = sms_reminder_runs.queued_count + EXCLUDED.queued_count,
          skipped_count = EXCLUDED.skipped_count,
          duplicate_count = EXCLUDED.duplicate_count,
          triggered_by = EXCLUDED.triggered_by,
          executed_at = NOW()
      `;

      await writeAuditLog(tx, {
        actorUserId: options.actorUserId,
        action: "SMS_MONTHLY_REMINDERS_PREPARED",
        entityType: "SMS_REMINDER_RUN",
        entityId: periodKey,
        newValue: {
          periodKey,
          locale,
          eligibleCount,
          queuedCount,
          skippedCount,
          duplicateCount,
          simulationOnly: true,
        },
      });
    });
  }

  return {
    ok: true,
    periodKey,
    dryRun: options.dryRun,
    eligibleCount,
    queuedCount,
    skippedCount,
    duplicateCount,
    estimatedTotalSegments,
    estimatedTotalCostInr: Math.round(estimatedTotalCostInr * 10000) / 10000,
    ratePerSegmentInr: settings.estimatedRateInr,
    candidates: candidates.slice(0, 100),
  };
}

/**
 * Atomically claims & processes queued SMS messages in SIMULATION mode ONLY.
 * - Recovers stale PROCESSING jobs older than 2 minutes.
 * - Uses `FOR UPDATE SKIP LOCKED` so concurrent workers never claim the same row.
 * - Messages ALWAYS finish as `SIMULATED` (never `SENT` or `DELIVERED`).
 */
export async function processSmsQueueBatch(options: {
  limit?: number;
  actorUserId: string;
}): Promise<{
  ok: boolean;
  error?: string;
  claimed: number;
  simulated: number;
  failed: number;
}> {
  const sql = getSql();
  if (!(await isSmsSchemaReady(sql))) {
    return { ok: false, error: "migrationPending", claimed: 0, simulated: 0, failed: 0 };
  }

  const settings = await getSmsSettings(sql);
  if (settings.processingPaused) {
    return { ok: false, error: "queuePaused", claimed: 0, simulated: 0, failed: 0 };
  }

  const batchLimit = Math.min(100, Math.max(1, options.limit ?? 25));
  const provider = getActiveSmsProvider();

  let claimedRows: {
    id: string;
    phone_e164: string | null;
    message_body: string;
    category: SmsCategory;
    locale: SmsLocale;
    attempt_count: number;
    max_attempts: number;
  }[] = [];

  await runInTransaction(async (tx) => {
    // Recover stale PROCESSING jobs (older than 2 minutes) before claiming
    await tx`
      UPDATE sms_messages
      SET status = 'QUEUED', locked_at = NULL, updated_at = NOW()
      WHERE status = 'PROCESSING'
        AND locked_at < NOW() - INTERVAL '2 minutes'
    `;

    claimedRows = await tx<typeof claimedRows>`
      WITH candidates AS (
        SELECT id FROM sms_messages
        WHERE (
            status = 'QUEUED'
            OR (
              status = 'FAILED'
              AND attempt_count < max_attempts
              AND (next_retry_at IS NULL OR next_retry_at <= NOW())
            )
          )
          AND scheduled_at <= NOW()
        ORDER BY scheduled_at ASC, created_at ASC
        LIMIT ${batchLimit}
        FOR UPDATE SKIP LOCKED
      )
      UPDATE sms_messages m
      SET status = 'PROCESSING',
          locked_at = NOW(),
          attempt_count = m.attempt_count + 1,
          updated_at = NOW()
      FROM candidates c
      WHERE m.id = c.id
      RETURNING m.id, m.phone_e164, m.message_body, m.category, m.locale, m.attempt_count, m.max_attempts
    `;
  });

  let simulated = 0;
  let failed = 0;

  for (const row of claimedRows) {
    const res = await provider.send({
      messageId: row.id,
      phoneE164: row.phone_e164 ?? "",
      body: row.message_body,
      category: row.category,
      locale: row.locale,
    });

    await runInTransaction(async (tx) => {
      await tx`
        INSERT INTO sms_delivery_attempts (
          id, sms_message_id, attempt_number, provider_key, status,
          provider_ref, error_code, error_message
        ) VALUES (
          ${crypto.randomUUID()}, ${row.id}, ${row.attempt_count}, ${res.providerKey},
          ${res.status}, ${res.providerMessageId ?? null},
          ${res.errorCode ?? null}, ${res.errorMessage ?? null}
        )
        ON CONFLICT (sms_message_id, attempt_number) DO NOTHING
      `;

      if (res.ok && res.status === "SIMULATED") {
        await tx`
          UPDATE sms_messages
          SET status = 'SIMULATED',
              provider_key = ${res.providerKey},
              provider_message_id = ${res.providerMessageId ?? null},
              failure_reason = NULL,
              next_retry_at = NULL,
              locked_at = NULL,
              processed_at = NOW(),
              updated_at = NOW()
          WHERE id = ${row.id}
        `;
        simulated += 1;
      } else {
        const delaySec = computeRetryDelaySeconds(row.attempt_count);
        const canRetry = row.attempt_count < row.max_attempts;
        await tx`
          UPDATE sms_messages
          SET status = 'FAILED',
              failure_reason = ${res.errorMessage || res.errorCode || "SIMULATION_FAILED"},
              next_retry_at = ${canRetry ? new Date(Date.now() + delaySec * 1000).toISOString() : null},
              locked_at = NULL,
              updated_at = NOW()
          WHERE id = ${row.id}
        `;
        failed += 1;
      }
    });
  }

  if (claimedRows.length > 0) {
    await runInTransaction(async (tx) => {
      await writeAuditLog(tx, {
        actorUserId: options.actorUserId,
        action: "SMS_QUEUE_SIMULATION_BATCH",
        entityType: "SMS_QUEUE",
        entityId: null,
        newValue: { claimed: claimedRows.length, simulated, failed, mode: "SIMULATION_ONLY" },
      });
    });
  }

  return { ok: true, claimed: claimedRows.length, simulated, failed };
}

export async function validateAndSaveSmsTemplate(input: {
  id?: string;
  code?: string;
  name: string;
  category: SmsCategory;
  locale: SmsLocale;
  body: string;
  isActive: boolean;
  actorUserId: string;
}) {
  const placeholderCheck = validateTemplatePlaceholders(input.body);
  if (!placeholderCheck.valid) {
    return {
      ok: false as const,
      error: "invalidPlaceholders",
      invalidPlaceholders: placeholderCheck.invalidPlaceholders,
    };
  }

  const sql = getSql();
  if (!(await isSmsSchemaReady(sql))) {
    return { ok: false as const, error: "migrationPending" };
  }

  const existingId = input.id;
  if (existingId) {
    await runInTransaction(async (tx) => {
      await tx`
        UPDATE sms_templates
        SET name = ${input.name},
            category = ${input.category},
            locale = ${input.locale},
            body = ${input.body},
            is_active = ${input.isActive},
            updated_by = ${input.actorUserId},
            updated_at = NOW()
        WHERE id = ${existingId}
      `;
      await writeAuditLog(tx, {
        actorUserId: input.actorUserId,
        action: "SMS_TEMPLATE_UPDATED",
        entityType: "SMS_TEMPLATE",
        entityId: existingId,
        newValue: { name: input.name, category: input.category, locale: input.locale, isActive: input.isActive },
      });
    });
    return { ok: true as const, id: existingId };
  }

  const newId = crypto.randomUUID();
  await runInTransaction(async (tx) => {
    await tx`
      INSERT INTO sms_templates (id, code, name, category, locale, body, is_active, created_by, updated_by)
      VALUES (${newId}, ${input.code ?? newId.slice(0, 12).toUpperCase()}, ${input.name}, ${input.category}, ${input.locale}, ${input.body}, ${input.isActive}, ${input.actorUserId}, ${input.actorUserId})
    `;
    await writeAuditLog(tx, {
      actorUserId: input.actorUserId,
      action: "SMS_TEMPLATE_CREATED",
      entityType: "SMS_TEMPLATE",
      entityId: newId,
      newValue: { code: input.code ?? null, name: input.name, category: input.category, locale: input.locale },
    });
  });
  return { ok: true as const, id: newId };
}
