import { getSql, isDatabaseConfigured, toNumber } from "@/lib/db";
import type { EducationCategoryItem, FeePaymentItem, FeeSummary, SessionUser } from "@/lib/types";

export function computeFeeSummary(totalFees: number, confirmedPaid: number): FeeSummary {
  const safeTotal = Math.max(0, Math.round(totalFees * 100) / 100);
  const safePaid = Math.max(0, Math.round(confirmedPaid * 100) / 100);

  if (safeTotal === 0 && safePaid === 0) {
    return {
      totalFees: 0,
      paidFees: 0,
      remainingFees: 0,
      overpaidAmount: 0,
      status: "NOT_SET",
      progressPercent: 0,
    };
  }

  const remainingFees = Math.max(0, Math.round((safeTotal - safePaid) * 100) / 100);
  const overpaidAmount = Math.max(0, Math.round((safePaid - safeTotal) * 100) / 100);
  const progressPercent =
    safeTotal > 0 ? Math.min(100, Math.round((safePaid / safeTotal) * 100)) : 100;

  let status: FeeSummary["status"] = "UNPAID";
  if (overpaidAmount > 0) status = "OVERPAID";
  else if (safeTotal > 0 && safePaid >= safeTotal) status = "PAID";
  else if (safePaid > 0) status = "PARTIAL";

  return {
    totalFees: safeTotal,
    paidFees: safePaid,
    remainingFees,
    overpaidAmount,
    status,
    progressPercent,
  };
}

export async function getEducationCatalog(
  includeInactive = false
): Promise<EducationCategoryItem[]> {
  if (!isDatabaseConfigured()) return [];
  try {
    const sql = getSql();
    const categories = includeInactive
      ? await sql<
          {
            id: string;
            slug: string;
            name_en: string;
            name_gu: string;
            name_hi: string;
            description_en: string;
            description_gu: string;
            description_hi: string;
            icon: "school" | "commerce" | "diploma" | "layers";
            is_active: boolean;
          }[]
        >`
          SELECT id, slug, name_en, name_gu, name_hi, description_en, description_gu, description_hi, icon, is_active
          FROM education_categories
          ORDER BY sort_order ASC, name_en ASC
        `
      : await sql<
          {
            id: string;
            slug: string;
            name_en: string;
            name_gu: string;
            name_hi: string;
            description_en: string;
            description_gu: string;
            description_hi: string;
            icon: "school" | "commerce" | "diploma" | "layers";
            is_active: boolean;
          }[]
        >`
          SELECT id, slug, name_en, name_gu, name_hi, description_en, description_gu, description_hi, icon, is_active
          FROM education_categories
          WHERE is_active = TRUE
          ORDER BY sort_order ASC, name_en ASC
        `;

    const courses = includeInactive
      ? await sql<
          {
            id: string;
            category_id: string;
            code: string;
            name_en: string;
            name_gu: string;
            name_hi: string;
            description_en: string;
            description_gu: string;
            description_hi: string;
            level_label: string;
            is_active: boolean;
            subjects_count: string;
          }[]
        >`
          SELECT c.id, c.category_id, c.code, c.name_en, c.name_gu, c.name_hi,
                 c.description_en, c.description_gu, c.description_hi, c.level_label, c.is_active,
                 (SELECT COUNT(*)::text FROM subjects s WHERE s.course_id = c.id AND s.is_active = TRUE) AS subjects_count
          FROM courses c
          ORDER BY c.sort_order ASC, c.name_en ASC
        `
      : await sql<
          {
            id: string;
            category_id: string;
            code: string;
            name_en: string;
            name_gu: string;
            name_hi: string;
            description_en: string;
            description_gu: string;
            description_hi: string;
            level_label: string;
            is_active: boolean;
            subjects_count: string;
          }[]
        >`
          SELECT c.id, c.category_id, c.code, c.name_en, c.name_gu, c.name_hi,
                 c.description_en, c.description_gu, c.description_hi, c.level_label, c.is_active,
                 (SELECT COUNT(*)::text FROM subjects s WHERE s.course_id = c.id AND s.is_active = TRUE) AS subjects_count
          FROM courses c
          WHERE c.is_active = TRUE
          ORDER BY c.sort_order ASC, c.name_en ASC
        `;

    return categories.map((cat) => ({
      id: cat.id,
      slug: cat.slug,
      name: { en: cat.name_en, gu: cat.name_gu, hi: cat.name_hi },
      description: {
        en: cat.description_en,
        gu: cat.description_gu,
        hi: cat.description_hi,
      },
      icon: cat.icon,
      isSystem: true,
      isActive: Boolean(cat.is_active),
      courses: courses
        .filter((c) => c.category_id === cat.id)
        .map((c) => ({
          id: c.id,
          code: c.code,
          name: { en: c.name_en, gu: c.name_gu, hi: c.name_hi },
          description: {
            en: c.description_en,
            gu: c.description_gu,
            hi: c.description_hi,
          },
          subjectsCount: Number.parseInt(c.subjects_count ?? "0", 10) || 0,
          levelLabel: c.level_label,
          isActive: Boolean(c.is_active),
        })),
    }));
  } catch {
    return [];
  }
}

