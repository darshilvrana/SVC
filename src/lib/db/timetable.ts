import { getSql } from "@/lib/db";
import type { SessionUser } from "@/lib/types";
import type {
  TimetableEntry,
  TimetableSessionType,
  TimetableSessionWindow,
} from "@/lib/timetable";

let cachedHasEnhancedSchema: boolean | null = null;
let cachedCheckTime = 0;

/**
 * Checks whether migration 0011_timetable_enhancement.sql has been applied.
 * Caches TRUE permanently and re-checks FALSE every 60s so pages immediately upgrade
 * once the admin executes the migration in Supabase SQL Editor.
 */
export async function hasEnhancedTimetableSchema(): Promise<boolean> {
  if (cachedHasEnhancedSchema === true) return true;
  if (cachedHasEnhancedSchema === false && Date.now() - cachedCheckTime < 60_000) {
    return false;
  }
  try {
    const sql = getSql();
    const rows = await sql<{ count: number }[]>`
      SELECT COUNT(*)::int AS count
      FROM information_schema.columns
      WHERE table_schema = 'public'
        AND table_name = 'timetable_entries'
        AND column_name IN ('session_type', 'academic_year', 'needs_verification', 'original_label_gu')
    `;
    const ok = (rows[0]?.count ?? 0) === 4;
    cachedHasEnhancedSchema = ok;
    cachedCheckTime = Date.now();
    return ok;
  } catch {
    return false;
  }
}

export function resetTimetableSchemaCache(): void {
  cachedHasEnhancedSchema = null;
  cachedCheckTime = 0;
}

function normalizeLegacyRow(r: Record<string, unknown>): TimetableEntry {
  return {
    id: String(r.id),
    course_id: String(r.course_id),
    batch_id: r.batch_id ? String(r.batch_id) : null,
    subject_id: r.subject_id ? String(r.subject_id) : null,
    weekday: Number(r.weekday),
    start_time: r.start_time ? String(r.start_time) : null,
    end_time: r.end_time ? String(r.end_time) : null,
    teacher_name: r.teacher_name ? String(r.teacher_name) : null,
    teacher_user_id: r.teacher_user_id ? String(r.teacher_user_id) : null,
    room: r.room ? String(r.room) : null,
    is_published: r.is_published ? 1 : 0,
    is_active: r.is_active === undefined ? true : Boolean(r.is_active),
    session_type: (r.session_type as TimetableSessionType) || "GENERAL",
    academic_year: r.academic_year ? String(r.academic_year) : "2026-27",
    display_label_en: r.display_label_en ? String(r.display_label_en) : null,
    display_label_gu: r.display_label_gu ? String(r.display_label_gu) : null,
    display_label_hi: r.display_label_hi ? String(r.display_label_hi) : null,
    original_label_gu: r.original_label_gu ? String(r.original_label_gu) : null,
    printed_time_note: r.printed_time_note ? String(r.printed_time_note) : null,
    needs_verification: Boolean(r.needs_verification),
    verification_note: r.verification_note ? String(r.verification_note) : null,
    notes: r.notes ? String(r.notes) : null,
    subject_en: r.subject_en ? String(r.subject_en) : null,
    subject_gu: r.subject_gu ? String(r.subject_gu) : null,
    subject_hi: r.subject_hi ? String(r.subject_hi) : null,
    course_en: String(r.course_en ?? ""),
    course_code: r.course_code ? String(r.course_code) : undefined,
    batch_name: r.batch_name ? String(r.batch_name) : null,
  };
}

export async function getTimetableSessionWindows(courseId?: string, academicYear?: string): Promise<TimetableSessionWindow[]> {
  const enhanced = await hasEnhancedTimetableSchema();
  if (!enhanced) return [];
  const sql = getSql();
  try {
    const rows = await sql<TimetableSessionWindow[]>`
      SELECT id, course_id, academic_year, session_type, day_scope, start_time, end_time,
             source_label_gu, needs_verification, verification_note
      FROM timetable_session_windows
      WHERE is_active = TRUE
        AND (${courseId ?? ""} = '' OR course_id = ${courseId ?? ""})
        AND (${academicYear ?? ""} = '' OR academic_year = ${academicYear ?? ""})
      ORDER BY course_id ASC, start_time ASC
    `;
    return rows.map((r) => ({ ...r }));
  } catch {
    return [];
  }
}

