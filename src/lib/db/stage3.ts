import { getSql, toIsoStringSafe } from "@/lib/db";
import type { SessionUser } from "@/lib/types";

export interface LinkedChildSummary {
  studentUserId: string;
  fullName: string;
  studentCode: string;
  courseId: string | null;
  courseName: string | null;
  batchId: string | null;
  batchName: string | null;
  academicYear: string;
  relationship: "FATHER" | "MOTHER" | "GUARDIAN" | "OTHER";
  isVerified: boolean;
  verifiedAt: string | null;
  linkId: string;
  presentDays: number;
  absentDays: number;
  attendancePercent: number | null;
  pendingAssignments: number;
  pendingLeaves: number;
}

export async function isParentLinkedToStudent(
  parentUserId: string,
  studentUserId: string,
  verifiedOnly = true
): Promise<boolean> {
  const sql = getSql();
  const rows = await sql<{ id: string }[]>`
    SELECT id FROM parent_student_links
    WHERE parent_user_id = ${parentUserId}
      AND student_user_id = ${studentUserId}
      AND (${verifiedOnly} = FALSE OR is_verified = TRUE)
    LIMIT 1
  `;
  return rows.length > 0;
}

export async function getLinkedChildren(
  parentUserId: string,
  verifiedOnly = true
): Promise<LinkedChildSummary[]> {
  const sql = getSql();
  const rows = await sql<
    {
      link_id: string;
      student_user_id: string;
      full_name: string;
      student_code: string;
      course_id: string | null;
      course_name: string | null;
      batch_id: string | null;
      batch_name: string | null;
      academic_year: string;
      relationship: "FATHER" | "MOTHER" | "GUARDIAN" | "OTHER";
      is_verified: boolean;
      verified_at: Date | string | null;
      present_count: string;
      absent_count: string;
      pending_assignments: string;
      pending_leaves: string;
    }[]
  >`
    SELECT
      l.id AS link_id,
      u.id AS student_user_id,
      u.full_name,
      sp.student_code,
      sp.course_id,
      c.name_en AS course_name,
      sp.batch_id,
      b.name AS batch_name,
      sp.academic_year,
      l.relationship,
      l.is_verified,
      l.verified_at,
      COALESCE((SELECT COUNT(*)::text FROM attendance_records ar WHERE ar.student_user_id = u.id AND ar.status = 'PRESENT'), '0') AS present_count,
      COALESCE((SELECT COUNT(*)::text FROM attendance_records ar WHERE ar.student_user_id = u.id AND ar.status = 'ABSENT'), '0') AS absent_count,
      COALESCE((
        SELECT COUNT(*)::text
        FROM assignments a
        WHERE a.status = 'PUBLISHED'
          AND a.course_id = sp.course_id
          AND (a.batch_id IS NULL OR a.batch_id = sp.batch_id)
          AND NOT EXISTS (
            SELECT 1 FROM assignment_submissions sub
            WHERE sub.assignment_id = a.id AND sub.student_user_id = u.id
          )
      ), '0') AS pending_assignments,
      COALESCE((
        SELECT COUNT(*)::text FROM leave_requests lr
        WHERE lr.student_user_id = u.id AND lr.status = 'PENDING'
      ), '0') AS pending_leaves
    FROM parent_student_links l
    JOIN users u ON u.id = l.student_user_id
    JOIN student_profiles sp ON sp.user_id = u.id
    LEFT JOIN courses c ON c.id = sp.course_id
    LEFT JOIN batches b ON b.id = sp.batch_id
    WHERE l.parent_user_id = ${parentUserId}
      AND (${verifiedOnly} = FALSE OR l.is_verified = TRUE)
    ORDER BY u.full_name ASC
  `;

  return rows.map((r) => {
    const present = Number.parseInt(r.present_count, 10) || 0;
    const absent = Number.parseInt(r.absent_count, 10) || 0;
    const total = present + absent;
    return {
      linkId: r.link_id,
      studentUserId: r.student_user_id,
      fullName: r.full_name,
      studentCode: r.student_code,
      courseId: r.course_id,
      courseName: r.course_name,
      batchId: r.batch_id,
      batchName: r.batch_name,
      academicYear: r.academic_year,
      relationship: r.relationship,
      isVerified: r.is_verified,
      verifiedAt: r.verified_at ? toIsoStringSafe(r.verified_at) : null,
      presentDays: present,
      absentDays: absent,
      attendancePercent: total > 0 ? Math.round((present / total) * 100) : null,
      pendingAssignments: Number.parseInt(r.pending_assignments, 10) || 0,
      pendingLeaves: Number.parseInt(r.pending_leaves, 10) || 0,
    };
  });
}