export async function getStudentFeeDetails(userId: string): Promise<{
  summary: FeeSummary;
  academicYear: string;
  accountId: string | null;
  payments: FeePaymentItem[];
}> {
  const sql = getSql();
  const accounts = await sql<{ id: string; total_fees: string; academic_year: string }[]>`
    SELECT id, total_fees::text, academic_year
    FROM fee_accounts
    WHERE student_user_id = ${userId}
    ORDER BY academic_year DESC
    LIMIT 1
  `;

  const account = accounts[0];
  if (!account) {
    return {
      summary: computeFeeSummary(0, 0),
      academicYear: "2026-27",
      accountId: null,
      payments: [],
    };
  }

  const paidRows = await sql<{ paid: string }[]>`
    SELECT COALESCE(SUM(amount), 0)::text AS paid
    FROM fee_payments
    WHERE fee_account_id = ${account.id} AND status = 'CONFIRMED'
  `;

  const paymentRows = await sql<
    {
      id: string;
      fee_account_id: string;
      amount: string;
      description: string;
      payment_method: FeePaymentItem["paymentMethod"];
      reference_no: string | null;
      status: FeePaymentItem["status"];
      paid_at: Date | string;
      edit_reason: string | null;
      updated_at: Date | string;
      recorded_by_name: string | null;
    }[]
  >`
    SELECT fp.id, fp.fee_account_id, fp.amount::text, fp.description, fp.payment_method,
           fp.reference_no, fp.status, fp.paid_at, fp.edit_reason, fp.updated_at,
           u.full_name AS recorded_by_name
    FROM fee_payments fp
    LEFT JOIN users u ON u.id = fp.recorded_by
    WHERE fp.fee_account_id = ${account.id}
    ORDER BY fp.paid_at DESC, fp.created_at DESC
  `;

  return {
    summary: computeFeeSummary(toNumber(account.total_fees), toNumber(paidRows[0]?.paid)),
    academicYear: account.academic_year,
    accountId: account.id,
    payments: paymentRows.map((p) => ({
      id: p.id,
      feeAccountId: p.fee_account_id,
      amount: toNumber(p.amount),
      description: p.description,
      paymentMethod: p.payment_method,
      referenceNo: p.reference_no,
      status: p.status,
      paidAt: new Date(p.paid_at).toISOString(),
      recordedByName: p.recorded_by_name,
      editReason: p.edit_reason,
      updatedAt: new Date(p.updated_at).toISOString(),
    })),
  };
}

export async function getStudentFeeSummary(userId: string): Promise<FeeSummary> {
  return (await getStudentFeeDetails(userId)).summary;
}

export async function getStudentAttendanceSummary(userId: string) {
  const sql = getSql();
  const rows = await sql<
    { present_days: string; absent_days: string; total_days: string }[]
  >`
    SELECT
      COALESCE(SUM(CASE WHEN status = 'PRESENT' THEN 1 ELSE 0 END), 0)::text AS present_days,
      COALESCE(SUM(CASE WHEN status = 'ABSENT' THEN 1 ELSE 0 END), 0)::text AS absent_days,
      COUNT(*)::text AS total_days
    FROM attendance_records
    WHERE student_user_id = ${userId}
  `;

  const r = rows[0];
  const present = Number.parseInt(r?.present_days ?? "0", 10) || 0;
  const absent = Number.parseInt(r?.absent_days ?? "0", 10) || 0;
  const total = Number.parseInt(r?.total_days ?? "0", 10) || 0;
  const percentage = total > 0 ? Math.round((present / total) * 100) : 0;

  return { present, absent, total, percentage };
}

