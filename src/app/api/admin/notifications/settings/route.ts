import { NextResponse } from "next/server";
import { requireApiAdmin } from "@/lib/auth/guards";
import { getSql, runInTransaction } from "@/lib/db";
import { writeAuditLog } from "@/lib/db/audit";
import { getNotificationSettings, isAdvancedNotificationsReady } from "@/lib/db/notifications";
import { notificationSettingsSchema } from "@/lib/notifications";

export async function GET() {
  const auth = await requireApiAdmin();
  if (auth.error) return auth.error;

  const sql = getSql();
  const ready = await isAdvancedNotificationsReady(sql);
  const settings = await getNotificationSettings(sql);

  return NextResponse.json({ settings, migrationPending: !ready });
}

export async function PATCH(request: Request) {
  const auth = await requireApiAdmin();
  if (auth.error) return auth.error;

  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ error: "invalidRequest" }, { status: 400 });
  }

  const parsed = notificationSettingsSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json({ error: "validationError" }, { status: 400 });
  }

  const sql = getSql();
  const ready = await isAdvancedNotificationsReady(sql);
  if (!ready) {
    return NextResponse.json({ error: "migrationPending" }, { status: 503 });
  }

  const d = parsed.data;
  await runInTransaction(async (tx) => {
    await tx`
      INSERT INTO notification_settings (
        id, auto_announcement, auto_exam, auto_result, auto_assignment,
        auto_attendance_absent, auto_timetable, auto_material, auto_payment,
        notify_parents_on_absent, notify_parents_on_result, notify_parents_on_payment,
        updated_by, updated_at
      ) VALUES (
        'default', ${d.autoAnnouncement}, ${d.autoExam}, ${d.autoResult}, ${d.autoAssignment},
        ${d.autoAttendanceAbsent}, ${d.autoTimetable}, ${d.autoMaterial}, ${d.autoPayment},
        ${d.notifyParentsOnAbsent}, ${d.notifyParentsOnResult}, ${d.notifyParentsOnPayment},
        ${auth.user.id}, NOW()
      )
      ON CONFLICT (id) DO UPDATE SET
        auto_announcement = EXCLUDED.auto_announcement,
        auto_exam = EXCLUDED.auto_exam,
        auto_result = EXCLUDED.auto_result,
        auto_assignment = EXCLUDED.auto_assignment,
        auto_attendance_absent = EXCLUDED.auto_attendance_absent,
        auto_timetable = EXCLUDED.auto_timetable,
        auto_material = EXCLUDED.auto_material,
        auto_payment = EXCLUDED.auto_payment,
        notify_parents_on_absent = EXCLUDED.notify_parents_on_absent,
        notify_parents_on_result = EXCLUDED.notify_parents_on_result,
        notify_parents_on_payment = EXCLUDED.notify_parents_on_payment,
        updated_by = EXCLUDED.updated_by,
        updated_at = NOW()
    `;

    await writeAuditLog(tx, {
      actorUserId: auth.user.id,
      action: "NOTIFICATION_SETTINGS_UPDATED",
      entityType: "NOTIFICATION_SETTINGS",
      entityId: "default",
      newValue: d,
    });
  });

  return NextResponse.json({ ok: true, settings: d });
}
