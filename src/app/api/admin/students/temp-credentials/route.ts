import { NextResponse } from "next/server";
import { requireApiAdmin } from "@/lib/auth/guards";
import { verifyPassword } from "@/lib/auth/password";
import { buildCsv } from "@/lib/csv";
import { getSql } from "@/lib/db";
import { writeAuditLog } from "@/lib/db/audit";

/**
 * ADMIN / OWNER-only endpoint to retrieve pending temporary credentials for the
 * 2026-27 imported students (SVC-2026-0002 through SVC-2026-0068).
 *
 * Security invariants:
 * - Strictly guarded by requireApiAdmin() (401 unauth, 403 STUDENT/TEACHER/PARENT).
 * - ZERO plaintext passwords stored in PostgreSQL, audit logs, or ordinary APIs.
 * - Verifies each expected temporary value against the stored scrypt hash in real time.
 * - Automatically hides any account once the student completes their first-login password change.
 */
export async function GET(request: Request) {
  const auth = await requireApiAdmin();
  if (auth.error) return auth.error;

  const { searchParams } = new URL(request.url);
  const format = (searchParams.get("format") ?? "json").toLowerCase();

  const sql = getSql();
  const rows = await sql<
    {
      id: string;
      full_name: string;
      username: string;
      password_hash: string;
      student_code: string;
      class_label: string | null;
      academic_year: string;
      must_change_password: boolean;
    }[]
  >`
    SELECT
      u.id, u.full_name, u.username, u.password_hash,
      sp.student_code, sp.class_label, sp.academic_year,
      COALESCE(u.must_change_password, FALSE) AS must_change_password
    FROM users u
    JOIN student_profiles sp ON sp.user_id = u.id
    WHERE u.role = 'STUDENT'
      AND u.status = 'ACTIVE'
      AND COALESCE(u.must_change_password, FALSE) = TRUE
      AND sp.student_code ~ '^SVC-2026-00(0[2-9]|[1-5][0-9]|6[0-8])$'
    ORDER BY sp.student_code ASC
  `;

  const items: {
    studentCode: string;
    fullName: string;
    standard: string;
    username: string;
    temporaryPassword: string;
  }[] = [];

  for (const r of rows) {
    const seqNum = Number.parseInt(r.student_code.slice("SVC-2026-".length), 10);
    if (Number.isNaN(seqNum) || seqNum < 2 || seqNum > 68) continue;
    const candidate = `test${seqNum - 1}`;
    // Only include if the hash still matches the expected temporary password
    if (verifyPassword(candidate, r.password_hash)) {
      items.push({
        studentCode: r.student_code,
        fullName: r.full_name,
        standard: r.class_label ? `Standard ${r.class_label}` : "—",
        username: r.username,
        temporaryPassword: candidate,
      });
    }
  }

  // Record access in audit logs WITHOUT any password values
  await writeAuditLog(sql, {
    actorUserId: auth.user.id,
    action: format === "csv" ? "TEMP_CREDENTIALS_CSV_DOWNLOADED" : "TEMP_CREDENTIALS_VIEWED",
    entityType: "USER_BATCH",
    entityId: "SVC-2026-0002..SVC-2026-0068",
    newValue: { pendingCount: items.length, format },
  });

  if (format === "csv") {
    const csv = buildCsv(
      ["Student ID", "Student Name", "Standard", "Username", "Temporary Password (Change in Settings)"],
      items.map((item) => [
        item.studentCode,
        item.fullName,
        item.standard,
        item.username,
        item.temporaryPassword,
      ])
    );
    return new NextResponse(csv, {
      status: 200,
      headers: {
        "Content-Type": "text/csv; charset=utf-8",
        "Content-Disposition": 'attachment; filename="svc-2026-27-temp-credentials.csv"',
        "Cache-Control": "no-store, private",
        "Pragma": "no-cache",
      },
    });
  }

  return NextResponse.json(
    {
      items,
      pendingCount: items.length,
      warning:
        "These are temporary passwords. Students can sign in normally and are encouraged to change their password through Student Settings → Change Password. Entries disappear automatically once changed.",
    },
    { headers: { "Cache-Control": "no-store, private", Pragma: "no-cache" } }
  );
}