export async function listParents(params: { q?: string; status?: string }) {
  const q = (params.q ?? "").trim().toLowerCase();
  const status = (params.status ?? "").trim();
  const sql = getSql();

  const rows = await sql<
    {
      id: string;
      username: string;
      full_name: string;
      status: "ACTIVE" | "INACTIVE" | "ARCHIVED";
      phone: string | null;
      email: string | null;
      relation_label: string | null;
      occupation: string | null;
      created_at: Date | string;
      linked_count: string;
    }[]
  >`
    SELECT
      u.id, u.username, u.full_name, u.status, u.phone, u.email, u.created_at,
      pp.relation_label, pp.occupation,
      (SELECT COUNT(*)::text FROM parent_student_links l WHERE l.parent_user_id = u.id) AS linked_count
    FROM users u
    JOIN parent_profiles pp ON pp.user_id = u.id
    WHERE u.role = 'PARENT'
      AND (
        ${q} = ''
        OR LOWER(u.full_name) LIKE ${`%${q}%`}
        OR LOWER(u.username) LIKE ${`%${q}%`}
        OR LOWER(COALESCE(u.phone, '')) LIKE ${`%${q}%`}
      )
      AND (${status} = '' OR u.status = ${status})
    ORDER BY u.created_at DESC
  `;

  return rows.map((r) => ({
    id: r.id,
    username: r.username,
    fullName: r.full_name,
    status: r.status,
    phone: r.phone,
    email: r.email,
    relationLabel: r.relation_label,
    occupation: r.occupation,
    createdAt: toIsoStringSafe(r.created_at),
    linkedCount: Number.parseInt(r.linked_count, 10) || 0,
  }));
}

export async function getParentDetail(parentUserId: string) {
  const sql = getSql();
  const rows = await sql<
    {
      id: string;
      username: string;
      full_name: string;
      status: "ACTIVE" | "INACTIVE" | "ARCHIVED";
      phone: string | null;
      email: string | null;
      relation_label: string | null;
      occupation: string | null;
      address: string | null;
      notes: string | null;
      created_at: Date | string;
    }[]
  >`
    SELECT u.id, u.username, u.full_name, u.status, u.phone, u.email, u.created_at,
           pp.relation_label, pp.occupation, pp.address, pp.notes
    FROM users u
    JOIN parent_profiles pp ON pp.user_id = u.id
    WHERE u.id = ${parentUserId} AND u.role = 'PARENT'
    LIMIT 1
  `;
  const r = rows[0];
  if (!r) return null;

  const links = await getLinkedChildren(parentUserId, false);
  return {
    id: r.id,
    username: r.username,
    fullName: r.full_name,
    status: r.status,
    phone: r.phone,
    email: r.email,
    relationLabel: r.relation_label,
    occupation: r.occupation,
    address: r.address,
    notes: r.notes,
    createdAt: toIsoStringSafe(r.created_at),
    links,
  };
}

