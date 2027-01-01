import crypto from "node:crypto";
import { NextResponse } from "next/server";
import { requireApiAdmin, generateStudentCode, generateTempPassword } from "@/lib/auth/guards";
import { hashPassword } from "@/lib/auth/password";
import { getSql, runInTransaction, toNumber } from "@/lib/db";
import { writeAuditLog } from "@/lib/db/audit";
import { findActiveBranchFeeStructure } from "@/lib/db/installment-fees";
import { computeFeeSummary } from "@/lib/db/queries";
import {
  computeInstallmentAccountState,
  DEFAULT_BRANCH,
  isValidClassForCategory,
  type AcademicCategory,
  type FeePlanMode,
  type InstallmentNumber,
} from "@/lib/fees/installment-fees";
import { createStudentSchema } from "@/lib/validation";

export async function GET(request: Request) {
  const auth = await requireApiAdmin();
  if (auth.error) return auth.error;

  const { searchParams } = new URL(request.url);
  const q = (searchParams.get("q") ?? "").trim().toLowerCase();
  const categoryId = (searchParams.get("categoryId") ?? "").trim();
  const courseId = (searchParams.get("courseId") ?? "").trim();
  const batchId = (searchParams.get("batchId") ?? "").trim();
  const academicCategory = (searchParams.get("academicCategory") ?? "").trim().toUpperCase();
  const classLabel = (searchParams.get("classLabel") ?? "").trim();
  const status = (searchParams.get("status") ?? "").trim();
  const feeStatus = (searchParams.get("feeStatus") ?? "").trim();
  const page = Math.max(1, Number.parseInt(searchParams.get("page") ?? "1", 10) || 1);
  const pageSize = Math.min(100, Math.max(5, Number.parseInt(searchParams.get("pageSize") ?? "20", 10) || 20));
  const sort = (searchParams.get("sort") ?? "code").trim();
  const dir = (searchParams.get("dir") ?? "asc").trim().toLowerCase() === "desc" ? "desc" : "asc";

  const sql = getSql();
  const [allRows, feePayments] = await Promise.all([
    sql<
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
        branch: string | null;
        academic_category: AcademicCategory | null;
        class_label: string | null;
        academic_year: string;
        joined_at: Date | string;
        category_name: string | null;
        course_name: string | null;
        batch_name: string | null;
        fee_account_id: string | null;
        total_fees: string;
        paid_fees: string;
        fee_plan_mode: FeePlanMode | null;
        first_installment_amount: string | null;
        second_installment_amount: string | null;
        installment_total_amount: string | null;
        full_payment_discount_amount: string | null;
        adjustments_total: string;
      }[]
    >`
      SELECT
        u.id, u.username, u.full_name, u.status, u.phone, u.email, u.last_login_at, u.created_at,
        sp.student_code, sp.category_id, sp.course_id, sp.batch_id,
        sp.branch, sp.academic_category, sp.class_label, sp.academic_year, sp.joined_at,
        ec.name_en AS category_name, c.name_en AS course_name, b.name AS batch_name,
        fa.id AS fee_account_id,
        COALESCE(fa.total_fees, 0)::text AS total_fees,
        fa.fee_plan_mode,
        fa.first_installment_amount::text,
        fa.second_installment_amount::text,
        fa.installment_total_amount::text,
        fa.full_payment_discount_amount::text,
        COALESCE((
          SELECT SUM(fp.amount) FROM fee_payments fp
          WHERE fp.fee_account_id = fa.id AND fp.status = 'CONFIRMED'
        ), 0)::text AS paid_fees,
        COALESCE((
          SELECT SUM(adj.amount) FROM fee_adjustments adj
          WHERE adj.fee_account_id = fa.id
        ), 0)::text AS adjustments_total
      FROM users u
      JOIN student_profiles sp ON sp.user_id = u.id
      LEFT JOIN education_categories ec ON ec.id = sp.category_id
      LEFT JOIN courses c ON c.id = sp.course_id
      LEFT JOIN batches b ON b.id = sp.batch_id
      LEFT JOIN fee_accounts fa ON fa.student_user_id = u.id AND fa.academic_year = sp.academic_year
      WHERE u.role = 'STUDENT'
        AND (${q} = '' OR LOWER(u.full_name) LIKE ${`%${q}%`} OR LOWER(sp.student_code) LIKE ${`%${q}%`} OR LOWER(u.username) LIKE ${`%${q}%`})
        AND (${categoryId} = '' OR sp.category_id = ${categoryId})
        AND (${courseId} = '' OR sp.course_id = ${courseId})
        AND (${batchId} = '' OR sp.batch_id = ${batchId})
        AND (${academicCategory} = '' OR COALESCE(sp.academic_category, '') = ${academicCategory})
        AND (${classLabel} = '' OR COALESCE(sp.class_label, '') = ${classLabel})
        AND (${status} = '' OR u.status = ${status})
      ORDER BY
        CASE WHEN ${sort} = 'name' THEN u.full_name END ASC,
        CASE WHEN ${sort} = 'code' THEN sp.student_code END ASC,
        u.created_at DESC
    `,
    sql<
      {
        id: string;
        fee_account_id: string;
        amount: string;
        status: string;
        payment_plan_type: FeePlanMode | null;
        installment_number: number | null;
        reversed_amount: string;
      }[]
    >`
      SELECT fp.id, fp.fee_account_id, fp.amount::text, fp.status,
             fp.payment_plan_type, fp.installment_number,
             COALESCE((
               SELECT SUM(pr.reversal_amount) FROM payment_reversals pr WHERE pr.payment_id = fp.id
             ), 0)::text AS reversed_amount
      FROM fee_payments fp
      WHERE fp.status = 'CONFIRMED'
    `,
  ]);

  type ConfirmedFeePaymentRow = {
    id: string;
    fee_account_id: string;
    amount: string;
    status: string;
    payment_plan_type: FeePlanMode | null;
    installment_number: number | null;
    reversed_amount: string;
  };
  const paymentsByAccount = new Map<string, ConfirmedFeePaymentRow[]>();
  for (const p of feePayments) {
    const arr = paymentsByAccount.get(p.fee_account_id);
    if (arr) arr.push(p);
    else paymentsByAccount.set(p.fee_account_id, [p]);
  }

  const enriched = allRows
    .map((r) => {
      let feeSummary = computeFeeSummary(toNumber(r.total_fees), toNumber(r.paid_fees));

      if (
        r.fee_account_id &&
        r.installment_total_amount !== null &&
        r.first_installment_amount !== null &&
        r.second_installment_amount !== null &&
        r.full_payment_discount_amount !== null
      ) {
        const instState = computeInstallmentAccountState(
          {
            branch: r.branch,
            academicCategory: r.academic_category,
            classLabel: r.class_label,
            feePlanMode: r.fee_plan_mode,
            firstInstallmentAmount: toNumber(r.first_installment_amount),
            secondInstallmentAmount: toNumber(r.second_installment_amount),
            installmentTotalAmount: toNumber(r.installment_total_amount),
            fullPaymentDiscountAmount: toNumber(r.full_payment_discount_amount),
          },
          (paymentsByAccount.get(r.fee_account_id) ?? []).map((p) => ({
            id: p.id,
            amount: p.amount,
            status: p.status,
            paymentPlanType: p.payment_plan_type,
            installmentNumber: (p.installment_number === 1 || p.installment_number === 2
              ? p.installment_number
              : null) as InstallmentNumber | null,
            reversedAmount: p.reversed_amount,
          })),
          toNumber(r.adjustments_total)
        );

        feeSummary = {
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
        id: r.id,
        username: r.username,
        fullName: r.full_name,
        status: r.status,
        phone: r.phone,
        email: r.email,
        lastLoginAt: r.last_login_at ? new Date(r.last_login_at).toISOString() : null,
        createdAt: new Date(r.created_at).toISOString(),
        studentCode: r.student_code,
        categoryId: r.category_id,
        courseId: r.course_id,
        batchId: r.batch_id,
        branch: r.branch,
        academicCategory: r.academic_category,
        classLabel: r.class_label,
        academicYear: r.academic_year,
        joinedAt: new Date(r.joined_at).toISOString(),
        categoryName: r.category_name,
        courseName: r.course_name,
        batchName: r.batch_name,
        feeSummary,
      };
    })
    .filter((item) => (!feeStatus ? true : item.feeSummary.status === feeStatus));

  const dirFactor = dir === "asc" ? 1 : -1;
  const naturalCmp = new Intl.Collator("en", { numeric: true, sensitivity: "base" });
  const textCmp = new Intl.Collator("en", { sensitivity: "base" });

  enriched.sort((a, b) => {
    let cmp = 0;
    if (sort === "name") {
      cmp = textCmp.compare(a.fullName, b.fullName);
    } else if (sort === "course") {
      const av = a.courseName ?? "";
      const bv = b.courseName ?? "";
      if (!av && bv) return 1;
      if (av && !bv) return -1;
      cmp = naturalCmp.compare(av, bv);
    } else if (sort === "batch") {
      const av = a.batchName ?? "";
      const bv = b.batchName ?? "";
      if (!av && bv) return 1;
      if (av && !bv) return -1;
      cmp = naturalCmp.compare(av, bv);
    } else if (sort === "status") {
      cmp = textCmp.compare(a.status, b.status);
    } else if (sort === "feeStatus") {
      cmp = textCmp.compare(a.feeSummary.status, b.feeSummary.status);
      if (cmp === 0) cmp = a.feeSummary.remainingFees - b.feeSummary.remainingFees;
    } else if (sort === "newest" || sort === "created") {
      cmp = Date.parse(a.createdAt) - Date.parse(b.createdAt);
    } else {
      // Default: natural/numeric Student ID order (SVC-2026-0001, ..., SVC-2026-0009, SVC-2026-0010...)
      cmp = naturalCmp.compare(a.studentCode, b.studentCode);
    }
    if (cmp !== 0) return cmp * dirFactor;
    return naturalCmp.compare(a.studentCode, b.studentCode);
  });

  const total = enriched.length;
  const activeTotal = enriched.filter((item) => item.status === "ACTIVE").length;
  const collectedTotal = enriched.reduce((acc, item) => acc + (item.feeSummary.paidFees ?? 0), 0);
  const totalPages = Math.max(1, Math.ceil(total / pageSize));
  const safePage = Math.min(page, totalPages);
  const start = (safePage - 1) * pageSize;

  return NextResponse.json({
    items: enriched.slice(start, start + pageSize),
    total,
    activeTotal,
    collectedTotal,
    page: safePage,
    pageSize,
    totalPages,
  });
}

