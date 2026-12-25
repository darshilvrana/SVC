import { getSql, toIsoStringSafe, toNumber } from "@/lib/db";
import { assignRanks, computeStudentExamResult } from "@/lib/assessments";
import type { SessionUser } from "@/lib/types";

export async function listExaminationsForUser(user: SessionUser) {
  const sql = getSql();

  if (user.role === "OWNER" || user.role === "ADMIN") {
    const rows = await sql`
      SELECT e.*, c.name_en AS course_name, b.name AS batch_name,
             (SELECT COUNT(*)::int FROM exam_subjects es WHERE es.examination_id = e.id) AS subject_count
      FROM examinations e
      JOIN courses c ON c.id = e.course_id
      LEFT JOIN batches b ON b.id = e.batch_id
      ORDER BY e.exam_date DESC NULLS LAST, e.created_at DESC
    `;
    return rows.map((r) => ({ ...r, total_marks: toNumber(r.total_marks), passing_marks: toNumber(r.passing_marks) }));
  }

  if (user.role === "TEACHER") {
    const rows = await sql`
      SELECT e.*, c.name_en AS course_name, b.name AS batch_name,
             (SELECT COUNT(*)::int FROM exam_subjects es WHERE es.examination_id = e.id) AS subject_count
      FROM examinations e
      JOIN courses c ON c.id = e.course_id
      LEFT JOIN batches b ON b.id = e.batch_id
      WHERE EXISTS (
        SELECT 1 FROM teacher_assignments ta
        WHERE ta.teacher_user_id = ${user.id}
          AND ta.is_active = TRUE
          AND ta.course_id = e.course_id
          AND (ta.batch_id IS NULL OR ta.batch_id = e.batch_id)
      )
      ORDER BY e.exam_date DESC NULLS LAST, e.created_at DESC
    `;
    return rows.map((r) => ({ ...r, total_marks: toNumber(r.total_marks), passing_marks: toNumber(r.passing_marks) }));
  }

  if (user.role === "STUDENT") {
    const rows = await sql`
      SELECT e.*, c.name_en AS course_name, b.name AS batch_name,
             (SELECT COUNT(*)::int FROM exam_subjects es WHERE es.examination_id = e.id) AS subject_count
      FROM examinations e
      JOIN student_profiles sp ON sp.user_id = ${user.id}
      JOIN courses c ON c.id = e.course_id
      LEFT JOIN batches b ON b.id = e.batch_id
      WHERE e.status IN ('SCHEDULED', 'PUBLISHED')
        AND e.course_id = sp.course_id
        AND (e.batch_id IS NULL OR e.batch_id = sp.batch_id)
      ORDER BY e.exam_date DESC NULLS LAST, e.created_at DESC
    `;
    return rows.map((r) => ({ ...r, total_marks: toNumber(r.total_marks), passing_marks: toNumber(r.passing_marks) }));
  }

  // PARENT: verified linked children only
  const rows = await sql`
    SELECT DISTINCT e.*, c.name_en AS course_name, b.name AS batch_name,
           (SELECT COUNT(*)::int FROM exam_subjects es WHERE es.examination_id = e.id) AS subject_count
    FROM parent_student_links l
    JOIN student_profiles sp ON sp.user_id = l.student_user_id
    JOIN examinations e
      ON e.status IN ('SCHEDULED', 'PUBLISHED')
     AND e.course_id = sp.course_id
     AND (e.batch_id IS NULL OR e.batch_id = sp.batch_id)
    JOIN courses c ON c.id = e.course_id
    LEFT JOIN batches b ON b.id = e.batch_id
    WHERE l.parent_user_id = ${user.id} AND l.is_verified = TRUE
    ORDER BY e.exam_date DESC NULLS LAST
  `;
  return rows.map((r) => ({ ...r, total_marks: toNumber(r.total_marks), passing_marks: toNumber(r.passing_marks) }));
}