export async function listAssignmentsForUser(user: SessionUser) {
  const sql = getSql();

  if (user.role === "OWNER" || user.role === "ADMIN") {
    const rows = await sql`
      SELECT a.*, c.name_en AS course_name, s.name_en AS subject_name, b.name AS batch_name,
             u.full_name AS created_by_name,
             (SELECT COUNT(*)::int FROM assignment_submissions sub WHERE sub.assignment_id = a.id) AS submission_count
      FROM assignments a
      JOIN courses c ON c.id = a.course_id
      LEFT JOIN subjects s ON s.id = a.subject_id
      LEFT JOIN batches b ON b.id = a.batch_id
      LEFT JOIN users u ON u.id = a.created_by
      ORDER BY a.due_date DESC, a.created_at DESC
    `;
    return rows.map((r) => ({ ...r }));
  }

  if (user.role === "TEACHER") {
    const rows = await sql`
      SELECT a.*, c.name_en AS course_name, s.name_en AS subject_name, b.name AS batch_name,
             u.full_name AS created_by_name,
             (SELECT COUNT(*)::int FROM assignment_submissions sub WHERE sub.assignment_id = a.id) AS submission_count
      FROM assignments a
      JOIN courses c ON c.id = a.course_id
      LEFT JOIN subjects s ON s.id = a.subject_id
      LEFT JOIN batches b ON b.id = a.batch_id
      LEFT JOIN users u ON u.id = a.created_by
      WHERE EXISTS (
        SELECT 1 FROM teacher_assignments ta
        WHERE ta.teacher_user_id = ${user.id}
          AND ta.is_active = TRUE
          AND ta.course_id = a.course_id
          AND (ta.batch_id IS NULL OR ta.batch_id = a.batch_id)
      )
      ORDER BY a.due_date DESC, a.created_at DESC
    `;
    return rows.map((r) => ({ ...r }));
  }

  if (user.role === "STUDENT") {
    const rows = await sql`
      SELECT a.*, c.name_en AS course_name, s.name_en AS subject_name, b.name AS batch_name,
             sub.id AS submission_id, sub.status AS submission_status,
             sub.answer_text AS submission_answer, sub.submitted_at AS submission_date,
             sub.feedback AS submission_feedback, sub.score AS submission_score,
             sub.attachment_document_id AS submission_doc_id
      FROM assignments a
      JOIN student_profiles sp ON sp.user_id = ${user.id}
      JOIN courses c ON c.id = a.course_id
      LEFT JOIN subjects s ON s.id = a.subject_id
      LEFT JOIN batches b ON b.id = a.batch_id
      LEFT JOIN assignment_submissions sub
        ON sub.assignment_id = a.id AND sub.student_user_id = ${user.id}
      WHERE a.status = 'PUBLISHED'
        AND a.course_id = sp.course_id
        AND (a.batch_id IS NULL OR a.batch_id = sp.batch_id)
      ORDER BY a.due_date ASC
    `;
    return rows.map((r) => ({ ...r }));
  }

  // PARENT: strictly verified linked children only
  const rows = await sql`
    SELECT a.id, a.title, a.description, a.issue_date, a.due_date, a.status,
           c.name_en AS course_name, s.name_en AS subject_name, b.name AS batch_name,
           stu.id AS student_user_id, stu.full_name AS student_name, sp.student_code,
           sub.status AS submission_status, sub.submitted_at AS submission_date,
           sub.feedback AS submission_feedback, sub.score AS submission_score
    FROM parent_student_links l
    JOIN users stu ON stu.id = l.student_user_id
    JOIN student_profiles sp ON sp.user_id = stu.id
    JOIN assignments a
      ON a.status = 'PUBLISHED'
     AND a.course_id = sp.course_id
     AND (a.batch_id IS NULL OR a.batch_id = sp.batch_id)
    JOIN courses c ON c.id = a.course_id
    LEFT JOIN subjects s ON s.id = a.subject_id
    LEFT JOIN batches b ON b.id = a.batch_id
    LEFT JOIN assignment_submissions sub
      ON sub.assignment_id = a.id AND sub.student_user_id = stu.id
    WHERE l.parent_user_id = ${user.id}
      AND l.is_verified = TRUE
    ORDER BY a.due_date DESC
  `;
  return rows.map((r) => ({ ...r }));
}

export async function listLeaveRequestsForUser(user: SessionUser) {
  const sql = getSql();

  if (user.role === "OWNER" || user.role === "ADMIN") {
    const rows = await sql`
      SELECT lr.*, stu.full_name AS student_name, sp.student_code,
             c.name_en AS course_name, b.name AS batch_name,
             subm.full_name AS submitted_by_name, rev.full_name AS reviewed_by_name
      FROM leave_requests lr
      JOIN users stu ON stu.id = lr.student_user_id
      JOIN student_profiles sp ON sp.user_id = stu.id
      LEFT JOIN courses c ON c.id = sp.course_id
      LEFT JOIN batches b ON b.id = sp.batch_id
      LEFT JOIN users subm ON subm.id = lr.submitted_by
      LEFT JOIN users rev ON rev.id = lr.reviewed_by
      ORDER BY lr.created_at DESC
    `;
    return rows.map((r) => ({ ...r }));
  }

  if (user.role === "TEACHER") {
    const rows = await sql`
      SELECT lr.*, stu.full_name AS student_name, sp.student_code,
             c.name_en AS course_name, b.name AS batch_name,
             subm.full_name AS submitted_by_name, rev.full_name AS reviewed_by_name
      FROM leave_requests lr
      JOIN users stu ON stu.id = lr.student_user_id
      JOIN student_profiles sp ON sp.user_id = stu.id
      LEFT JOIN courses c ON c.id = sp.course_id
      LEFT JOIN batches b ON b.id = sp.batch_id
      LEFT JOIN users subm ON subm.id = lr.submitted_by
      LEFT JOIN users rev ON rev.id = lr.reviewed_by
      WHERE EXISTS (
        SELECT 1 FROM teacher_assignments ta
        WHERE ta.teacher_user_id = ${user.id}
          AND ta.is_active = TRUE
          AND ta.course_id = sp.course_id
          AND (ta.batch_id IS NULL OR ta.batch_id = sp.batch_id)
      )
      ORDER BY lr.created_at DESC
    `;
    return rows.map((r) => ({ ...r }));
  }

  if (user.role === "STUDENT") {
    const rows = await sql`
      SELECT lr.*, stu.full_name AS student_name, sp.student_code,
             rev.full_name AS reviewed_by_name
      FROM leave_requests lr
      JOIN users stu ON stu.id = lr.student_user_id
      JOIN student_profiles sp ON sp.user_id = stu.id
      LEFT JOIN users rev ON rev.id = lr.reviewed_by
      WHERE lr.student_user_id = ${user.id}
      ORDER BY lr.created_at DESC
    `;
    return rows.map((r) => ({ ...r }));
  }

  // PARENT
  const rows = await sql`
    SELECT lr.*, stu.full_name AS student_name, sp.student_code,
           rev.full_name AS reviewed_by_name
    FROM leave_requests lr
    JOIN parent_student_links l
      ON l.student_user_id = lr.student_user_id
     AND l.parent_user_id = ${user.id}
     AND l.is_verified = TRUE
    JOIN users stu ON stu.id = lr.student_user_id
    JOIN student_profiles sp ON sp.user_id = stu.id
    LEFT JOIN users rev ON rev.id = lr.reviewed_by
    ORDER BY lr.created_at DESC
  `;
  return rows.map((r) => ({ ...r }));
}