export async function POST(request: Request) {
  const auth = await requireApiAdmin();
  if (auth.error) return auth.error;

  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ error: "invalidRequest" }, { status: 400 });
  }

  const parsed = createStudentSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { error: "validationError", fieldErrors: parsed.error.flatten().fieldErrors },
      { status: 400 }
    );
  }

  const d = parsed.data;
  const hasCatalogSelection = Boolean(d.academicCategory && d.classLabel);
  const selectedCategory = (d.academicCategory || null) as AcademicCategory | null;
  const selectedClass = d.classLabel?.trim() || null;
  const selectedBranch = (d.branch?.trim() || DEFAULT_BRANCH).toUpperCase();

  if (selectedCategory && selectedClass && !isValidClassForCategory(selectedCategory, selectedClass)) {
    return NextResponse.json({ error: "invalidClassForCategory" }, { status: 400 });
  }

  const studentCode = (d.studentCode?.trim() || (await generateStudentCode(d.academicYear))).toUpperCase();
  const username = (d.username?.trim() || studentCode).toLowerCase();
  const tempPassword = d.password?.trim() || generateTempPassword(10);
  const userId = crypto.randomUUID();
  let assignedFeeSnapshot: {
    branch: string;
    academicCategory: AcademicCategory;
    classLabel: string;
    firstInstallmentAmount: number;
    secondInstallmentAmount: number;
    totalAmount: number;
    fullPaymentAmount: number;
  } | null = null;

  try {
    await runInTransaction(async (tx) => {
      const existingUser = await tx`SELECT id FROM users WHERE LOWER(username) = ${username} LIMIT 1`;
      if (existingUser.length > 0) throw new Error("DUPLICATE_USERNAME");

      const existingCode = await tx`
        SELECT user_id FROM student_profiles WHERE UPPER(student_code) = ${studentCode} LIMIT 1
      `;
      if (existingCode.length > 0) throw new Error("DUPLICATE_CODE");

      // Reject discontinued Diploma category/course assignments
      if (d.categoryId?.trim().toLowerCase() === "cat-diploma") {
        throw new Error("DIPLOMA_DISCONTINUED");
      }
      if (d.categoryId?.trim()) {
        const catCheck = await tx<{ id: string; slug: string }[]>`
          SELECT id, slug FROM education_categories WHERE id = ${d.categoryId.trim()} LIMIT 1
        `;
        if (catCheck[0] && (catCheck[0].id === "cat-diploma" || catCheck[0].slug.toLowerCase() === "diploma")) {
          throw new Error("DIPLOMA_DISCONTINUED");
        }
      }
      if (d.courseId?.trim()) {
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

      // Server-authoritative fee catalog lookup INSIDE transaction — NEVER trust client fee amounts
      let feeCatalog = null;
      if (hasCatalogSelection && selectedCategory && selectedClass) {
        feeCatalog = await findActiveBranchFeeStructure(tx, {
          branch: selectedBranch,
          academicYear: d.academicYear,
          academicCategory: selectedCategory,
          classLabel: selectedClass,
        });
        if (!feeCatalog) {
          throw new Error("FEE_STRUCTURE_NOT_FOUND");
        }
        assignedFeeSnapshot = {
          branch: feeCatalog.branch,
          academicCategory: feeCatalog.academicCategory,
          classLabel: feeCatalog.classLabel,
          firstInstallmentAmount: feeCatalog.firstInstallmentAmount,
          secondInstallmentAmount: feeCatalog.secondInstallmentAmount,
          totalAmount: feeCatalog.totalAmount,
          fullPaymentAmount: feeCatalog.fullPaymentAmount,
        };
      }

      const passwordHash = hashPassword(tempPassword);

      await tx`
        INSERT INTO users (id, username, password_hash, full_name, role, status, preferred_locale, phone, email)
        VALUES (${userId}, ${username}, ${passwordHash}, ${d.fullName}, 'STUDENT', 'ACTIVE', 'en', ${d.phone || null}, ${d.email || null})
      `;

      const admissionColCheck = await tx<{ count: number }[]>`
        SELECT COUNT(*)::int AS count
        FROM information_schema.columns
        WHERE table_schema = 'public'
          AND table_name = 'student_profiles'
          AND column_name IN ('school_name', 'school_time', 'last_exam_percentage', 'parent_occupation')
      `;
      const hasAdmissionCols = (admissionColCheck[0]?.count ?? 0) === 4;

      if (hasAdmissionCols) {
        const pctVal =
          d.lastExamPercentage === "" || d.lastExamPercentage === undefined || d.lastExamPercentage === null
            ? null
            : Number(Number(d.lastExamPercentage).toFixed(2));

        await tx`
          INSERT INTO student_profiles (
            user_id, student_code, category_id, course_id, batch_id,
            branch, academic_category, class_label, academic_year,
            joined_at, address, guardian_name, guardian_phone, notes,
            school_name, school_time, last_exam_percentage, parent_occupation,
            admission_application_id
          ) VALUES (
            ${userId}, ${studentCode}, ${d.categoryId || null}, ${d.courseId || null}, ${d.batchId || null},
            ${feeCatalog ? feeCatalog.branch : selectedCategory ? selectedBranch : null},
            ${selectedCategory}, ${selectedClass}, ${d.academicYear},
            ${d.joinedAt || new Date().toISOString()},
            ${d.address || null}, ${d.guardianName || null}, ${d.guardianPhone || null}, ${d.notes || null},
            ${d.schoolName || null}, ${d.schoolTime || null}, ${pctVal}, ${d.parentOccupation || null},
            ${d.admissionApplicationId || null}
          )
        `;
      } else {
        await tx`
          INSERT INTO student_profiles (
            user_id, student_code, category_id, course_id, batch_id,
            branch, academic_category, class_label, academic_year,
            joined_at, address, guardian_name, guardian_phone, notes
          ) VALUES (
            ${userId}, ${studentCode}, ${d.categoryId || null}, ${d.courseId || null}, ${d.batchId || null},
            ${feeCatalog ? feeCatalog.branch : selectedCategory ? selectedBranch : null},
            ${selectedCategory}, ${selectedClass}, ${d.academicYear},
            ${d.joinedAt || new Date().toISOString()},
            ${d.address || null}, ${d.guardianName || null}, ${d.guardianPhone || null}, ${d.notes || null}
          )
        `;
      }

      if (feeCatalog) {
        const feeAccountId = crypto.randomUUID();
        await tx`
          INSERT INTO fee_accounts (
            id, student_user_id, academic_year, total_fees,
            branch, academic_category, class_label, fee_plan_mode,
            first_installment_amount, second_installment_amount,
            installment_total_amount, full_payment_discount_amount,
            fee_catalog_id, fee_snapshot_locked
          ) VALUES (
            ${feeAccountId}, ${userId}, ${d.academicYear}, ${feeCatalog.totalAmount},
            ${feeCatalog.branch}, ${feeCatalog.academicCategory}, ${feeCatalog.classLabel}, NULL,
            ${feeCatalog.firstInstallmentAmount}, ${feeCatalog.secondInstallmentAmount},
            ${feeCatalog.totalAmount}, ${feeCatalog.fullPaymentAmount},
            ${feeCatalog.id}, TRUE
          )
        `;

        await tx`
          INSERT INTO fee_assignment_snapshots (
            id, fee_account_id, student_user_id, fee_structure_id, duration_months,
            assigned_amount, academic_year, source, notes, assigned_by
          ) VALUES (
            ${crypto.randomUUID()}, ${feeAccountId}, ${userId}, NULL, NULL,
            ${feeCatalog.totalAmount}, ${d.academicYear}, 'STRUCTURE_AUTO',
            ${`${feeCatalog.branch} ${feeCatalog.academicYear} ${feeCatalog.academicCategory} ${feeCatalog.classLabel} | 1st: ${feeCatalog.firstInstallmentAmount} | 2nd: ${feeCatalog.secondInstallmentAmount} | Full: ${feeCatalog.fullPaymentAmount}`},
            ${auth.user.id}
          )
        `;
      } else if (d.totalFees !== undefined && d.totalFees >= 0) {
        const feeAccountId = crypto.randomUUID();
        await tx`
          INSERT INTO fee_accounts (id, student_user_id, academic_year, total_fees)
          VALUES (${feeAccountId}, ${userId}, ${d.academicYear}, ${d.totalFees})
        `;
      }

      await writeAuditLog(tx, {
        actorUserId: auth.user.id,
        action: "STUDENT_CREATED",
        entityType: "USER",
        entityId: userId,
        newValue: {
          studentCode,
          username,
          fullName: d.fullName,
          academicYear: d.academicYear,
          ...(assignedFeeSnapshot ? { assignedFeeSnapshot } : {}),
        },
      });
    });
  } catch (err) {
    const msg = err instanceof Error ? err.message : "";
    if (msg === "DUPLICATE_USERNAME") {
      return NextResponse.json({ error: "usernameAlreadyExists" }, { status: 409 });
    }
    if (msg === "DUPLICATE_CODE") {
      return NextResponse.json({ error: "studentCodeAlreadyExists" }, { status: 409 });
    }
    if (msg === "FEE_STRUCTURE_NOT_FOUND") {
      return NextResponse.json({ error: "feeStructureNotFound" }, { status: 400 });
    }
    if (msg === "DIPLOMA_DISCONTINUED") {
      return NextResponse.json({ error: "diplomaDiscontinued" }, { status: 400 });
    }
    return NextResponse.json({ error: "createFailed" }, { status: 500 });
  }

  return NextResponse.json(
    {
      ok: true,
      student: { id: userId, studentCode, username, fullName: d.fullName },
      credentials: { studentCode, username, temporaryPassword: tempPassword },
      assignedFee: assignedFeeSnapshot,
    },
    { status: 201 }
  );
}
