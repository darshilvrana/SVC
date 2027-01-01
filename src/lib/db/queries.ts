import { unstable_cache } from "next/cache";
import { getSql, isDatabaseConfigured, toIsoStringSafe, toNumber, withDbTimeout } from "@/lib/db";
import type { EducationCategoryItem, FeePaymentItem, FeeSummary, SessionUser } from "@/lib/types";

const DISCONTINUED_CATEGORY_ID = "cat-diploma";
const DISCONTINUED_CATEGORY_SLUG = "diploma";
const DISCONTINUED_COURSE_CODE_RE = /^DIP-/i;
const DISCONTINUED_TEXT_RE = /\bdiploma\b|ડિપ્લોમા|डिप्लोमा/i;

export function isDiscontinuedCourseInput(input: {
  categoryId?: string | null;
  code?: string | null;
  nameEn?: string | null;
  nameGu?: string | null;
  nameHi?: string | null;
}): boolean {
  if (input.categoryId?.trim().toLowerCase() === DISCONTINUED_CATEGORY_ID) return true;
  if (input.code && DISCONTINUED_COURSE_CODE_RE.test(input.code.trim())) return true;
  return [input.nameEn, input.nameGu, input.nameHi].some(
    (value) => typeof value === "string" && DISCONTINUED_TEXT_RE.test(value)
  );
}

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

export async function getEducationCatalogStrict(
  includeInactive = false
): Promise<EducationCategoryItem[]> {
  if (!isDatabaseConfigured()) return [];
  const sql = getSql();
  const [categories, courses] = await withDbTimeout(
    Promise.all([
      includeInactive
        ? sql<
            {
              id: string;
              slug: string;
              name_en: string;
              name_gu: string;
              name_hi: string;
              description_en: string;
              description_gu: string;
              description_hi: string;
              icon: string;
              is_active: boolean;
            }[]
          >`
            SELECT id, slug, name_en, name_gu, name_hi, description_en, description_gu, description_hi, icon, is_active
            FROM education_categories
            WHERE id <> ${DISCONTINUED_CATEGORY_ID}
              AND LOWER(slug) <> ${DISCONTINUED_CATEGORY_SLUG}
            ORDER BY sort_order ASC, name_en ASC
          `
        : sql<
            {
              id: string;
              slug: string;
              name_en: string;
              name_gu: string;
              name_hi: string;
              description_en: string;
              description_gu: string;
              description_hi: string;
              icon: string;
              is_active: boolean;
            }[]
          >`
            SELECT id, slug, name_en, name_gu, name_hi, description_en, description_gu, description_hi, icon, is_active
            FROM education_categories
            WHERE is_active = TRUE
              AND id <> ${DISCONTINUED_CATEGORY_ID}
              AND LOWER(slug) <> ${DISCONTINUED_CATEGORY_SLUG}
            ORDER BY sort_order ASC, name_en ASC
          `,
      includeInactive
        ? sql<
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
            JOIN education_categories ec ON ec.id = c.category_id
            WHERE ec.id <> ${DISCONTINUED_CATEGORY_ID}
              AND LOWER(ec.slug) <> ${DISCONTINUED_CATEGORY_SLUG}
            ORDER BY c.sort_order ASC, c.name_en ASC
          `
        : sql<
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
            JOIN education_categories ec ON ec.id = c.category_id
            WHERE c.is_active = TRUE
              AND ec.id <> ${DISCONTINUED_CATEGORY_ID}
              AND LOWER(ec.slug) <> ${DISCONTINUED_CATEGORY_SLUG}
            ORDER BY c.sort_order ASC, c.name_en ASC
          `,
    ]),
    5000,
    "education_catalog"
  );

  return categories.map((cat) => {
    const icon: EducationCategoryItem["icon"] =
      cat.icon === "school" || cat.icon === "commerce" ? cat.icon : "layers";
    return {
      id: cat.id,
      slug: cat.slug,
      name: { en: cat.name_en, gu: cat.name_gu, hi: cat.name_hi },
      description: {
        en: cat.description_en,
        gu: cat.description_gu,
        hi: cat.description_hi,
      },
      icon,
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
    };
  });
}

export async function getEducationCatalog(
  includeInactive = false
): Promise<EducationCategoryItem[]> {
  try {
    return await getEducationCatalogStrict(includeInactive);
  } catch {
    return [];
  }
}

const cachedPublicCatalogLoader = unstable_cache(
  () => getEducationCatalogStrict(false),
  ["svc-public-catalog-v1"],
  { revalidate: 60 }
);

/**
 * Cached strictly public active education catalog (60s TTL).
 * Rejects inside the inner loader on timeout/error so empty fallbacks are never cached.
 */
