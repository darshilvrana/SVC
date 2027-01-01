import { getSql, toIsoStringSafe } from "@/lib/db";

export interface TeacherListItem {
  id: string;
  username: string;
  fullName: string;
  status: "ACTIVE" | "INACTIVE" | "ARCHIVED";
  phone: string | null;
  email: string | null;
  employeeCode: string;
  specialization: string | null;
  qualification: string | null;
  joinedAt: string;
  lastLoginAt: string | null;
  assignmentCount: number;
}

export interface TeacherAssignmentItem {
  id: string;
  teacherUserId: string;
  courseId: string;
  courseName: string;
  courseCode: string;
  subjectId: string | null;
  subjectName: string | null;
  batchId: string | null;
  batchName: string | null;
  academicYear: string;
  isActive: boolean;
  createdAt: string;
}

export interface TeacherDetail {
  id: string;
  username: string;
  fullName: string;
  status: "ACTIVE" | "INACTIVE" | "ARCHIVED";
  phone: string | null;
  email: string | null;
  employeeCode: string;
  specialization: string | null;
  qualification: string | null;
  joinedAt: string;
  bio: string | null;
  notes: string | null;
  lastLoginAt: string | null;
  createdAt: string;
  assignments: TeacherAssignmentItem[];
}

export async function listTeachers(params: {
  q?: string;
  status?: string;
  sort?: string;
  dir?: string;
  page?: number;
  pageSize?: number;
}): Promise<{
  items: TeacherListItem[];
  total: number;
  page: number;
  pageSize: number;
  totalPages: number;
}> {
  const q = (params.q ?? "").trim().toLowerCase();
  const status = (params.status ?? "").trim();
  const page = Math.max(1, params.page ?? 1);
  const pageSize = Math.min(100, Math.max(5, params.pageSize ?? 20));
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
      employee_code: string;
      specialization: string | null;
      qualification: string | null;
      joined_at: Date | string;
      assignment_count: string;
    }[]
  >`
    SELECT
      u.id, u.username, u.full_name, u.status, u.phone, u.email, u.last_login_at,
      tp.employee_code, tp.specialization, tp.qualification, tp.joined_at,
      (
        SELECT COUNT(*)::text
        FROM teacher_assignments ta
        WHERE ta.teacher_user_id = u.id AND ta.is_active = TRUE
      ) AS assignment_count
    FROM users u
    JOIN teacher_profiles tp ON tp.user_id = u.id
    WHERE u.role = 'TEACHER'
      AND (
        ${q} = ''
        OR LOWER(u.full_name) LIKE ${`%${q}%`}
        OR LOWER(u.username) LIKE ${`%${q}%`}
        OR LOWER(tp.employee_code) LIKE ${`%${q}%`}
        OR LOWER(COALESCE(tp.specialization, '')) LIKE ${`%${q}%`}
      )
      AND (${status} = '' OR u.status = ${status})
    ORDER BY u.created_at DESC
  `;

  const total = rows.length;
  const totalPages = Math.max(1, Math.ceil(total / pageSize));
  const safePage = Math.min(page, totalPages);
  const start = (safePage - 1) * pageSize;

  const sort = (params.sort ?? "code").trim();
  const dirFactor = (params.dir ?? "asc").toLowerCase() === "desc" ? -1 : 1;
  const naturalCmp = new Intl.Collator("en", { numeric: true, sensitivity: "base" });
  const textCmp = new Intl.Collator("en", { sensitivity: "base" });

  const allItems: TeacherListItem[] = rows.map((r) => ({
    id: r.id,
    username: r.username,
    fullName: r.full_name,
    status: r.status,
    phone: r.phone,
    email: r.email,
    employeeCode: r.employee_code,
    specialization: r.specialization,
    qualification: r.qualification,
    joinedAt: toIsoStringSafe(r.joined_at),
    lastLoginAt: r.last_login_at ? toIsoStringSafe(r.last_login_at) : null,
    assignmentCount: Number.parseInt(r.assignment_count, 10) || 0,
  }));

  allItems.sort((a, b) => {
    let cmp = 0;
    if (sort === "name") {
      cmp = textCmp.compare(a.fullName, b.fullName);
    } else if (sort === "specialization") {
      const av = a.specialization ?? "";
      const bv = b.specialization ?? "";
      if (!av && bv) return 1;
      if (av && !bv) return -1;
      cmp = textCmp.compare(av, bv);
    } else if (sort === "assignments") {
      cmp = a.assignmentCount - b.assignmentCount;
    } else if (sort === "status") {
      cmp = textCmp.compare(a.status, b.status);
    } else {
      cmp = naturalCmp.compare(a.employeeCode, b.employeeCode);
    }
    if (cmp !== 0) return cmp * dirFactor;
    return naturalCmp.compare(a.employeeCode, b.employeeCode);
  });

  const items = allItems.slice(start, start + pageSize);

  return { items, total, page: safePage, pageSize, totalPages };
}

