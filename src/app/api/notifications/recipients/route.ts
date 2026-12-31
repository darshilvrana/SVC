import { NextResponse } from "next/server";
import { requireApiUser } from "@/lib/auth/guards";
import { getSql } from "@/lib/db";
import { TARGETABLE_ROLES } from "@/lib/notifications";

/**
 * Authorized recipient selector data for Notification Composer.
 * - ADMIN / OWNER: all active courses, batches, and searchable students.
 * - TEACHER: strictly restricted to courses, batches, and students matching active teacher_assignments.
 * - STUDENT / PARENT: 403 forbidden.
 */
export async function GET(request: Request) {
  const auth = await requireApiUser();
  if (auth.error) return auth.error;

  const isAdmin = auth.user.role === "OWNER" || auth.user.role === "ADMIN";
  const isTeacher = auth.user.role === "TEACHER";
  if (!isAdmin && !isTeacher) {
    return NextResponse.json({ error: "forbidden" }, { status: 403 });
  }

  const { searchParams } = new URL(request.url);
  const q = (searchParams.get("q") ?? "").trim().toLowerCase();
  const courseId = (searchParams.get("courseId") ?? "").trim();
  const batchId = (searchParams.get("batchId") ?? "").trim();
  const sql = getSql();

  if (isAdmin) {
    const [courses, batches, students] = await Promise.all([
      sql<{ id: string; code: string; name_en: string; category_name: string }[]>`
        SELECT c.id, c.code, c.name_en, ec.name_en AS category_name
        FROM courses c
        JOIN education_categories ec ON ec.id = c.category_id
        WHERE c.is_active = TRUE
          AND ec.is_active = TRUE
          AND ec.id <> 'cat-diploma'
          AND LOWER(ec.slug) <> 'diploma'
        ORDER BY ec.sort_order ASC, c.sort_order ASC, c.name_en ASC
      `,
      sql<{ id: string; name: string; course_id: string; course_name: string; academic_year: string }[]>`
        SELECT b.id, b.name, b.course_id, c.name_en AS course_name, b.academic_year
        FROM batches b
        JOIN courses c ON c.id = b.course_id
        JOIN education_categories ec ON ec.id = c.category_id
        WHERE b.is_active = TRUE
          AND c.is_active = TRUE
          AND ec.id <> 'cat-diploma'
          AND LOWER(ec.slug) <> 'diploma'
        ORDER BY c.sort_order ASC, b.name ASC
      `,
      sql<
        {
          id: string;
          full_name: string;
          student_code: string;
          course_id: string | null;
          course_name: string | null;
          batch_id: string | null;
          batch_name: string | null;
        }[]
      >`
        SELECT u.id, u.full_name, sp.student_code,
               sp.course_id, c.name_en AS course_name,
               sp.batch_id, b.name AS batch_name
        FROM users u
        JOIN student_profiles sp ON sp.user_id = u.id
        LEFT JOIN courses c ON c.id = sp.course_id
        LEFT JOIN batches b ON b.id = sp.batch_id
        WHERE u.role = 'STUDENT' AND u.status = 'ACTIVE'
          AND (${courseId} = '' OR sp.course_id = ${courseId})
          AND (${batchId} = '' OR sp.batch_id = ${batchId})
          AND (
            ${q} = ''
            OR LOWER(u.full_name) LIKE ${`%${q}%`}
            OR LOWER(sp.student_code) LIKE ${`%${q}%`}
            OR LOWER(COALESCE(c.name_en, '')) LIKE ${`%${q}%`}
            OR LOWER(COALESCE(b.name, '')) LIKE ${`%${q}%`}
          )
        ORDER BY u.full_name ASC
        LIMIT 80
      `,
    ]);

    return NextResponse.json({
      canBroadcastAll: true,
      canTargetRoles: true,
      availableRoles: [...TARGETABLE_ROLES],
      courses: courses.map((c) => ({
        id: c.id,
        code: c.code,
        name: c.name_en,
        categoryName: c.category_name,
      })),
      batches: batches.map((b) => ({
        id: b.id,
        name: b.name,
        courseId: b.course_id,
        courseName: b.course_name,
        academicYear: b.academic_year,
      })),
      students: students.map((s) => ({
        id: s.id,
        fullName: s.full_name,
        studentCode: s.student_code,
        courseId: s.course_id,
        courseName: s.course_name,
        batchId: s.batch_id,
        batchName: s.batch_name,
      })),
    });
  }

  // TEACHER: strictly scoped to active teacher_assignments
  const [courses, batches, students] = await Promise.all([
    sql<{ id: string; code: string; name_en: string; category_name: string }[]>`
      SELECT DISTINCT c.id, c.code, c.name_en, ec.name_en AS category_name
      FROM teacher_assignments ta
      JOIN courses c ON c.id = ta.course_id AND c.is_active = TRUE
      JOIN education_categories ec ON ec.id = c.category_id
      WHERE ta.teacher_user_id = ${auth.user.id} AND ta.is_active = TRUE
        AND ec.id <> 'cat-diploma' AND LOWER(ec.slug) <> 'diploma'
      ORDER BY c.name_en ASC
    `,
    sql<{ id: string; name: string; course_id: string; course_name: string; academic_year: string }[]>`
      SELECT DISTINCT b.id, b.name, b.course_id, c.name_en AS course_name, b.academic_year
      FROM teacher_assignments ta
      JOIN courses c ON c.id = ta.course_id
      JOIN education_categories ec ON ec.id = c.category_id
      JOIN batches b ON b.course_id = ta.course_id
        AND b.is_active = TRUE
        AND (ta.batch_id IS NULL OR ta.batch_id = b.id)
      WHERE ta.teacher_user_id = ${auth.user.id} AND ta.is_active = TRUE
        AND ec.id <> 'cat-diploma' AND LOWER(ec.slug) <> 'diploma'
      ORDER BY b.name ASC
    `,
    sql<
      {
        id: string;
        full_name: string;
        student_code: string;
        course_id: string | null;
        course_name: string | null;
        batch_id: string | null;
        batch_name: string | null;
      }[]
    >`
      SELECT DISTINCT u.id, u.full_name, sp.student_code,
             sp.course_id, c.name_en AS course_name,
             sp.batch_id, b.name AS batch_name
      FROM users u
      JOIN student_profiles sp ON sp.user_id = u.id
      LEFT JOIN courses c ON c.id = sp.course_id
      LEFT JOIN batches b ON b.id = sp.batch_id
      WHERE u.role = 'STUDENT' AND u.status = 'ACTIVE'
        AND EXISTS (
          SELECT 1 FROM teacher_assignments ta
          WHERE ta.teacher_user_id = ${auth.user.id}
            AND ta.is_active = TRUE
            AND ta.course_id = sp.course_id
            AND (ta.batch_id IS NULL OR ta.batch_id = sp.batch_id)
        )
        AND (${courseId} = '' OR sp.course_id = ${courseId})
        AND (${batchId} = '' OR sp.batch_id = ${batchId})
        AND (
          ${q} = ''
          OR LOWER(u.full_name) LIKE ${`%${q}%`}
          OR LOWER(sp.student_code) LIKE ${`%${q}%`}
          OR LOWER(COALESCE(c.name_en, '')) LIKE ${`%${q}%`}
          OR LOWER(COALESCE(b.name, '')) LIKE ${`%${q}%`}
        )
      ORDER BY u.full_name ASC
      LIMIT 80
    `,
  ]);

  return NextResponse.json({
    canBroadcastAll: false,
    canTargetRoles: false,
    availableRoles: [],
    courses: courses.map((c) => ({
      id: c.id,
      code: c.code,
      name: c.name_en,
      categoryName: c.category_name,
    })),
    batches: batches.map((b) => ({
      id: b.id,
      name: b.name,
      courseId: b.course_id,
      courseName: b.course_name,
      academicYear: b.academic_year,
    })),
    students: students.map((s) => ({
      id: s.id,
      fullName: s.full_name,
      studentCode: s.student_code,
      courseId: s.course_id,
      courseName: s.course_name,
      batchId: s.batch_id,
      batchName: s.batch_name,
    })),
  });
}
