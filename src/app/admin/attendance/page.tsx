import { requireRole } from "@/lib/auth/session";
import { AdminAttendanceView } from "@/components/admin/AdminAttendanceView";
import { AttendanceTabs } from "@/components/shared/AttendanceTabs";

export default async function AdminAttendancePage() {
  await requireRole("ADMIN");
  return (
    <div>
      <AttendanceTabs baseHref="/admin/attendance" calendarHref="/admin/attendance-calendar" active="list" />
      <AdminAttendanceView />
    </div>
  );
}