export async function getTeacherAssignments(
  teacherUserId: string,
  activeOnly = true
): Promise<TeacherAssignmentItem[]> {
  const sql = getSql();
  const rows = await sql<
    {
      id: string;
      teacher_user_id: string;
      course_id: string;
      course_name: string;
      course_code: string;
      subject_id: string | null;
      subject_name: string | null;
      batch_id: string | null;
      batch_name: string | null;
      academic_year: string;
      is_active: boolean;
      created_at: Date | string;
    }[]
  >`
    SELECT
      ta.id, ta.teacher_user_id, ta.course_id,
      c.name_en AS course_name, c.code AS course_code,
      ta.subject_id, s.name_en AS subject_name,
      ta.batch_id, b.name AS batch_name,
      ta.academic_year, ta.is_active, ta.created_at
    FROM teacher_assignments ta
    JOIN courses c ON c.id = ta.course_id
    LEFT JOIN subjects s ON s.id = ta.subject_id
    LEFT JOIN batches b ON b.id = ta.batch_id
    WHERE ta.teacher_user_id = ${teacherUserId}
      AND (${activeOnly} = FALSE OR ta.is_active = TRUE)
    ORDER BY ta.created_at DESC
  `;

  return rows.map((r) => ({
    id: r.id,
    teacherUserId: r.teacher_user_id,
    courseId: r.course_id,
    courseName: r.course_name,
    courseCode: r.course_code,
    subjectId: r.subject_id,
    subjectName: r.subject_name,
    batchId: r.batch_id,
    batchName: r.batch_name,
    academicYear: r.academic_year,
    isActive: r.is_active,
    createdAt: toIsoStringSafe(r.created_at),
  }));
}

export async function getTeacherDetail(teacherUserId: string): Promise<TeacherDetail | null> {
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
      employee_code: string;
      specialization: string | null;
      qualification: string | null;
      joined_at: Date | string;
      bio: string | null;
      notes: string | null;
    }[]
  >`
    SELECT
      u.id, u.username, u.full_name, u.status, u.phone, u.email, u.last_login_at, u.created_at,
      tp.employee_code, tp.specialization, tp.qualification, tp.joined_at, tp.bio, tp.notes
    FROM users u
    JOIN teacher_profiles tp ON tp.user_id = u.id
    WHERE u.id = ${teacherUserId} AND u.role = 'TEACHER'
    LIMIT 1
  `;

  const r = rows[0];
  if (!r) return null;

  const assignments = await getTeacherAssignments(teacherUserId, false);
  return {
    id: r.id,
    username: r.username,
    fullName: r.full_name,
    status: r.status,
    phone: r.phone,
    email: r.email,
    employeeCode: r.employee_code,
    specialization: r.specialization,
    qualification: r.qualification,
    joinedAt: toIsoStringSafe(r.joined_at),
    bio: r.bio,
    notes: r.notes,
    lastLoginAt: r.last_login_at ? toIsoStringSafe(r.last_login_at) : null,
    createdAt: toIsoStringSafe(r.created_at),
    assignments,
  };
}

/**
 * Pure helper to check whether a teacher's active assignments authorize access
 * to a specific (courseId, batchId) scope.
 */
export function matchesTeacherAssignment(
  assignments: Pick<TeacherAssignmentItem, "courseId" | "batchId" | "isActive">[],
  courseId: string,
  batchId?: string | null
): boolean {
  return assignments.some((a) => {
    if (!a.isActive) return false;
    if (a.courseId !== courseId) return false;
    // Assignment with NULL batch covers the whole course
    if (!a.batchId) return true;
    return a.batchId === (batchId ?? null);
  });
}