export async function getAdminTimetableEntries(filters?: {
  courseId?: string;
  academicYear?: string;
  teacherUserId?: string;
  weekday?: number;
  needsVerification?: boolean;
}): Promise<{ entries: TimetableEntry[]; enhancedSchema: boolean }> {
  const enhanced = await hasEnhancedTimetableSchema();
  const sql = getSql();
  const courseId = (filters?.courseId ?? "").trim();
  const weekday = filters?.weekday ?? 0;

  if (!enhanced) {
    const rows = await sql<Record<string, unknown>[]>`
      SELECT t.*, s.name_en AS subject_en, s.name_gu AS subject_gu, s.name_hi AS subject_hi,
             c.name_en AS course_en, c.code AS course_code, b.name AS batch_name
      FROM timetable_entries t
      LEFT JOIN subjects s ON s.id = t.subject_id
      JOIN courses c ON c.id = t.course_id
      LEFT JOIN batches b ON b.id = t.batch_id
      WHERE (${courseId} = '' OR t.course_id = ${courseId})
        AND (${weekday} = 0 OR t.weekday = ${weekday})
      ORDER BY c.sort_order ASC, t.weekday ASC, t.start_time ASC NULLS LAST
    `;
    return { entries: rows.map(normalizeLegacyRow), enhancedSchema: false };
  }

  const academicYear = (filters?.academicYear ?? "").trim();
  const teacherUserId = (filters?.teacherUserId ?? "").trim();
  const onlyUnverified = Boolean(filters?.needsVerification);

  const rows = await sql<Record<string, unknown>[]>`
    SELECT t.*, s.name_en AS subject_en, s.name_gu AS subject_gu, s.name_hi AS subject_hi,
           c.name_en AS course_en, c.code AS course_code, b.name AS batch_name
    FROM timetable_entries t
    LEFT JOIN subjects s ON s.id = t.subject_id
    JOIN courses c ON c.id = t.course_id
    LEFT JOIN batches b ON b.id = t.batch_id
    WHERE (${courseId} = '' OR t.course_id = ${courseId})
      AND (${academicYear} = '' OR t.academic_year = ${academicYear})
      AND (${teacherUserId} = '' OR t.teacher_user_id = ${teacherUserId})
      AND (${weekday} = 0 OR t.weekday = ${weekday})
      AND (${onlyUnverified} = FALSE OR t.needs_verification = TRUE)
    ORDER BY c.sort_order ASC, t.weekday ASC, t.start_time ASC NULLS LAST, t.sort_order ASC
  `;
  return { entries: rows.map(normalizeLegacyRow), enhancedSchema: true };
}

export async function getStudentTimetableData(user: SessionUser): Promise<{
  entries: TimetableEntry[];
  windows: TimetableSessionWindow[];
  enhancedSchema: boolean;
}> {
  if (!user.courseId) {
    return { entries: [], windows: [], enhancedSchema: await hasEnhancedTimetableSchema() };
  }
  const enhanced = await hasEnhancedTimetableSchema();
  const sql = getSql();

  const rows = enhanced
    ? await sql<Record<string, unknown>[]>`
        SELECT t.*, s.name_en AS subject_en, s.name_gu AS subject_gu, s.name_hi AS subject_hi,
               c.name_en AS course_en, c.code AS course_code, b.name AS batch_name
        FROM timetable_entries t
        LEFT JOIN subjects s ON s.id = t.subject_id
        JOIN courses c ON c.id = t.course_id
        LEFT JOIN batches b ON b.id = t.batch_id
        WHERE t.is_published = TRUE
          AND t.is_active = TRUE
          AND t.course_id = ${user.courseId}
          AND (t.batch_id IS NULL OR t.batch_id = ${user.batchId ?? ""})
        ORDER BY t.weekday ASC, t.start_time ASC NULLS LAST, t.sort_order ASC
      `
    : await sql<Record<string, unknown>[]>`
        SELECT t.*, s.name_en AS subject_en, s.name_gu AS subject_gu, s.name_hi AS subject_hi,
               c.name_en AS course_en, c.code AS course_code, b.name AS batch_name
        FROM timetable_entries t
        LEFT JOIN subjects s ON s.id = t.subject_id
        JOIN courses c ON c.id = t.course_id
        LEFT JOIN batches b ON b.id = t.batch_id
        WHERE t.is_published = TRUE
          AND t.course_id = ${user.courseId}
          AND (t.batch_id IS NULL OR t.batch_id = ${user.batchId ?? ""})
        ORDER BY t.weekday ASC, t.start_time ASC
      `;

  const windows = await getTimetableSessionWindows(user.courseId, user.academicYear ?? undefined);
  return { entries: rows.map(normalizeLegacyRow), windows, enhancedSchema: enhanced };
}

