import { getDb } from "@/lib/db";
import type { EducationCategoryItem, FeePaymentItem, FeeSummary, SessionUser } from "@/lib/types";

export function computeFeeSummary(totalFees: number, confirmedPaid: number): FeeSummary {
  const safeTotal = Math.max(0, Math.round(totalFees));
  const safePaid = Math.max(0, Math.round(confirmedPaid));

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

  const remainingFees = Math.max(0, safeTotal - safePaid);
  const overpaidAmount = Math.max(0, safePaid - safeTotal);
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

export function getEducationCatalog(includeInactive = false): EducationCategoryItem[] {
  const db = getDb();

  const categories = db
    .prepare(
      `SELECT id, slug, name_en, name_gu, name_hi, description_en, description_gu, description_hi, icon, is_active
       FROM education_categories
       ${includeInactive ? "" : "WHERE is_active = 1"}
       ORDER BY sort_order ASC, name_en ASC`
    )
    .all() as {
    id: string;
    slug: string;
    name_en: string;
    name_gu: string;
    name_hi: string;
    description_en: string;
    description_gu: string;
    description_hi: string;
    icon: "school" | "commerce" | "diploma" | "layers";
    is_active: number;
  }[];

  const courses = db
    .prepare(
      `SELECT c.id, c.category_id, c.code, c.name_en, c.name_gu, c.name_hi, c.description_en, c.description_gu, c.description_hi, c.level_label, c.is_active,
        (SELECT COUNT(*) FROM subjects s WHERE s.course_id = c.id AND s.is_active = 1) as subjects_count
       FROM courses c
       ${includeInactive ? "" : "WHERE c.is_active = 1"}
       ORDER BY c.sort_order ASC, c.name_en ASC`
    )
    .all() as {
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
    is_active: number;
    subjects_count: number;
  }[];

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
        subjectsCount: c.subjects_count,
        levelLabel: c.level_label,
        isActive: Boolean(c.is_active),
      })),
  }));
}

export function getStudentFeeDetails(userId: string): {
  summary: FeeSummary;
  academicYear: string;
  accountId: string | null;
  payments: FeePaymentItem[];
} {
  const db = getDb();
  const account = db
    .prepare(
      `SELECT id, total_fees, academic_year
       FROM fee_accounts
       WHERE student_user_id = ?
       ORDER BY academic_year DESC
       LIMIT 1`
    )
    .get(userId) as { id: string; total_fees: number; academic_year: string } | undefined;

  if (!account) {
    return {
      summary: computeFeeSummary(0, 0),
      academicYear: "2026-27",
      accountId: null,
      payments: [],
    };
  }

  const paidRow = db
    .prepare(
      `SELECT COALESCE(SUM(amount), 0) as paid
       FROM fee_payments
       WHERE fee_account_id = ? AND status = 'CONFIRMED'`
    )
    .get(account.id) as { paid: number };

  const paymentRows = db
    .prepare(
      `SELECT fp.id, fp.fee_account_id, fp.amount, fp.description, fp.payment_method,
              fp.reference_no, fp.status, fp.paid_at, fp.edit_reason, fp.updated_at,
              u.full_name as recorded_by_name
       FROM fee_payments fp
       LEFT JOIN users u ON u.id = fp.recorded_by
       WHERE fp.fee_account_id = ?
       ORDER BY fp.paid_at DESC, fp.created_at DESC`
    )
    .all(account.id) as {
    id: string;
    fee_account_id: string;
    amount: number;
    description: string;
    payment_method: FeePaymentItem["paymentMethod"];
    reference_no: string | null;
    status: FeePaymentItem["status"];
    paid_at: string;
    edit_reason: string | null;
    updated_at: string;
    recorded_by_name: string | null;
  }[];

  return {
    summary: computeFeeSummary(account.total_fees, paidRow.paid),
    academicYear: account.academic_year,
    accountId: account.id,
    payments: paymentRows.map((p) => ({
      id: p.id,
      feeAccountId: p.fee_account_id,
      amount: p.amount,
      description: p.description,
      paymentMethod: p.payment_method,
      referenceNo: p.reference_no,
      status: p.status,
      paidAt: p.paid_at,
      recordedByName: p.recorded_by_name,
      editReason: p.edit_reason,
      updatedAt: p.updated_at,
    })),
  };
}

export function getStudentFeeSummary(userId: string): FeeSummary {
  return getStudentFeeDetails(userId).summary;
}