export async function getExamResultsSummary(examId: string, publishedOnly: boolean) {
  const sql = getSql();
  const subjects = await sql<
    { id: string; subject_id: string; subject_name: string; max_marks: string; passing_marks: string }[]
  >`
    SELECT es.id, es.subject_id, s.name_en AS subject_name, es.max_marks::text, es.passing_marks::text
    FROM exam_subjects es
    JOIN subjects s ON s.id = es.subject_id
    WHERE es.examination_id = ${examId}
    ORDER BY s.name_en ASC
  `;

  const marks = await sql<
    {
      exam_subject_id: string;
      student_user_id: string;
      student_name: string;
      student_code: string;
      marks_obtained: string | null;
      is_absent: boolean;
      is_exempt: boolean;
      status: string;
      remarks: string | null;
    }[]
  >`
    SELECT em.exam_subject_id, em.student_user_id, u.full_name AS student_name, sp.student_code,
           em.marks_obtained::text, em.is_absent, em.is_exempt, em.status, em.remarks
    FROM exam_marks em
    JOIN exam_subjects es ON es.id = em.exam_subject_id
    JOIN users u ON u.id = em.student_user_id
    JOIN student_profiles sp ON sp.user_id = u.id
    WHERE es.examination_id = ${examId}
      AND (${publishedOnly} = FALSE OR em.status = 'PUBLISHED')
    ORDER BY u.full_name ASC
  `;

  const byStudent = new Map<
    string,
    { studentUserId: string; studentName: string; studentCode: string; bySub: Map<string, (typeof marks)[0]> }
  >();
  for (const m of marks) {
    if (!byStudent.has(m.student_user_id)) {
      byStudent.set(m.student_user_id, {
        studentUserId: m.student_user_id,
        studentName: m.student_name,
        studentCode: m.student_code,
        bySub: new Map(),
      });
    }
    byStudent.get(m.student_user_id)!.bySub.set(m.exam_subject_id, m);
  }

  const computed = Array.from(byStudent.values()).map((st) => {
    const subjectResults = subjects.map((sub) => {
      const m = st.bySub.get(sub.id);
      return {
        examSubjectId: sub.id,
        subjectName: sub.subject_name,
        maxMarks: toNumber(sub.max_marks),
        passingMarks: toNumber(sub.passing_marks),
        marksObtained: m?.marks_obtained !== null && m?.marks_obtained !== undefined ? toNumber(m.marks_obtained) : null,
        isAbsent: Boolean(m?.is_absent),
        isExempt: Boolean(m?.is_exempt),
        status: m?.status ?? "MISSING",
        remarks: m?.remarks ?? null,
      };
    });
    const summary = computeStudentExamResult(subjectResults);
    return {
      studentUserId: st.studentUserId,
      studentName: st.studentName,
      studentCode: st.studentCode,
      subjects: subjectResults,
      ...summary,
    };
  });

  return assignRanks(computed);
}

export async function listQuestionsForUser(user: SessionUser, filters?: { courseId?: string; subjectId?: string; q?: string }) {
  const sql = getSql();
  const courseId = (filters?.courseId ?? "").trim();
  const subjectId = (filters?.subjectId ?? "").trim();
  const q = (filters?.q ?? "").trim().toLowerCase();

  if (user.role === "OWNER" || user.role === "ADMIN") {
    const rows = await sql`
      SELECT qu.*, c.name_en AS course_name, s.name_en AS subject_name, ch.title AS chapter_title
      FROM questions qu
      JOIN courses c ON c.id = qu.course_id
      JOIN subjects s ON s.id = qu.subject_id
      LEFT JOIN chapters ch ON ch.id = qu.chapter_id
      WHERE (${courseId} = '' OR qu.course_id = ${courseId})
        AND (${subjectId} = '' OR qu.subject_id = ${subjectId})
        AND (${q} = '' OR LOWER(qu.prompt) LIKE ${`%${q}%`} OR LOWER(COALESCE(qu.tags, '')) LIKE ${`%${q}%`})
      ORDER BY qu.created_at DESC
      LIMIT 200
    `;
    return rows.map((r) => ({ ...r, marks: toNumber(r.marks), negative_marks: toNumber(r.negative_marks) }));
  }

  // TEACHER: only assigned courses/subjects
  const rows = await sql`
    SELECT qu.*, c.name_en AS course_name, s.name_en AS subject_name, ch.title AS chapter_title
    FROM questions qu
    JOIN courses c ON c.id = qu.course_id
    JOIN subjects s ON s.id = qu.subject_id
    LEFT JOIN chapters ch ON ch.id = qu.chapter_id
    WHERE EXISTS (
      SELECT 1 FROM teacher_assignments ta
      WHERE ta.teacher_user_id = ${user.id}
        AND ta.is_active = TRUE
        AND ta.course_id = qu.course_id
        AND (ta.subject_id IS NULL OR ta.subject_id = qu.subject_id)
    )
      AND (${courseId} = '' OR qu.course_id = ${courseId})
      AND (${subjectId} = '' OR qu.subject_id = ${subjectId})
      AND (${q} = '' OR LOWER(qu.prompt) LIKE ${`%${q}%`} OR LOWER(COALESCE(qu.tags, '')) LIKE ${`%${q}%`})
    ORDER BY qu.created_at DESC
    LIMIT 200
  `;
  return rows.map((r) => ({ ...r, marks: toNumber(r.marks), negative_marks: toNumber(r.negative_marks) }));
}

