import crypto from "node:crypto";
import { NextResponse } from "next/server";
import { requireApiAdmin } from "@/lib/auth/guards";
import { getSql, runInTransaction } from "@/lib/db";
import {
  dispatchPushForNotifications,
  retryFailedPushDeliveries,
  type PushDispatchItem,
} from "@/lib/db/push";

/**
 * Provider-neutral idempotent reminder runner.
 * Triggered either by authenticated OWNER/ADMIN or by an external scheduler
 * presenting `Authorization: Bearer <CRON_SECRET>`.
 */
export async function POST(request: Request) {
  const cronSecret = process.env.CRON_SECRET?.trim();
  const authHeader = request.headers.get("authorization") ?? "";
  const isCronAuthorized = Boolean(cronSecret && authHeader === `Bearer ${cronSecret}`);

  if (!isCronAuthorized) {
    const auth = await requireApiAdmin();
    if (auth.error) return auth.error;
  }

  const today = new Date().toISOString().slice(0, 10);
  const jobKey = "DAILY_EXAMS_AND_FEES";
  const sql = getSql();

  const existing = await sql<{ id: string }[]>`
    SELECT id FROM reminder_runs WHERE job_key = ${jobKey} AND period_key = ${today} LIMIT 1
  `;
  if (existing[0]) {
    return NextResponse.json({ ok: true, skipped: true, reason: "alreadyRanForPeriod" });
  }

  let createdCount = 0;
  let alreadyRan = false;
  const pushedItems: PushDispatchItem[] = [];
  await runInTransaction(async (tx) => {
    // Atomically claim the (job_key, period_key) slot so concurrent cron calls never double-run
    const claimId = crypto.randomUUID();
    const claimed = await tx<{ id: string }[]>`
      INSERT INTO reminder_runs (id, job_key, period_key, created_count, status)
      VALUES (${claimId}, ${jobKey}, ${today}, 0, 'COMPLETED')
      ON CONFLICT (job_key, period_key) DO NOTHING
      RETURNING id
    `;
    if (claimed.length === 0) {
      alreadyRan = true;
      return;
    }

    const upcomingExams = await tx<{ id: string; name: string; course_id: string; exam_date: string }[]>`
      SELECT id, name, course_id, exam_date::text
      FROM examinations
      WHERE status = 'SCHEDULED'
        AND exam_date = (CURRENT_DATE + INTERVAL '1 day')::date
    `;

    for (const exam of upcomingExams) {
      const students = await tx<{ user_id: string }[]>`
        SELECT sp.user_id
        FROM student_profiles sp
        JOIN users u ON u.id = sp.user_id
        WHERE u.status = 'ACTIVE' AND sp.course_id = ${exam.course_id}
      `;
      for (const st of students) {
        const notifId = crypto.randomUUID();
        const dedupeKey = `EXAM_REMINDER:${exam.id}:${st.user_id}:${today}`;
        const title = `Upcoming Exam: ${exam.name}`;
        const body = `Scheduled for ${exam.exam_date}. Please check your portal for details.`;
        const res = await tx`
          INSERT INTO notifications (id, recipient_user_id, category, title, body, link_path, dedupe_key)
          VALUES (
            ${notifId}, ${st.user_id}, 'EXAM',
            ${title},
            ${body},
            '/student/exams', ${dedupeKey}
          )
          ON CONFLICT (dedupe_key) DO NOTHING
          RETURNING id
        `;
        if (res.length > 0) {
          createdCount += 1;
          pushedItems.push({
            notificationId: notifId,
            recipientUserId: st.user_id,
            category: "EXAM",
            priority: "IMPORTANT",
            title,
            body,
            linkPath: "/student/exams",
          });
        }
      }
    }

    await tx`
      UPDATE reminder_runs
      SET created_count = ${createdCount}, status = 'COMPLETED'
      WHERE id = ${claimId}
    `;
  });

  if (alreadyRan) {
    return NextResponse.json({ ok: true, skipped: true, reason: "alreadyRanForPeriod" });
  }

  const pushStats =
    pushedItems.length > 0
      ? await dispatchPushForNotifications(pushedItems).catch(() => null)
      : null;
  const retriedPush = await retryFailedPushDeliveries(25).catch(() => null);

  return NextResponse.json({ ok: true, createdCount, periodKey: today, pushStats, retriedPush });
}
