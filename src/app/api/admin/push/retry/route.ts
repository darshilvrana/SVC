import { NextResponse } from "next/server";
import { requireApiAdmin } from "@/lib/auth/guards";
import { getSql } from "@/lib/db";
import { isPushSchemaReady, retryFailedPushDeliveries } from "@/lib/db/push";
import { isFcmConfigured } from "@/lib/push/fcm";

export async function GET() {
  const auth = await requireApiAdmin();
  if (auth.error) return auth.error;

  const fcmConfigured = isFcmConfigured();
  const sql = getSql();
  const schemaReady = await isPushSchemaReady(sql);
  if (!schemaReady) {
    return NextResponse.json({
      fcmConfigured,
      schemaReady: false,
      totalDevices: 0,
      activeDevices: 0,
      stats: {
        sent: 0,
        acceptedByFcm: 0,
        deliveredAck: 0,
        failed: 0,
        skipped: 0,
        invalidToken: 0,
        pending: 0,
        retryableCount: 0,
      },
    });
  }

  const [devRows, logRows] = await Promise.all([
    sql<{ total: number; active: number }[]>`
      SELECT
        COUNT(*)::int AS total,
        COUNT(*) FILTER (WHERE is_active = TRUE)::int AS active
      FROM push_device_tokens
      WHERE user_role IN ('STUDENT', 'TEACHER', 'ADMIN', 'OWNER')
    `,
    sql<
      {
        sent: number;
        failed: number;
        skipped: number;
        invalid_token: number;
        pending: number;
        retryable: number;
      }[]
    >`
      SELECT
        COUNT(*) FILTER (WHERE status = 'SENT')::int AS sent,
        COUNT(*) FILTER (WHERE status = 'FAILED')::int AS failed,
        COUNT(*) FILTER (WHERE status = 'SKIPPED')::int AS skipped,
        COUNT(*) FILTER (WHERE status = 'INVALID_TOKEN')::int AS invalid_token,
        COUNT(*) FILTER (WHERE status = 'PENDING')::int AS pending,
        COUNT(*) FILTER (
          WHERE (status = 'FAILED' OR (status = 'PENDING' AND updated_at < NOW() - INTERVAL '2 minutes'))
            AND attempt_count < 5
        )::int AS retryable
      FROM push_delivery_logs
    `,
  ]);

  const s = logRows[0];
  return NextResponse.json({
    fcmConfigured,
    schemaReady: true,
    totalDevices: devRows[0]?.total ?? 0,
    activeDevices: devRows[0]?.active ?? 0,
    stats: {
      sent: s?.sent ?? 0,
      acceptedByFcm: s?.sent ?? 0,
      deliveredAck: 0,
      failed: s?.failed ?? 0,
      skipped: s?.skipped ?? 0,
      invalidToken: s?.invalid_token ?? 0,
      pending: s?.pending ?? 0,
      retryableCount: s?.retryable ?? 0,
    },
  });
}

export async function POST(request: Request) {
  const cronSecret = process.env.CRON_SECRET?.trim();
  const authHeader = request.headers.get("authorization") ?? "";
  const isCronAuthorized = Boolean(cronSecret && authHeader === `Bearer ${cronSecret}`);

  if (!isCronAuthorized) {
    const auth = await requireApiAdmin();
    if (auth.error) return auth.error;
  }

  if (!isFcmConfigured()) {
    return NextResponse.json({ ok: false, error: "fcmNotConfigured" }, { status: 503 });
  }

  const result = await retryFailedPushDeliveries(50);
  return NextResponse.json({ ok: true, ...result });
}