export async function getCachedPublicCatalog(): Promise<EducationCategoryItem[]> {
  try {
    return await cachedPublicCatalogLoader();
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
  const accounts = await sql<
    {
      id: string;
      total_fees: string;
      academic_year: string;
      branch: string | null;
      academic_category: "STANDARD" | "COLLEGE" | null;
      class_label: string | null;
      fee_plan_mode: "INSTALLMENT" | "FULL_PAYMENT" | null;
      first_installment_amount: string | null;
      second_installment_amount: string | null;
      installment_total_amount: string | null;
      full_payment_discount_amount: string | null;
    }[]
  >`
    SELECT id, total_fees::text, academic_year,
           branch, academic_category, class_label, fee_plan_mode,
           first_installment_amount::text, second_installment_amount::text,
           installment_total_amount::text, full_payment_discount_amount::text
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

  const [paidRows, adjRows, paymentRows] = await Promise.all([
    sql<{ paid: string }[]>`
      SELECT COALESCE(SUM(amount), 0)::text AS paid
      FROM fee_payments
      WHERE fee_account_id = ${account.id} AND status = 'CONFIRMED'
    `,
    sql<{ adj: string }[]>`
      SELECT COALESCE(SUM(amount), 0)::text AS adj
      FROM fee_adjustments
      WHERE fee_account_id = ${account.id}
    `,
    sql<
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
        payment_plan_type: "INSTALLMENT" | "FULL_PAYMENT" | null;
        installment_number: number | null;
        reversed_amount: string;
      }[]
    >`
      SELECT fp.id, fp.fee_account_id, fp.amount::text, fp.description, fp.payment_method,
             fp.reference_no, fp.status, fp.paid_at, fp.edit_reason, fp.updated_at,
             fp.payment_plan_type, fp.installment_number,
             COALESCE((
               SELECT SUM(pr.reversal_amount) FROM payment_reversals pr WHERE pr.payment_id = fp.id
             ), 0)::text AS reversed_amount,
             u.full_name AS recorded_by_name
      FROM fee_payments fp
      LEFT JOIN users u ON u.id = fp.recorded_by
      WHERE fp.fee_account_id = ${account.id}
      ORDER BY fp.paid_at DESC, fp.created_at DESC
    `,
  ]);

  const { computeLedgerBalance, fromPaise, toPaise } = await import("@/lib/finance");
  const totalReversedPaise = paymentRows.reduce(
    (sum, p) => sum + (p.status === "CONFIRMED" ? Math.max(0, toPaise(p.reversed_amount)) : 0),
    0
  );
  const legacyBal = computeLedgerBalance({
    assignedFees: toNumber(account.total_fees),
    adjustmentsTotal: toNumber(adjRows[0]?.adj ?? 0),
    confirmedPaymentsTotal: toNumber(paidRows[0]?.paid),
    reversalsTotal: fromPaise(totalReversedPaise),
  });
  const legacyNetAssigned = fromPaise(
    Math.max(0, toPaise(legacyBal.assignedFees) + toPaise(legacyBal.adjustmentsTotal))
  );
  const legacyNetPaid = fromPaise(
    Math.max(0, toPaise(legacyBal.confirmedPaymentsTotal) - toPaise(legacyBal.reversalsTotal))
  );
  let summary = computeFeeSummary(legacyNetAssigned, legacyNetPaid);

  if (
    account.installment_total_amount !== null &&
    account.first_installment_amount !== null &&
    account.second_installment_amount !== null &&
    account.full_payment_discount_amount !== null
  ) {
    const { computeInstallmentAccountState } = await import("@/lib/fees/installment-fees");
    const instState = computeInstallmentAccountState(
      {
        branch: account.branch,
        academicCategory: account.academic_category,
        classLabel: account.class_label,
        feePlanMode: account.fee_plan_mode,
        firstInstallmentAmount: toNumber(account.first_installment_amount),
        secondInstallmentAmount: toNumber(account.second_installment_amount),
        installmentTotalAmount: toNumber(account.installment_total_amount),
        fullPaymentDiscountAmount: toNumber(account.full_payment_discount_amount),
      },
      paymentRows.map((p) => ({
        id: p.id,
        amount: p.amount,
        status: p.status,
        paymentPlanType: p.payment_plan_type,
        installmentNumber:
          p.installment_number === 1 || p.installment_number === 2 ? p.installment_number : null,
        reversedAmount: p.reversed_amount,
      })),
      toNumber(adjRows[0]?.adj ?? 0)
    );

    summary = {
      totalFees: instState.totalPayable,
      paidFees: instState.totalPaid,
      remainingFees: instState.remainingBalance,
      overpaidAmount: instState.overpaidAmount,
      status: instState.status,
      progressPercent: instState.progressPercent,
      branch: instState.branch,
      academicCategory: instState.academicCategory,
      classLabel: instState.classLabel,
      feePlanMode: instState.effectivePlanMode,
      firstInstallmentAmount: instState.firstInstallmentAmount,
      secondInstallmentAmount: instState.secondInstallmentAmount,
      installmentTotalAmount: instState.installmentTotalAmount,
      fullPaymentDiscountAmount: instState.fullPaymentDiscountAmount,
      installmentState: instState,
    };
  }

  return {
    summary,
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
      paymentPlanType: p.payment_plan_type,
      installmentNumber:
        p.installment_number === 1 || p.installment_number === 2 ? p.installment_number : null,
      reversedAmount: toNumber(p.reversed_amount),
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
    SELECT t.id, t.weekday, COALESCE(t.start_time, '') AS start_time, COALESCE(t.end_time, '') AS end_time,
           t.teacher_name, t.room,
           COALESCE(s.name_en, '') AS subject_en, COALESCE(s.name_gu, '') AS subject_gu, COALESCE(s.name_hi, '') AS subject_hi,
           c.name_en AS course_en, b.name AS batch_name
    FROM timetable_entries t
    LEFT JOIN subjects s ON s.id = t.subject_id
    JOIN courses c ON c.id = t.course_id
    LEFT JOIN batches b ON b.id = t.batch_id
    WHERE t.is_published = TRUE
      AND t.course_id = ${user.courseId}
      AND (t.batch_id IS NULL OR t.batch_id = ${user.batchId ?? ""})
    ORDER BY t.weekday ASC, t.start_time ASC NULLS LAST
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

  // Single round-trip for all scalar KPI metrics (fast over remote pooler)
  const summaryRows = await sql<
    {
      total_students: string;
      active_students: string;
      total_categories: string;
      total_courses: string;
      expected_fees: string;
      collected_fees: string;
      upcoming_events: string;
      announcements_count: string;
    }[]
  >`
    SELECT
      (SELECT COUNT(*)::text FROM users WHERE role = 'STUDENT') AS total_students,
      (SELECT COUNT(*)::text FROM users WHERE role = 'STUDENT' AND status = 'ACTIVE') AS active_students,
      (SELECT COUNT(*)::text FROM education_categories WHERE is_active = TRUE) AS total_categories,
      (SELECT COUNT(*)::text FROM courses WHERE is_active = TRUE) AS total_courses,
      (SELECT COALESCE(SUM(total_fees), 0)::text FROM fee_accounts) AS expected_fees,
      (SELECT COALESCE(SUM(amount), 0)::text FROM fee_payments WHERE status = 'CONFIRMED') AS collected_fees,
      (SELECT COUNT(*)::text FROM schedules WHERE is_published = TRUE AND event_date >= CURRENT_DATE) AS upcoming_events,
      (SELECT COUNT(*)::text FROM announcements) AS announcements_count
  `;

  const s = summaryRows[0];

  const categoryDistribution = await sql<
    { id: string; slug: string; name_en: string; name_gu: string; name_hi: string; student_count: string }[]
  >`
    SELECT ec.id, ec.slug, ec.name_en, ec.name_gu, ec.name_hi,
           COUNT(sp.user_id)::text AS student_count
    FROM education_categories ec
    LEFT JOIN student_profiles sp ON sp.category_id = ec.id
    WHERE ec.is_active = TRUE
    GROUP BY ec.id
    ORDER BY ec.sort_order ASC
  `;

  const recentPayments = await sql<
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
  `;

  const recentAdmissions = await sql<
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
  `;

  const totalExpectedFees = toNumber(s?.expected_fees);
  const totalCollectedFees = toNumber(s?.collected_fees);
  const outstandingFees = Math.max(0, Math.round((totalExpectedFees - totalCollectedFees) * 100) / 100);

  return {
    totalStudents: Number.parseInt(s?.total_students ?? "0", 10) || 0,
    activeStudents: Number.parseInt(s?.active_students ?? "0", 10) || 0,
    totalCategories: Number.parseInt(s?.total_categories ?? "0", 10) || 0,
    totalCourses: Number.parseInt(s?.total_courses ?? "0", 10) || 0,
    totalExpectedFees,
    totalCollectedFees,
    outstandingFees,
    upcomingEventsCount: Number.parseInt(s?.upcoming_events ?? "0", 10) || 0,
    announcementsCount: Number.parseInt(s?.announcements_count ?? "0", 10) || 0,
    categoryDistribution: categoryDistribution.map((r) => ({
      ...r,
      student_count: Number.parseInt(r.student_count ?? "0", 10) || 0,
    })),
    recentPayments: recentPayments.map((r) => ({
      ...r,
      amount: toNumber(r.amount),
      paid_at: toIsoStringSafe(r.paid_at),
    })),
    recentAdmissions: recentAdmissions.map((r) => ({
      ...r,
      created_at: toIsoStringSafe(r.created_at),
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
    created_at: toIsoStringSafe(r.created_at),
  }));
}