export async function listOnlineTestsForUser(user: SessionUser) {
  const sql = getSql();

  if (user.role === "OWNER" || user.role === "ADMIN") {
    const rows = await sql`
      SELECT ot.*, c.name_en AS course_name, s.name_en AS subject_name, b.name AS batch_name,
             (SELECT COUNT(*)::int FROM online_test_questions otq WHERE otq.test_id = ot.id) AS question_count,
             (SELECT COUNT(*)::int FROM test_attempts ta WHERE ta.test_id = ot.id) AS attempt_count
      FROM online_tests ot
      JOIN courses c ON c.id = ot.course_id
      LEFT JOIN subjects s ON s.id = ot.subject_id
      LEFT JOIN batches b ON b.id = ot.batch_id
      ORDER BY ot.created_at DESC
    `;
    return rows.map((r) => ({ ...r }));
  }

  if (user.role === "TEACHER") {
    const rows = await sql`
      SELECT ot.*, c.name_en AS course_name, s.name_en AS subject_name, b.name AS batch_name,
             (SELECT COUNT(*)::int FROM online_test_questions otq WHERE otq.test_id = ot.id) AS question_count,
             (SELECT COUNT(*)::int FROM test_attempts ta WHERE ta.test_id = ot.id) AS attempt_count
      FROM online_tests ot
      JOIN courses c ON c.id = ot.course_id
      LEFT JOIN subjects s ON s.id = ot.subject_id
      LEFT JOIN batches b ON b.id = ot.batch_id
      WHERE EXISTS (
        SELECT 1 FROM teacher_assignments ta
        WHERE ta.teacher_user_id = ${user.id}
          AND ta.is_active = TRUE
          AND ta.course_id = ot.course_id
          AND (ta.batch_id IS NULL OR ta.batch_id = ot.batch_id)
      )
      ORDER BY ot.created_at DESC
    `;
    return rows.map((r) => ({ ...r }));
  }

  if (user.role === "STUDENT") {
    const rows = await sql`
      SELECT ot.id, ot.title, ot.description, ot.duration_minutes, ot.starts_at, ot.ends_at,
             ot.max_attempts, ot.negative_marking, ot.results_released, ot.status,
             c.name_en AS course_name, s.name_en AS subject_name,
             (SELECT COUNT(*)::int FROM online_test_questions otq WHERE otq.test_id = ot.id) AS question_count,
             (SELECT COUNT(*)::int FROM test_attempts ta WHERE ta.test_id = ot.id AND ta.student_user_id = ${user.id}) AS my_attempts
      FROM online_tests ot
      JOIN student_profiles sp ON sp.user_id = ${user.id}
      JOIN courses c ON c.id = ot.course_id
      LEFT JOIN subjects s ON s.id = ot.subject_id
      WHERE ot.status IN ('PUBLISHED', 'SCHEDULED', 'CLOSED')
        AND ot.course_id = sp.course_id
        AND (ot.batch_id IS NULL OR ot.batch_id = sp.batch_id)
      ORDER BY ot.created_at DESC
    `;
    return rows.map((r) => ({ ...r }));
  }

  return [];
}