export async function getStudentTimetableEntries(user: SessionUser) {
  if (!user.courseId) return [];
  const sql = getSql();
  const rows = await sql<
    {
      id: string;
      weekday: number;
      start_time: string;
      end_time: string;
      teacher_name: string | null;
      room: string | null;
      subject_en: string;
      subject_gu: string;
      subject_hi: string;
      course_en: string;
      batch_name: string | null;
    }[]
  >`
    SELECT t.id, t.weekday, t.start_time, t.end_time, t.teacher_name, t.room,
           s.name_en AS subject_en, s.name_gu AS subject_gu, s.name_hi AS subject_hi,
           c.name_en AS course_en, b.name AS batch_name
    FROM timetable_entries t
    JOIN subjects s ON s.id = t.subject_id
    JOIN courses c ON c.id = t.course_id
    LEFT JOIN batches b ON b.id = t.batch_id
    WHERE t.is_published = TRUE
      AND t.course_id = ${user.courseId}
      AND (t.batch_id IS NULL OR t.batch_id = ${user.batchId ?? ""})
    ORDER BY t.weekday ASC, t.start_time ASC
  `;
  return rows.map((r) => ({ ...r }));
}

export async function getStudentTargetedSchedules(user: SessionUser) {
  const sql = getSql();
  const rows = await sql<
    {
      id: string;
      title_en: string;
      title_gu: string;
      title_hi: string;
      event_type: string;
      event_date: Date | string;
      start_time: string | null;
      end_time: string | null;
      description_en: string;
      target_scope: string;
    }[]
  >`
    SELECT id, title_en, title_gu, title_hi, event_type, event_date, start_time, end_time,
           description_en, target_scope
    FROM schedules
    WHERE is_published = TRUE
      AND (
        target_scope = 'ALL'
        OR (target_scope = 'CATEGORY' AND target_id = ${user.categoryId ?? ""})
        OR (target_scope = 'COURSE' AND target_id = ${user.courseId ?? ""})
        OR (target_scope = 'BATCH' AND target_id = ${user.batchId ?? ""})
      )
    ORDER BY event_date ASC
  `;
  return rows.map((r) => ({
    ...r,
    event_date:
      r.event_date instanceof Date
        ? r.event_date.toISOString().slice(0, 10)
        : String(r.event_date).slice(0, 10),
  }));
}

export async function getStudentTargetedAnnouncements(user: SessionUser) {
  const sql = getSql();
  const rows = await sql<
    {
      id: string;
      title_en: string;
      title_gu: string;
      title_hi: string;
      body_en: string;
      body_gu: string;
      body_hi: string;
      is_important: boolean;
      published_at: Date | string;
      expires_at: Date | string | null;
      target_scope: string;
      is_read: boolean;
    }[]
  >`
    SELECT a.id, a.title_en, a.title_gu, a.title_hi, a.body_en, a.body_gu, a.body_hi,
           a.is_important, a.published_at, a.expires_at, a.target_scope,
           (ar.user_id IS NOT NULL) AS is_read
    FROM announcements a
    LEFT JOIN announcement_reads ar ON ar.announcement_id = a.id AND ar.user_id = ${user.id}
    WHERE a.is_published = TRUE
      AND (a.expires_at IS NULL OR a.expires_at >= CURRENT_DATE)
      AND (
        a.target_scope = 'ALL'
        OR (a.target_scope = 'CATEGORY' AND a.target_id = ${user.categoryId ?? ""})
        OR (a.target_scope = 'COURSE' AND a.target_id = ${user.courseId ?? ""})
        OR (a.target_scope = 'BATCH' AND a.target_id = ${user.batchId ?? ""})
      )
    ORDER BY a.is_important DESC, a.published_at DESC
  `;
  return rows.map((r) => ({
    ...r,
    is_important: r.is_important ? 1 : 0,
    is_read: r.is_read ? 1 : 0,
    published_at: new Date(r.published_at).toISOString(),
    expires_at: r.expires_at ? String(r.expires_at).slice(0, 10) : null,
  }));
}