export function getStudentAttendanceSummary(userId: string) {
  const db = getDb();
  const counts = db
    .prepare(
      `SELECT
        SUM(CASE WHEN status = 'PRESENT' THEN 1 ELSE 0 END) as present_days,
        SUM(CASE WHEN status = 'ABSENT' THEN 1 ELSE 0 END) as absent_days,
        COUNT(*) as total_days
       FROM attendance_records
       WHERE student_user_id = ?`
    )
    .get(userId) as { present_days: number | null; absent_days: number | null; total_days: number };

  const present = counts.present_days ?? 0;
  const absent = counts.absent_days ?? 0;
  const total = counts.total_days ?? 0;
  const percentage = total > 0 ? Math.round((present / total) * 100) : 0;

  return { present, absent, total, percentage };
}

export function getStudentTimetableEntries(user: SessionUser) {
  if (!user.courseId) return [];
  const db = getDb();
  const rows = db
    .prepare(
      `SELECT t.id, t.weekday, t.start_time, t.end_time, t.teacher_name, t.room,
              s.name_en as subject_en, s.name_gu as subject_gu, s.name_hi as subject_hi,
              c.name_en as course_en, b.name as batch_name
       FROM timetable_entries t
       JOIN subjects s ON s.id = t.subject_id
       JOIN courses c ON c.id = t.course_id
       LEFT JOIN batches b ON b.id = t.batch_id
       WHERE t.is_published = 1
         AND t.course_id = ?
         AND (t.batch_id IS NULL OR t.batch_id = ?)
       ORDER BY t.weekday ASC, t.start_time ASC`
    )
    .all(user.courseId, user.batchId ?? "") as {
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
  }[];
  return rows.map((r) => ({ ...r }));
}

export function getStudentTargetedSchedules(user: SessionUser) {
  const db = getDb();
  const rows = db
    .prepare(
      `SELECT id, title_en, title_gu, title_hi, event_type, event_date, start_time, end_time,
              description_en, target_scope
       FROM schedules
       WHERE is_published = 1
         AND (
           target_scope = 'ALL'
           OR (target_scope = 'CATEGORY' AND target_id = ?)
           OR (target_scope = 'COURSE' AND target_id = ?)
           OR (target_scope = 'BATCH' AND target_id = ?)
         )
       ORDER BY event_date ASC`
    )
    .all(user.categoryId ?? "", user.courseId ?? "", user.batchId ?? "") as {
    id: string;
    title_en: string;
    title_gu: string;
    title_hi: string;
    event_type: string;
    event_date: string;
    start_time: string | null;
    end_time: string | null;
    description_en: string;
    target_scope: string;
  }[];
  return rows.map((r) => ({ ...r }));
}

export function getStudentTargetedAnnouncements(user: SessionUser) {
  const db = getDb();
  const rows = db
    .prepare(
      `SELECT a.id, a.title_en, a.title_gu, a.title_hi, a.body_en, a.body_gu, a.body_hi,
              a.is_important, a.published_at, a.expires_at, a.target_scope,
              CASE WHEN ar.user_id IS NOT NULL THEN 1 ELSE 0 END as is_read
       FROM announcements a
       LEFT JOIN announcement_reads ar ON ar.announcement_id = a.id AND ar.user_id = ?
       WHERE a.is_published = 1
         AND (a.expires_at IS NULL OR a.expires_at = '' OR a.expires_at >= date('now'))
         AND (
           a.target_scope = 'ALL'
           OR (a.target_scope = 'CATEGORY' AND a.target_id = ?)
           OR (a.target_scope = 'COURSE' AND a.target_id = ?)
           OR (a.target_scope = 'BATCH' AND a.target_id = ?)
         )
       ORDER BY a.is_important DESC, a.published_at DESC`
    )
    .all(user.id, user.categoryId ?? "", user.courseId ?? "", user.batchId ?? "") as {
    id: string;
    title_en: string;
    title_gu: string;
    title_hi: string;
    body_en: string;
    body_gu: string;
    body_hi: string;
    is_important: number;
    published_at: string;
    expires_at: string | null;
    target_scope: string;
    is_read: number;
  }[];
  return rows.map((r) => ({ ...r }));
}

