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

  const [fees, attendance, attendanceHistory, auditLogs, colCheck] = await Promise.all([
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
    sql<{ count: number }[]>`
      SELECT COUNT(*)::int AS count
      FROM information_schema.columns
      WHERE table_schema = 'public'
        AND table_name = 'student_profiles'
        AND column_name IN ('school_name', 'school_time', 'last_exam_percentage', 'parent_occupation')
    `,
  ]);

  let admissionDetails: {
    school_name: string | null;
    school_time: string | null;
    last_exam_percentage: string | null;
    parent_occupation: string | null;
  } = {
    school_name: null,
    school_time: null,
    last_exam_percentage: null,
    parent_occupation: null,
  };
  if ((colCheck[0]?.count ?? 0) === 4) {
    const admRows = await sql<
      {
        school_name: string | null;
        school_time: string | null;
        last_exam_percentage: string | null;
        parent_occupation: string | null;
      }[]
    >`
      SELECT school_name, school_time, last_exam_percentage::text, parent_occupation
      FROM student_profiles
      WHERE user_id = ${id}
      LIMIT 1
    `;
    if (admRows[0]) admissionDetails = admRows[0];
  }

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
      schoolName: admissionDetails.school_name,
      schoolTime: admissionDetails.school_time,
      lastExamPercentage:
        admissionDetails.last_exam_percentage !== null
          ? Number(admissionDetails.last_exam_percentage)
          : null,
      parentOccupation: admissionDetails.parent_occupation,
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

      // Reject reassigning a student into discontinued Diploma category/course
      if (d.categoryId?.trim().toLowerCase() === "cat-diploma") {
        throw new Error("DIPLOMA_DISCONTINUED");
      }
      if (d.categoryId && d.categoryId.trim()) {
        const catCheck = await tx<{ id: string; slug: string }[]>`
          SELECT id, slug FROM education_categories WHERE id = ${d.categoryId.trim()} LIMIT 1
        `;
        if (catCheck[0] && (catCheck[0].id === "cat-diploma" || catCheck[0].slug.toLowerCase() === "diploma")) {
          throw new Error("DIPLOMA_DISCONTINUED");
        }
      }
      if (d.courseId && d.courseId.trim()) {
        const courseCheck = await tx<{ category_id: string; category_slug: string }[]>`
          SELECT c.category_id, ec.slug AS category_slug
          FROM courses c
          JOIN education_categories ec ON ec.id = c.category_id
          WHERE c.id = ${d.courseId.trim()}
          LIMIT 1
        `;
        if (
          courseCheck[0] &&
          (courseCheck[0].category_id === "cat-diploma" ||
            courseCheck[0].category_slug.toLowerCase() === "diploma")
        ) {
          throw new Error("DIPLOMA_DISCONTINUED");
        }
      }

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

      const hasAnyAdmissionField =
        d.schoolName !== undefined ||
        d.schoolTime !== undefined ||
        d.lastExamPercentage !== undefined ||
        d.parentOccupation !== undefined;

      if (hasAnyAdmissionField) {
        const colCheck = await tx<{ count: number }[]>`
          SELECT COUNT(*)::int AS count
          FROM information_schema.columns
          WHERE table_schema = 'public'
            AND table_name = 'student_profiles'
            AND column_name IN ('school_name', 'school_time', 'last_exam_percentage', 'parent_occupation')
        `;
        if ((colCheck[0]?.count ?? 0) === 4) {
          const curAdm = await tx<
            {
              school_name: string | null;
              school_time: string | null;
              last_exam_percentage: string | null;
              parent_occupation: string | null;
            }[]
          >`
            SELECT school_name, school_time, last_exam_percentage::text, parent_occupation
            FROM student_profiles
            WHERE user_id = ${id}
            LIMIT 1
          `;
          const cur = curAdm[0];
          const nextPct =
            d.lastExamPercentage === undefined
              ? cur?.last_exam_percentage !== null && cur?.last_exam_percentage !== undefined
                ? Number(cur.last_exam_percentage)
                : null
              : d.lastExamPercentage === "" || d.lastExamPercentage === null
              ? null
              : Number(Number(d.lastExamPercentage).toFixed(2));

          await tx`
            UPDATE student_profiles
            SET school_name = ${d.schoolName !== undefined ? d.schoolName || null : (cur?.school_name ?? null)},
                school_time = ${d.schoolTime !== undefined ? d.schoolTime || null : (cur?.school_time ?? null)},
                last_exam_percentage = ${nextPct},
                parent_occupation = ${d.parentOccupation !== undefined ? d.parentOccupation || null : (cur?.parent_occupation ?? null)}
            WHERE user_id = ${id}
          `;
        }
      }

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
    if (err instanceof Error && err.message === "DIPLOMA_DISCONTINUED") {
      return NextResponse.json({ error: "diplomaDiscontinued" }, { status: 400 });
    }
    return NextResponse.json({ error: "updateFailed" }, { status: 500 });
  }

  return NextResponse.json({ ok: true });
}