export async function getAdminDashboardStats() {
  const sql = getSql();

  const [
    studentCounts,
    catalogCounts,
    feeTotals,
    collectedTotals,
    eventCounts,
    announcementCounts,
    categoryDistribution,
    recentPayments,
    recentAdmissions,
  ] = await Promise.all([
    sql<{ total: string; active: string }[]>`
      SELECT
        COUNT(*)::text AS total,
        COALESCE(SUM(CASE WHEN status = 'ACTIVE' THEN 1 ELSE 0 END), 0)::text AS active
      FROM users WHERE role = 'STUDENT'
    `,
    sql<{ categories: string; courses: string }[]>`
      SELECT
        (SELECT COUNT(*)::text FROM education_categories WHERE is_active = TRUE) AS categories,
        (SELECT COUNT(*)::text FROM courses WHERE is_active = TRUE) AS courses
    `,
    sql<{ expected: string }[]>`SELECT COALESCE(SUM(total_fees), 0)::text AS expected FROM fee_accounts`,
    sql<{ collected: string }[]>`SELECT COALESCE(SUM(amount), 0)::text AS collected FROM fee_payments WHERE status = 'CONFIRMED'`,
    sql<{ c: string }[]>`SELECT COUNT(*)::text AS c FROM schedules WHERE is_published = TRUE AND event_date >= CURRENT_DATE`,
    sql<{ c: string }[]>`SELECT COUNT(*)::text AS c FROM announcements`,
    sql<
      { id: string; slug: string; name_en: string; name_gu: string; name_hi: string; student_count: string }[]
    >`
      SELECT ec.id, ec.slug, ec.name_en, ec.name_gu, ec.name_hi,
             COUNT(sp.user_id)::text AS student_count
      FROM education_categories ec
      LEFT JOIN student_profiles sp ON sp.category_id = ec.id
      WHERE ec.is_active = TRUE
      GROUP BY ec.id
      ORDER BY ec.sort_order ASC
    `,
    sql<
      {
        id: string;
        amount: string;
        payment_method: string;
        status: string;
        paid_at: Date | string;
        description: string;
        student_name: string;
        student_code: string | null;
      }[]
    >`
      SELECT fp.id, fp.amount::text, fp.payment_method, fp.status, fp.paid_at, fp.description,
             u.full_name AS student_name, sp.student_code
      FROM fee_payments fp
      JOIN fee_accounts fa ON fa.id = fp.fee_account_id
      JOIN users u ON u.id = fa.student_user_id
      LEFT JOIN student_profiles sp ON sp.user_id = u.id
      ORDER BY fp.created_at DESC
      LIMIT 5
    `,
    sql<
      {
        id: string;
        full_name: string;
        status: string;
        created_at: Date | string;
        student_code: string;
        course_name: string | null;
      }[]
    >`
      SELECT u.id, u.full_name, u.status, u.created_at, sp.student_code, c.name_en AS course_name
      FROM users u
      JOIN student_profiles sp ON sp.user_id = u.id
      LEFT JOIN courses c ON c.id = sp.course_id
      WHERE u.role = 'STUDENT'
      ORDER BY u.created_at DESC
      LIMIT 5
    `,
  ]);

  const totalExpectedFees = toNumber(feeTotals[0]?.expected);
  const totalCollectedFees = toNumber(collectedTotals[0]?.collected);
  const outstandingFees = Math.max(0, Math.round((totalExpectedFees - totalCollectedFees) * 100) / 100);

  return {
    totalStudents: Number.parseInt(studentCounts[0]?.total ?? "0", 10) || 0,
    activeStudents: Number.parseInt(studentCounts[0]?.active ?? "0", 10) || 0,
    totalCategories: Number.parseInt(catalogCounts[0]?.categories ?? "0", 10) || 0,
    totalCourses: Number.parseInt(catalogCounts[0]?.courses ?? "0", 10) || 0,
    totalExpectedFees,
    totalCollectedFees,
    outstandingFees,
    upcomingEventsCount: Number.parseInt(eventCounts[0]?.c ?? "0", 10) || 0,
    announcementsCount: Number.parseInt(announcementCounts[0]?.c ?? "0", 10) || 0,
    categoryDistribution: categoryDistribution.map((r) => ({
      ...r,
      student_count: Number.parseInt(r.student_count ?? "0", 10) || 0,
    })),
    recentPayments: recentPayments.map((r) => ({
      ...r,
      amount: toNumber(r.amount),
      paid_at: new Date(r.paid_at).toISOString(),
    })),
    recentAdmissions: recentAdmissions.map((r) => ({
      ...r,
      created_at: new Date(r.created_at).toISOString(),
    })),
  };
}

export async function getRecentAuditLogs(limit = 15) {
  const sql = getSql();
  const rows = await sql<
    {
      id: string;
      action: string;
      entity_type: string;
      entity_id: string | null;
      previous_value: string | null;
      new_value: string | null;
      created_at: Date | string;
      actor_name: string | null;
    }[]
  >`
    SELECT a.id, a.action, a.entity_type, a.entity_id, a.previous_value, a.new_value, a.created_at,
           u.full_name AS actor_name
    FROM audit_logs a
    LEFT JOIN users u ON u.id = a.actor_user_id
    ORDER BY a.created_at DESC
    LIMIT ${limit}
  `;
  return rows.map((r) => ({
    ...r,
    created_at: new Date(r.created_at).toISOString(),
  }));
}