export function getAdminDashboardStats() {
  const db = getDb();

  const totalStudents = (
    db.prepare("SELECT COUNT(*) as c FROM users WHERE role = 'STUDENT'").get() as { c: number }
  ).c;

  const activeStudents = (
    db
      .prepare("SELECT COUNT(*) as c FROM users WHERE role = 'STUDENT' AND status = 'ACTIVE'")
      .get() as { c: number }
  ).c;

  const totalCategories = (
    db.prepare("SELECT COUNT(*) as c FROM education_categories WHERE is_active = 1").get() as {
      c: number;
    }
  ).c;

  const totalCourses = (
    db.prepare("SELECT COUNT(*) as c FROM courses WHERE is_active = 1").get() as { c: number }
  ).c;

  const feeTotals = db
    .prepare("SELECT COALESCE(SUM(total_fees), 0) as expected FROM fee_accounts")
    .get() as { expected: number };

  const collectedTotals = db
    .prepare("SELECT COALESCE(SUM(amount), 0) as collected FROM fee_payments WHERE status = 'CONFIRMED'")
    .get() as { collected: number };

  const totalExpectedFees = feeTotals.expected;
  const totalCollectedFees = collectedTotals.collected;
  const outstandingFees = Math.max(0, totalExpectedFees - totalCollectedFees);

  const categoryDistribution = db
    .prepare(
      `SELECT
        ec.id,
        ec.slug,
        ec.name_en,
        ec.name_gu,
        ec.name_hi,
        COUNT(sp.user_id) as student_count
       FROM education_categories ec
       LEFT JOIN student_profiles sp ON sp.category_id = ec.id
       WHERE ec.is_active = 1
       GROUP BY ec.id
       ORDER BY ec.sort_order ASC`
    )
    .all() as {
    id: string;
    slug: string;
    name_en: string;
    name_gu: string;
    name_hi: string;
    student_count: number;
  }[];

  const upcomingEventsCount = (
    db
      .prepare("SELECT COUNT(*) as c FROM schedules WHERE is_published = 1 AND event_date >= date('now')")
      .get() as { c: number }
  ).c;

  const announcementsCount = (
    db.prepare("SELECT COUNT(*) as c FROM announcements").get() as { c: number }
  ).c;

  const recentPayments = db
    .prepare(
      `SELECT fp.id, fp.amount, fp.payment_method, fp.status, fp.paid_at, fp.description,
              u.full_name as student_name, sp.student_code
       FROM fee_payments fp
       JOIN fee_accounts fa ON fa.id = fp.fee_account_id
       JOIN users u ON u.id = fa.student_user_id
       LEFT JOIN student_profiles sp ON sp.user_id = u.id
       ORDER BY fp.created_at DESC
       LIMIT 5`
    )
    .all() as {
    id: string;
    amount: number;
    payment_method: string;
    status: string;
    paid_at: string;
    description: string;
    student_name: string;
    student_code: string | null;
  }[];

  const recentAdmissions = db
    .prepare(
      `SELECT u.id, u.full_name, u.status, u.created_at, sp.student_code, c.name_en as course_name
       FROM users u
       JOIN student_profiles sp ON sp.user_id = u.id
       LEFT JOIN courses c ON c.id = sp.course_id
       WHERE u.role = 'STUDENT'
       ORDER BY u.created_at DESC
       LIMIT 5`
    )
    .all() as {
    id: string;
    full_name: string;
    status: string;
    created_at: string;
    student_code: string;
    course_name: string | null;
  }[];

  return {
    totalStudents,
    activeStudents,
    totalCategories,
    totalCourses,
    totalExpectedFees,
    totalCollectedFees,
    outstandingFees,
    upcomingEventsCount,
    announcementsCount,
    categoryDistribution: categoryDistribution.map((r) => ({ ...r })),
    recentPayments: recentPayments.map((r) => ({ ...r })),
    recentAdmissions: recentAdmissions.map((r) => ({ ...r })),
  };
}

export function getRecentAuditLogs(limit = 15) {
  const db = getDb();
  const rows = db
    .prepare(
      `SELECT a.id, a.action, a.entity_type, a.entity_id, a.previous_value, a.new_value, a.created_at,
              u.full_name as actor_name
       FROM audit_logs a
       LEFT JOIN users u ON u.id = a.actor_user_id
       ORDER BY a.created_at DESC
       LIMIT ?`
    )
    .all(limit) as {
    id: string;
    action: string;
    entity_type: string;
    entity_id: string | null;
    previous_value: string | null;
    new_value: string | null;
    created_at: string;
    actor_name: string | null;
  }[];
  return rows.map((r) => ({ ...r }));
}