export async function getPerformanceAnalytics(user: SessionUser) {
  const sql = getSql();

  const totalExamsRows = await sql<{ cnt: string }[]>`SELECT COUNT(*)::text AS cnt FROM examinations`;
  const totalTestsRows = await sql<{ cnt: string }[]>`SELECT COUNT(*)::text AS cnt FROM online_tests`;
  const totalQuestionsRows = await sql<{ cnt: string }[]>`SELECT COUNT(*)::text AS cnt FROM questions WHERE status = 'ACTIVE'`;
  const chapterStats = await sql<{ status: string; cnt: string }[]>`
    SELECT status, COUNT(*)::text AS cnt FROM chapter_progress GROUP BY status
  `;

  const chapterCounts = { NOT_STARTED: 0, IN_PROGRESS: 0, COMPLETED: 0 };
  for (const row of chapterStats) {
    if (row.status in chapterCounts) {
      chapterCounts[row.status as keyof typeof chapterCounts] = Number.parseInt(row.cnt, 10) || 0;
    }
  }

  // Real mark aggregates only (zero invented numbers)
  const markAgg = await sql<{ avg_marks: string | null; total_entries: string }[]>`
    SELECT AVG(marks_obtained)::text AS avg_marks, COUNT(*)::text AS total_entries
    FROM exam_marks
    WHERE status = 'PUBLISHED' AND is_absent = FALSE AND is_exempt = FALSE AND marks_obtained IS NOT NULL
  `;

  const myAttempts =
    user.role === "STUDENT"
      ? await sql<
          {
            id: string;
            title: string;
            status: string;
            total_score: string;
            max_score: string;
            submitted_at: Date | string | null;
          }[]
        >`
          SELECT ta.id, ot.title, ta.status, ta.total_score::text, ta.max_score::text, ta.submitted_at
          FROM test_attempts ta
          JOIN online_tests ot ON ot.id = ta.test_id
          WHERE ta.student_user_id = ${user.id} AND ot.results_released = TRUE
          ORDER BY ta.submitted_at DESC NULLS LAST
          LIMIT 20
        `
      : [];

  return {
    totalExams: Number.parseInt(totalExamsRows[0]?.cnt ?? "0", 10) || 0,
    totalTests: Number.parseInt(totalTestsRows[0]?.cnt ?? "0", 10) || 0,
    totalActiveQuestions: Number.parseInt(totalQuestionsRows[0]?.cnt ?? "0", 10) || 0,
    chapterCounts,
    publishedMarkEntries: Number.parseInt(markAgg[0]?.total_entries ?? "0", 10) || 0,
    averagePublishedMark: markAgg[0]?.avg_marks ? Math.round(toNumber(markAgg[0].avg_marks) * 100) / 100 : null,
    myAttempts: myAttempts.map((a) => ({
      id: a.id,
      title: a.title,
      status: a.status,
      submitted_at: a.submitted_at ? toIsoStringSafe(a.submitted_at) : null,
      total_score: toNumber(a.total_score),
      max_score: toNumber(a.max_score),
    })),
  };
}

export async function listChaptersForUser(user: SessionUser) {
  const sql = getSql();
  const rows = await sql`
    SELECT ch.*, c.name_en AS course_name, s.name_en AS subject_name,
           cp.status AS progress_status, cp.completed_at, cp.batch_id AS progress_batch_id
    FROM chapters ch
    JOIN courses c ON c.id = ch.course_id
    JOIN subjects s ON s.id = ch.subject_id
    LEFT JOIN chapter_progress cp ON cp.chapter_id = ch.id AND cp.batch_id IS NULL
    WHERE ch.is_active = TRUE
      AND (
        ${user.role === "OWNER" || user.role === "ADMIN"} = TRUE
        OR (
          ${user.role === "TEACHER"} = TRUE
          AND EXISTS (
            SELECT 1 FROM teacher_assignments ta
            WHERE ta.teacher_user_id = ${user.id}
              AND ta.is_active = TRUE
              AND ta.course_id = ch.course_id
              AND (ta.subject_id IS NULL OR ta.subject_id = ch.subject_id)
          )
        )
        OR (
          ${user.role === "STUDENT"} = TRUE
          AND EXISTS (
            SELECT 1 FROM student_profiles sp
            WHERE sp.user_id = ${user.id} AND sp.course_id = ch.course_id
          )
        )
        OR (
          ${user.role === "PARENT"} = TRUE
          AND EXISTS (
            SELECT 1 FROM parent_student_links l
            JOIN student_profiles sp ON sp.user_id = l.student_user_id
            WHERE l.parent_user_id = ${user.id} AND l.is_verified = TRUE AND sp.course_id = ch.course_id
          )
        )
      )
    ORDER BY c.sort_order ASC, s.name_en ASC, ch.sort_order ASC, ch.title ASC
  `;
  return rows.map((r) => ({ ...r }));
}
