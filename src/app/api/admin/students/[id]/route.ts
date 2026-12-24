import { NextResponse } from "next/server";
import { requireApiAdmin } from "@/lib/auth/guards";
import { getDb, runInTransaction } from "@/lib/db";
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
  const db = getDb();

  const row = db
    .prepare(
      `SELECT
        u.id, u.username, u.full_name, u.status, u.phone, u.email, u.last_login_at, u.created_at,
        sp.student_code, sp.category_id, sp.course_id, sp.batch_id, sp.academic_year,
        sp.joined_at, sp.address, sp.guardian_name, sp.guardian_phone, sp.notes,
        ec.name_en as category_name, c.name_en as course_name, b.name as batch_name
       FROM users u
       JOIN student_profiles sp ON sp.user_id = u.id
       LEFT JOIN education_categories ec ON ec.id = sp.category_id
       LEFT JOIN courses c ON c.id = sp.course_id
       LEFT JOIN batches b ON b.id = sp.batch_id
       WHERE u.id = ? AND u.role = 'STUDENT'
       LIMIT 1`
    )
    .get(id) as
    | {
        id: string;
        username: string;
        full_name: string;
        status: "ACTIVE" | "INACTIVE" | "ARCHIVED";
        phone: string | null;
        email: string | null;
        last_login_at: string | null;
        created_at: string;
        student_code: string;
        category_id: string | null;
        course_id: string | null;
        batch_id: string | null;
        academic_year: string;
        joined_at: string;
        address: string | null;
        guardian_name: string | null;
        guardian_phone: string | null;
        notes: string | null;
        category_name: string | null;
        course_name: string | null;
        batch_name: string | null;
      }
    | undefined;

  if (!row) {
    return NextResponse.json({ error: "notFound" }, { status: 404 });
  }

  const fees = getStudentFeeDetails(id);
  const attendance = getStudentAttendanceSummary(id);
  const attendanceHistory = db
    .prepare(
      `SELECT id, attendance_date, session_label, status, note
       FROM attendance_records
       WHERE student_user_id = ?
       ORDER BY attendance_date DESC
       LIMIT 30`
    )
    .all(id);

  const auditLogs = db
    .prepare(
      `SELECT a.id, a.action, a.entity_type, a.previous_value, a.new_value, a.created_at,
              u.full_name as actor_name
       FROM audit_logs a
       LEFT JOIN users u ON u.id = a.actor_user_id
       WHERE a.entity_id = ? OR (a.entity_type = 'FEE_ACCOUNT' AND a.entity_id = ?)
       ORDER BY a.created_at DESC
       LIMIT 25`
    )
    .all(id, fees.accountId ?? "");

  return NextResponse.json({
    student: {
      id: row.id,
      username: row.username,
      fullName: row.full_name,
      status: row.status,
      phone: row.phone,
      email: row.email,
      lastLoginAt: row.last_login_at,
      createdAt: row.created_at,
      studentCode: row.student_code,
      categoryId: row.category_id,
      courseId: row.course_id,
      batchId: row.batch_id,
      academicYear: row.academic_year,
      joinedAt: row.joined_at,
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
    attendanceHistory,
    auditLogs,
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
    runInTransaction((db) => {
      const existing = db
        .prepare(
          `SELECT u.id, u.full_name, u.status, u.phone, u.email,
                  sp.category_id, sp.course_id, sp.batch_id, sp.academic_year,
                  sp.address, sp.guardian_name, sp.guardian_phone, sp.notes, sp.joined_at
           FROM users u
           JOIN student_profiles sp ON sp.user_id = u.id
           WHERE u.id = ? AND u.role = 'STUDENT'`
        )
        .get(id) as
        | {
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
            joined_at: string;
          }
        | undefined;

      if (!existing) {
        throw new Error("NOT_FOUND");
      }

      db.prepare(
        `UPDATE users
         SET full_name = ?, status = ?, phone = ?, email = ?, updated_at = datetime('now')
         WHERE id = ?`
      ).run(
        d.fullName ?? existing.full_name,
        d.status ?? existing.status,
        d.phone !== undefined ? (d.phone || null) : existing.phone,
        d.email !== undefined ? (d.email || null) : existing.email,
        id
      );

      db.prepare(
        `UPDATE student_profiles
         SET category_id = ?, course_id = ?, batch_id = ?, academic_year = ?,
             joined_at = ?, address = ?, guardian_name = ?, guardian_phone = ?, notes = ?
         WHERE user_id = ?`
      ).run(
        d.categoryId !== undefined ? (d.categoryId || null) : existing.category_id,
        d.courseId !== undefined ? (d.courseId || null) : existing.course_id,
        d.batchId !== undefined ? (d.batchId || null) : existing.batch_id,
        d.academicYear ?? existing.academic_year,
        d.joinedAt ?? existing.joined_at,
        d.address !== undefined ? (d.address || null) : existing.address,
        d.guardianName !== undefined ? (d.guardianName || null) : existing.guardian_name,
        d.guardianPhone !== undefined ? (d.guardianPhone || null) : existing.guardian_phone,
        d.notes !== undefined ? (d.notes || null) : existing.notes,
        id
      );

      // Immediately revoke active sessions if deactivated or archived
      if (d.status && d.status !== "ACTIVE") {
        db.prepare("DELETE FROM sessions WHERE user_id = ?").run(id);
      }

      writeAuditLog(db, {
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
