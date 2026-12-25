import type { DbClient } from "@/lib/db";
import { toNumber } from "@/lib/db";
import {
  computeInstallmentAccountState,
  DEFAULT_BRANCH,
  DEFAULT_FEE_ACADEMIC_YEAR,
  type AcademicCategory,
  type BranchFeeStructureItem,
  type FeePlanMode,
  type InstallmentAccountState,
  type InstallmentNumber,
} from "@/lib/fees/installment-fees";

interface BranchFeeStructureRow {
  id: string;
  branch: string;
  academic_year: string;
  academic_category: AcademicCategory;
  class_label: string;
  sort_order: number;
  first_installment_amount: string;
  second_installment_amount: string;
  total_amount: string;
  full_payment_amount: string;
  is_active: boolean;
}

function mapCatalogRow(r: BranchFeeStructureRow): BranchFeeStructureItem {
  return {
    id: r.id,
    branch: r.branch,
    academicYear: r.academic_year,
    academicCategory: r.academic_category,
    classLabel: r.class_label,
    sortOrder: Number(r.sort_order),
    firstInstallmentAmount: toNumber(r.first_installment_amount),
    secondInstallmentAmount: toNumber(r.second_installment_amount),
    totalAmount: toNumber(r.total_amount),
    fullPaymentAmount: toNumber(r.full_payment_amount),
    isActive: Boolean(r.is_active),
  };
}

export async function listBranchFeeStructures(
  db: DbClient,
  options: { branch?: string; academicYear?: string; activeOnly?: boolean } = {}
): Promise<BranchFeeStructureItem[]> {
  const branch = (options.branch ?? DEFAULT_BRANCH).trim().toUpperCase();
  const academicYear = (options.academicYear ?? DEFAULT_FEE_ACADEMIC_YEAR).trim();
  const activeOnly = options.activeOnly ?? true;

  const rows = await db<BranchFeeStructureRow[]>`
    SELECT id, branch, academic_year, academic_category, class_label, sort_order,
           first_installment_amount::text, second_installment_amount::text,
           total_amount::text, full_payment_amount::text, is_active
    FROM branch_fee_structures
    WHERE UPPER(branch) = ${branch}
      AND academic_year = ${academicYear}
      AND (${activeOnly} = FALSE OR is_active = TRUE)
    ORDER BY sort_order ASC, class_label ASC
  `;

  return rows.map(mapCatalogRow);
}

export async function findActiveBranchFeeStructure(
  db: DbClient,
  params: {
    branch?: string | null;
    academicYear: string;
    academicCategory: AcademicCategory;
    classLabel: string;
  }
): Promise<BranchFeeStructureItem | null> {
  const branch = (params.branch?.trim() || DEFAULT_BRANCH).toUpperCase();
  const academicYear = params.academicYear.trim();
  const classLabel = params.classLabel.trim();

  const rows = await db<BranchFeeStructureRow[]>`
    SELECT id, branch, academic_year, academic_category, class_label, sort_order,
           first_installment_amount::text, second_installment_amount::text,
           total_amount::text, full_payment_amount::text, is_active
    FROM branch_fee_structures
    WHERE UPPER(branch) = ${branch}
      AND academic_year = ${academicYear}
      AND academic_category = ${params.academicCategory}
      AND class_label = ${classLabel}
      AND is_active = TRUE
    LIMIT 1
  `;

  return rows[0] ? mapCatalogRow(rows[0]) : null;
}

export async function getInstallmentAccountState(
  db: DbClient,
  feeAccountId: string
): Promise<InstallmentAccountState | null> {
  const accRows = await db<
    {
      branch: string | null;
      academic_category: AcademicCategory | null;
      class_label: string | null;
      fee_plan_mode: FeePlanMode | null;
      first_installment_amount: string | null;
      second_installment_amount: string | null;
      installment_total_amount: string | null;
      full_payment_discount_amount: string | null;
    }[]
  >`
    SELECT branch, academic_category, class_label, fee_plan_mode,
           first_installment_amount::text, second_installment_amount::text,
           installment_total_amount::text, full_payment_discount_amount::text
    FROM fee_accounts
    WHERE id = ${feeAccountId}
    LIMIT 1
  `;

  const acc = accRows[0];
  if (!acc || acc.installment_total_amount === null || acc.first_installment_amount === null || acc.second_installment_amount === null || acc.full_payment_discount_amount === null) {
    return null;
  }

  const [paymentRows, adjRows] = await Promise.all([
    db<
      {
        id: string;
        amount: string;
        status: string;
        payment_plan_type: FeePlanMode | null;
        installment_number: number | null;
        reversed_amount: string;
      }[]
    >`
      SELECT fp.id, fp.amount::text, fp.status, fp.payment_plan_type, fp.installment_number,
             COALESCE((
               SELECT SUM(pr.reversal_amount) FROM payment_reversals pr WHERE pr.payment_id = fp.id
             ), 0)::text AS reversed_amount
      FROM fee_payments fp
      WHERE fp.fee_account_id = ${feeAccountId}
    `,
    db<{ adj: string }[]>`
      SELECT COALESCE(SUM(amount), 0)::text AS adj
      FROM fee_adjustments
      WHERE fee_account_id = ${feeAccountId}
    `,
  ]);

  return computeInstallmentAccountState(
    {
      branch: acc.branch,
      academicCategory: acc.academic_category,
      classLabel: acc.class_label,
      feePlanMode: acc.fee_plan_mode,
      firstInstallmentAmount: toNumber(acc.first_installment_amount),
      secondInstallmentAmount: toNumber(acc.second_installment_amount),
      installmentTotalAmount: toNumber(acc.installment_total_amount),
      fullPaymentDiscountAmount: toNumber(acc.full_payment_discount_amount),
    },
    paymentRows.map((p) => ({
      id: p.id,
      amount: p.amount,
      status: p.status,
      paymentPlanType: p.payment_plan_type,
      installmentNumber: (p.installment_number === 1 || p.installment_number === 2
        ? p.installment_number
        : null) as InstallmentNumber | null,
      reversedAmount: p.reversed_amount,
    })),
    toNumber(adjRows[0]?.adj ?? 0)
  );
}
