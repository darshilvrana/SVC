import { NextResponse } from "next/server";
import { requireApiAdmin } from "@/lib/auth/guards";
import { getSql, runInTransaction } from "@/lib/db";
import { writeAuditLog } from "@/lib/db/audit";
import { isSmsSchemaReady } from "@/lib/db/sms";
import { smsSettingsUpdateSchema } from "@/lib/sms/core";

export async function PATCH(request: Request) {
  const auth = await requireApiAdmin();
  if (auth.error) return auth.error;

  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ error: "invalidRequest" }, { status: 400 });
  }

  const parsed = smsSettingsUpdateSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json({ error: "validationError" }, { status: 400 });
  }

  const sql = getSql();
  if (!(await isSmsSchemaReady(sql))) {
    return NextResponse.json({ error: "migrationPending" }, { status: 503 });
  }

  const d = parsed.data;
  // Phase 12 hard server lock: simulation_mode is ALWAYS TRUE & provider_key ALWAYS NOT_CONFIGURED
  await runInTransaction(async (tx) => {
    await tx`
      INSERT INTO sms_settings (
        id, sms_enabled, simulation_mode, processing_paused, provider_key,
        monthly_reminder_enabled, estimated_rate_inr, max_retries, updated_by, updated_at
      ) VALUES (
        'default', ${d.smsEnabled}, TRUE, ${d.processingPaused}, 'NOT_CONFIGURED',
        ${d.monthlyReminderEnabled}, ${d.estimatedRateInr}, ${d.maxRetries},
        ${auth.user.id}, NOW()
      )
      ON CONFLICT (id) DO UPDATE SET
        sms_enabled = EXCLUDED.sms_enabled,
        simulation_mode = TRUE,
        processing_paused = EXCLUDED.processing_paused,
        provider_key = 'NOT_CONFIGURED',
        monthly_reminder_enabled = EXCLUDED.monthly_reminder_enabled,
        estimated_rate_inr = EXCLUDED.estimated_rate_inr,
        max_retries = EXCLUDED.max_retries,
        updated_by = EXCLUDED.updated_by,
        updated_at = NOW()
    `;
    await writeAuditLog(tx, {
      actorUserId: auth.user.id,
      action: "SMS_SETTINGS_UPDATED",
      entityType: "SMS_SETTINGS",
      entityId: "default",
      newValue: {
        smsEnabled: d.smsEnabled,
        simulationMode: true,
        processingPaused: d.processingPaused,
        providerKey: "NOT_CONFIGURED",
        monthlyReminderEnabled: d.monthlyReminderEnabled,
        estimatedRateInr: d.estimatedRateInr,
        maxRetries: d.maxRetries,
      },
    });
  });

  return NextResponse.json({
    ok: true,
    settings: {
      ...d,
      simulationMode: true,
      providerKey: "NOT_CONFIGURED",
    },
  });
}