export async function listDocumentsForUser(user: SessionUser) {
  const sql = getSql();

  if (user.role === "OWNER" || user.role === "ADMIN") {
    const rows = await sql`
      SELECT d.id, d.category, d.title, d.description, d.file_name, d.mime_type, d.file_size,
             d.student_user_id, d.course_id, d.batch_id, d.created_at,
             u.full_name AS uploaded_by_name, stu.full_name AS student_name
      FROM documents d
      LEFT JOIN users u ON u.id = d.uploaded_by
      LEFT JOIN users stu ON stu.id = d.student_user_id
      WHERE d.is_active = TRUE
      ORDER BY d.created_at DESC
    `;
    return rows.map((r) => ({ ...r }));
  }

  if (user.role === "TEACHER") {
    const rows = await sql`
      SELECT d.id, d.category, d.title, d.description, d.file_name, d.mime_type, d.file_size,
             d.student_user_id, d.course_id, d.batch_id, d.created_at,
             u.full_name AS uploaded_by_name, stu.full_name AS student_name
      FROM documents d
      LEFT JOIN users u ON u.id = d.uploaded_by
      LEFT JOIN users stu ON stu.id = d.student_user_id
      LEFT JOIN student_profiles sp ON sp.user_id = d.student_user_id
      WHERE d.is_active = TRUE
        AND (
          d.uploaded_by = ${user.id}
          OR EXISTS (
            SELECT 1 FROM teacher_assignments ta
            WHERE ta.teacher_user_id = ${user.id}
              AND ta.is_active = TRUE
              AND ta.course_id = COALESCE(d.course_id, sp.course_id)
              AND (ta.batch_id IS NULL OR ta.batch_id = COALESCE(d.batch_id, sp.batch_id))
          )
        )
      ORDER BY d.created_at DESC
    `;
    return rows.map((r) => ({ ...r }));
  }

  if (user.role === "STUDENT") {
    const rows = await sql`
      SELECT d.id, d.category, d.title, d.description, d.file_name, d.mime_type, d.file_size,
             d.student_user_id, d.course_id, d.batch_id, d.created_at,
             u.full_name AS uploaded_by_name
      FROM documents d
      JOIN student_profiles sp ON sp.user_id = ${user.id}
      LEFT JOIN users u ON u.id = d.uploaded_by
      WHERE d.is_active = TRUE
        AND (
          d.student_user_id = ${user.id}
          OR d.uploaded_by = ${user.id}
          OR (
            d.category IN ('ACADEMIC_DOC', 'ASSIGNMENT_ATTACHMENT')
            AND d.course_id = sp.course_id
            AND (d.batch_id IS NULL OR d.batch_id = sp.batch_id)
          )
        )
      ORDER BY d.created_at DESC
    `;
    return rows.map((r) => ({ ...r }));
  }

  // PARENT: only explicitly linked children's docs or their own uploads
  const rows = await sql`
    SELECT d.id, d.category, d.title, d.description, d.file_name, d.mime_type, d.file_size,
           d.student_user_id, d.course_id, d.batch_id, d.created_at,
           u.full_name AS uploaded_by_name, stu.full_name AS student_name
    FROM documents d
    LEFT JOIN users u ON u.id = d.uploaded_by
    LEFT JOIN users stu ON stu.id = d.student_user_id
    WHERE d.is_active = TRUE
      AND (
        d.uploaded_by = ${user.id}
        OR EXISTS (
          SELECT 1 FROM parent_student_links l
          WHERE l.parent_user_id = ${user.id}
            AND l.is_verified = TRUE
            AND l.student_user_id = d.student_user_id
        )
      )
    ORDER BY d.created_at DESC
  `;
  return rows.map((r) => ({ ...r }));
}