export async function getTeacherAuthorizedStudents(
  teacherUserId: string,
  filters?: { q?: string; courseId?: string; batchId?: string }
) {
  const assignments = await getTeacherAssignments(teacherUserId, true);
  if (assignments.length === 0) return { assignments, students: [] };

  const q = (filters?.q ?? "").trim().toLowerCase();
  const courseId = (filters?.courseId ?? "").trim();
  const batchId = (filters?.batchId ?? "").trim();
  const sql = getSql();

  const rows = await sql<
    {
      id: string;
      full_name: string;
      status: string;
      student_code: string;
      course_id: string | null;
      course_name: string | null;
      batch_id: string | null;
      batch_name: string | null;
      academic_year: string;
      present_count: string;
      absent_count: string;
    }[]
  >`
    SELECT
      u.id, u.full_name, u.status,
      sp.student_code, sp.course_id, c.name_en AS course_name,
      sp.batch_id, b.name AS batch_name, sp.academic_year,
      COALESCE((SELECT COUNT(*)::text FROM attendance_records ar WHERE ar.student_user_id = u.id AND ar.status = 'PRESENT'), '0') AS present_count,
      COALESCE((SELECT COUNT(*)::text FROM attendance_records ar WHERE ar.student_user_id = u.id AND ar.status = 'ABSENT'), '0') AS absent_count
    FROM users u
    JOIN student_profiles sp ON sp.user_id = u.id
    LEFT JOIN courses c ON c.id = sp.course_id
    LEFT JOIN batches b ON b.id = sp.batch_id
    WHERE u.role = 'STUDENT'
      AND u.status = 'ACTIVE'
      AND EXISTS (
        SELECT 1 FROM teacher_assignments ta
        WHERE ta.teacher_user_id = ${teacherUserId}
          AND ta.is_active = TRUE
          AND ta.course_id = sp.course_id
          AND (ta.batch_id IS NULL OR ta.batch_id = sp.batch_id)
      )
      AND (${q} = '' OR LOWER(u.full_name) LIKE ${`%${q}%`} OR LOWER(sp.student_code) LIKE ${`%${q}%`})
      AND (${courseId} = '' OR sp.course_id = ${courseId})
      AND (${batchId} = '' OR sp.batch_id = ${batchId})
    ORDER BY u.full_name ASC
  `;

  const students = rows.map((r) => {
    const present = Number.parseInt(r.present_count, 10) || 0;
    const absent = Number.parseInt(r.absent_count, 10) || 0;
    const total = present + absent;
    return {
      id: r.id,
      fullName: r.full_name,
      studentCode: r.student_code,
      courseId: r.course_id,
      courseName: r.course_name,
      batchId: r.batch_id,
      batchName: r.batch_name,
      academicYear: r.academic_year,
      presentDays: present,
      absentDays: absent,
      attendancePercent: total > 0 ? Math.round((present / total) * 100) : null,
    };
  });

  return { assignments, students };
}

export async function getTeacherDashboardData(teacherUserId: string) {
  const assignments = await getTeacherAssignments(teacherUserId, true);
  const { students } = await getTeacherAuthorizedStudents(teacherUserId);
  const sql = getSql();

  const distinctCourses = new Set(assignments.map((a) => a.courseId)).size;
  const distinctSubjects = new Set(assignments.filter((a) => a.subjectId).map((a) => a.subjectId)).size;
  const distinctBatches = new Set(assignments.filter((a) => a.batchId).map((a) => a.batchId)).size;

  const jsDay = new Date().getDay(); // 0=Sun, 1..6=Mon..Sat
  const weekday = jsDay >= 1 && jsDay <= 6 ? jsDay : 1;

  const todayClasses =
    assignments.length === 0
      ? []
      : await sql<
          {
            id: string;
            course_name: string;
            batch_name: string | null;
            subject_name: string;
            start_time: string;
            end_time: string;
            room: string | null;
          }[]
        >`
          SELECT te.id, c.name_en AS course_name, b.name AS batch_name,
                 s.name_en AS subject_name, te.start_time, te.end_time, te.room
          FROM timetable_entries te
          JOIN courses c ON c.id = te.course_id
          JOIN subjects s ON s.id = te.subject_id
          LEFT JOIN batches b ON b.id = te.batch_id
          WHERE te.is_published = TRUE
            AND te.weekday = ${weekday}
            AND EXISTS (
              SELECT 1 FROM teacher_assignments ta
              WHERE ta.teacher_user_id = ${teacherUserId}
                AND ta.is_active = TRUE
                AND ta.course_id = te.course_id
                AND (ta.batch_id IS NULL OR ta.batch_id = te.batch_id)
                AND (ta.subject_id IS NULL OR ta.subject_id = te.subject_id)
            )
          ORDER BY te.start_time ASC
        `;

  const attendanceTodayRows = await sql<{ present_cnt: string; absent_cnt: string }[]>`
    SELECT
      COALESCE(SUM(CASE WHEN ar.status = 'PRESENT' THEN 1 ELSE 0 END), 0)::text AS present_cnt,
      COALESCE(SUM(CASE WHEN ar.status = 'ABSENT' THEN 1 ELSE 0 END), 0)::text AS absent_cnt
    FROM attendance_records ar
    WHERE ar.attendance_date = CURRENT_DATE
      AND EXISTS (
        SELECT 1 FROM teacher_assignments ta
        WHERE ta.teacher_user_id = ${teacherUserId}
          AND ta.is_active = TRUE
          AND ta.course_id = ar.course_id
          AND (ta.batch_id IS NULL OR ta.batch_id = ar.batch_id)
      )
  `;

  return {
    assignments,
    metrics: {
      assignedCourses: distinctCourses,
      assignedSubjects: distinctSubjects,
      assignedBatches: distinctBatches,
      authorizedStudents: students.length,
      todayPresent: Number.parseInt(attendanceTodayRows[0]?.present_cnt ?? "0", 10) || 0,
      todayAbsent: Number.parseInt(attendanceTodayRows[0]?.absent_cnt ?? "0", 10) || 0,
    },
    todayClasses: todayClasses.map((c) => ({ ...c })),
    recentStudents: students.slice(0, 6),
  };
}
