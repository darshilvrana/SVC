import { NextResponse } from "next/server";
import { requireApiAdmin } from "@/lib/auth/guards";
import { invalidateSessionCacheByUserId } from "@/lib/auth/session";
import { getSql, runInTransaction } from "@/lib/db";
import { writeAuditLog } from "@/lib/db/audit";
import { getStudentAttendanceSummary, getStudentFeeDetails } from "@/lib/db/queries";
import { updateStudentSchema } from "@/lib/validation";

export async function GET(
  _request: Request,
  context: { params: Promise<{ id: string }> }
) {
  const auth = await requireApiAdmin();
  if (auth.error) return auth.error;

  const { id } = await context.params;
  const sql = getSql();

  const rows = await sql<
    {
      id: string;
      username: string;
      full_name: string;
      status: "ACTIVE" | "INACTIVE" | "ARCHIVED";
      phone: string | null;
      email: string | null;
      last_login_at: Date | string | null;
      created_at: Date | string;
      student_code: string;
      category_id: string | null;
      course_id: string | null;
      batch_id: string | null;
      academic_year: string;
      joined_at: Date | string;
      address: string | null;
      guardian_name: string | null;
      guardian_phone: string | null;
      notes: string | null;
      category_name: string | null;
      course_name: string | null;
      batch_name: string | null;
    }[]
  >`
    SELECT
      u.id, u.username, u.full_name, u.status, u.phone, u.email, u.last_login_at, u.created_at,
      sp.student_code, sp.category_id, sp.course_id, sp.batch_id, sp.academic_year,
      sp.joined_at, sp.address, sp.guardian_name, sp.guardian_phone, sp.notes,
      ec.name_en AS category_name, c.name_en AS course_name, b.name AS batch_name
    FROM users u
    JOIN student_profiles sp ON sp.user_id = u.id
    LEFT JOIN education_categories ec ON ec.id = sp.category_id
    LEFT JOIN courses c ON c.id = sp.course_id
    LEFT JOIN batches b ON b.id = sp.batch_id
    WHERE u.id = ${id} AND u.role = 'STUDENT'
    LIMIT 1
  `;

  const row = rows[0];
  if (!row) {
    return NextResponse.json({ error: "notFound" }, { status: 404 });
  }

  const [fees, attendance, attendanceHistory, auditLogs] = await Promise.all([
    getStudentFeeDetails(id),
    getStudentAttendanceSummary(id),
    sql<
      { id: string; attendance_date: Date | string; session_label: string; status: string; note: string | null }[]
    >`
      SELECT id, attendance_date, session_label, status, note
      FROM attendance_records
      WHERE student_user_id = ${id}
      ORDER BY attendance_date DESC
      LIMIT 30
    `,
    sql`
      SELECT a.id, a.action, a.entity_type, a.previous_value, a.new_value, a.created_at,
             u.full_name AS actor_name
      FROM audit_logs a
      LEFT JOIN users u ON u.id = a.actor_user_id
      WHERE a.entity_id = ${id}
      ORDER BY a.created_at DESC
      LIMIT 25
    `,
  ]);

  return NextResponse.json({
    student: {
      id: row.id,
      username: row.username,
      fullName: row.full_name,
      status: row.status,
      phone: row.phone,
      email: row.email,
      lastLoginAt: row.last_login_at ? new Date(row.last_login_at).toISOString() : null,
      createdAt: new Date(row.created_at).toISOString(),
      studentCode: row.student_code,
      categoryId: row.category_id,
      courseId: row.course_id,
      batchId: row.batch_id,
      academicYear: row.academic_year,
      joinedAt: new Date(row.joined_at).toISOString(),
      address: row.address,
      guardianName: row.guardian_name,
      guardianPhone: row.guardian_phone,
      notes: row.notes,
      categoryName: row.category_name,
      courseName: row.course_name,
      batchName: row.batch_name,
    },
    fees,
    attendance,
    attendanceHistory: attendanceHistory.map((h) => ({
      ...h,
      attendance_date:
        h.attendance_date instanceof Date
          ? h.attendance_date.toISOString().slice(0, 10)
          : String(h.attendance_date).slice(0, 10),
    })),
    auditLogs: auditLogs.map((a) => ({
      ...a,
      created_at: new Date(a.created_at as string | Date).toISOString(),
    })),
  });
}

