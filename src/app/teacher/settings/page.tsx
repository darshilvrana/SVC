import { requireRole } from "@/lib/auth/session";
import { getSql } from "@/lib/db";
import { TeacherSettingsView } from "@/components/teacher/TeacherSettingsView";

export default async function TeacherSettingsPage() {
  const user = await requireRole("TEACHER");
  const sql = getSql();

  const sessionCountRows = await sql<{ count: number }[]>`
    SELECT COUNT(*)::int AS count
    FROM sessions
    WHERE user_id = ${user.id} AND expires_at > NOW()
  `;

  const activeSessionsCount = sessionCountRows[0]?.count ?? 1;

  return (
    <TeacherSettingsView
      fullName={user.fullName}
      username={user.username}
      activeSessionsCount={activeSessionsCount}
    />
  );
}