export async function getTeacherTimetableData(teacherUserId: string): Promise<{
  entries: TimetableEntry[];
  windows: TimetableSessionWindow[];
  enhancedSchema: boolean;
}> {
  const enhanced = await hasEnhancedTimetableSchema();
  const sql = getSql();

  const assignments = await sql<
    { course_id: string; subject_id: string | null; batch_id: string | null }[]
  >`
    SELECT course_id, subject_id, batch_id
    FROM teacher_assignments
    WHERE teacher_user_id = ${teacherUserId}
      AND is_active = TRUE
  `;

  const courseIds = [...new Set(assignments.map((a) => a.course_id))];

  const rows = enhanced
    ? await sql<Record<string, unknown>[]>`
        SELECT DISTINCT t.*, s.name_en AS subject_en, s.name_gu AS subject_gu, s.name_hi AS subject_hi,
               c.name_en AS course_en, c.code AS course_code, b.name AS batch_name
        FROM timetable_entries t
        LEFT JOIN subjects s ON s.id = t.subject_id
        JOIN courses c ON c.id = t.course_id
        LEFT JOIN batches b ON b.id = t.batch_id
        WHERE t.is_published = TRUE
          AND t.is_active = TRUE
          AND (
            t.teacher_user_id = ${teacherUserId}
            OR EXISTS (
              SELECT 1 FROM teacher_assignments ta
              WHERE ta.teacher_user_id = ${teacherUserId}
                AND ta.is_active = TRUE
                AND ta.course_id = t.course_id
                AND (ta.subject_id IS NULL OR ta.subject_id = t.subject_id)
                AND (ta.batch_id IS NULL OR t.batch_id IS NULL OR ta.batch_id = t.batch_id)
            )
          )
        ORDER BY t.weekday ASC, t.start_time ASC NULLS LAST, t.sort_order ASC
      `
    : courseIds.length > 0
    ? await sql<Record<string, unknown>[]>`
        SELECT DISTINCT t.*, s.name_en AS subject_en, s.name_gu AS subject_gu, s.name_hi AS subject_hi,
               c.name_en AS course_en, c.code AS course_code, b.name AS batch_name
        FROM timetable_entries t
        LEFT JOIN subjects s ON s.id = t.subject_id
        JOIN courses c ON c.id = t.course_id
        LEFT JOIN batches b ON b.id = t.batch_id
        WHERE t.is_published = TRUE
          AND EXISTS (
            SELECT 1 FROM teacher_assignments ta
            WHERE ta.teacher_user_id = ${teacherUserId}
              AND ta.is_active = TRUE
              AND ta.course_id = t.course_id
              AND (ta.subject_id IS NULL OR ta.subject_id = t.subject_id)
              AND (ta.batch_id IS NULL OR t.batch_id IS NULL OR ta.batch_id = t.batch_id)
          )
        ORDER BY t.weekday ASC, t.start_time ASC
      `
    : [];

  const allWindows = enhanced ? await getTimetableSessionWindows() : [];
  const windows = allWindows.filter((w) => courseIds.includes(w.course_id));

  return { entries: rows.map(normalizeLegacyRow), windows, enhancedSchema: enhanced };
}

export interface ParentChildTimetable {
  studentUserId: string;
  fullName: string;
  studentCode: string;
  relationship: string;
  courseId: string | null;
  courseName: string | null;
  batchName: string | null;
  academicYear: string | null;
  entries: TimetableEntry[];
  windows: TimetableSessionWindow[];
}

export async function getParentChildTimetables(parentUserId: string): Promise<{
  children: ParentChildTimetable[];
  enhancedSchema: boolean;
}> {
  const enhanced = await hasEnhancedTimetableSchema();
  const sql = getSql();

  const links = await sql<
    {
      student_user_id: string;
      relationship: string;
      full_name: string;
      student_code: string | null;
      course_id: string | null;
      batch_id: string | null;
      academic_year: string | null;
      course_name: string | null;
      batch_name: string | null;
    }[]
  >`
    SELECT
      l.student_user_id, l.relationship,
      u.full_name,
      sp.student_code, sp.course_id, sp.batch_id, sp.academic_year,
      c.name_en AS course_name, b.name AS batch_name
    FROM parent_student_links l
    JOIN users u ON u.id = l.student_user_id
    LEFT JOIN student_profiles sp ON sp.user_id = l.student_user_id
    LEFT JOIN courses c ON c.id = sp.course_id
    LEFT JOIN batches b ON b.id = sp.batch_id
    WHERE l.parent_user_id = ${parentUserId}
      AND l.is_verified = TRUE
    ORDER BY u.full_name ASC
  `;

  const children: ParentChildTimetable[] = [];
  for (const link of links) {
    const data = link.course_id
      ? await getStudentTimetableData({
          id: link.student_user_id,
          username: "",
          fullName: link.full_name,
          role: "STUDENT",
          status: "ACTIVE",
          preferredLocale: "en",
          studentCode: link.student_code,
          categoryId: null,
          courseId: link.course_id,
          batchId: link.batch_id,
          categoryName: null,
          courseName: link.course_name,
          batchName: link.batch_name,
          academicYear: link.academic_year,
          phone: null,
          email: null,
          address: null,
          guardianName: null,
          guardianPhone: null,
          joinedAt: null,
          lastLoginAt: null,
        })
      : { entries: [], windows: [], enhancedSchema: enhanced };

    children.push({
      studentUserId: link.student_user_id,
      fullName: link.full_name,
      studentCode: link.student_code ?? "—",
      relationship: link.relationship,
      courseId: link.course_id,
      courseName: link.course_name,
      batchName: link.batch_name,
      academicYear: link.academic_year,
      entries: data.entries,
      windows: data.windows,
    });
  }

  return { children, enhancedSchema: enhanced };
}