export async function PATCH(
  request: Request,
  context: { params: Promise<{ id: string }> }
) {
  const auth = await requireApiAdmin();
  if (auth.error) return auth.error;

  const { id } = await context.params;
  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ error: "invalidRequest" }, { status: 400 });
  }

  const parsed = updateStudentSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { error: "validationError", fieldErrors: parsed.error.flatten().fieldErrors },
      { status: 400 }
    );
  }

  const d = parsed.data;

  try {
    await runInTransaction(async (tx) => {
      const rows = await tx<
        {
          id: string;
          full_name: string;
          status: string;
          phone: string | null;
          email: string | null;
          category_id: string | null;
          course_id: string | null;
          batch_id: string | null;
          academic_year: string;
          address: string | null;
          guardian_name: string | null;
          guardian_phone: string | null;
          notes: string | null;
          joined_at: Date | string;
        }[]
      >`
        SELECT u.id, u.full_name, u.status, u.phone, u.email,
               sp.category_id, sp.course_id, sp.batch_id, sp.academic_year,
               sp.address, sp.guardian_name, sp.guardian_phone, sp.notes, sp.joined_at
        FROM users u
        JOIN student_profiles sp ON sp.user_id = u.id
        WHERE u.id = ${id} AND u.role = 'STUDENT'
        LIMIT 1
      `;

      const existing = rows[0];
      if (!existing) throw new Error("NOT_FOUND");

      await tx`
        UPDATE users
        SET full_name = ${d.fullName ?? existing.full_name},
            status = ${d.status ?? existing.status},
            phone = ${d.phone !== undefined ? d.phone || null : existing.phone},
            email = ${d.email !== undefined ? d.email || null : existing.email},
            updated_at = NOW()
        WHERE id = ${id}
      `;

      await tx`
        UPDATE student_profiles
        SET category_id = ${d.categoryId !== undefined ? d.categoryId || null : existing.category_id},
            course_id = ${d.courseId !== undefined ? d.courseId || null : existing.course_id},
            batch_id = ${d.batchId !== undefined ? d.batchId || null : existing.batch_id},
            academic_year = ${d.academicYear ?? existing.academic_year},
            joined_at = ${d.joinedAt ?? new Date(existing.joined_at).toISOString()},
            address = ${d.address !== undefined ? d.address || null : existing.address},
            guardian_name = ${d.guardianName !== undefined ? d.guardianName || null : existing.guardian_name},
            guardian_phone = ${d.guardianPhone !== undefined ? d.guardianPhone || null : existing.guardian_phone},
            notes = ${d.notes !== undefined ? d.notes || null : existing.notes}
        WHERE user_id = ${id}
      `;

      if (d.status && d.status !== "ACTIVE") {
        await tx`DELETE FROM sessions WHERE user_id = ${id}`;
        invalidateSessionCacheByUserId(id);
      }

      await writeAuditLog(tx, {
        actorUserId: auth.user.id,
        action: d.status && d.status !== existing.status ? `STUDENT_STATUS_${d.status}` : "STUDENT_UPDATED",
        entityType: "USER",
        entityId: id,
        previousValue: existing,
        newValue: d,
      });
    });
  } catch (err) {
    if (err instanceof Error && err.message === "NOT_FOUND") {
      return NextResponse.json({ error: "notFound" }, { status: 404 });
    }
    return NextResponse.json({ error: "updateFailed" }, { status: 500 });
  }

  return NextResponse.json({ ok: true });
}
