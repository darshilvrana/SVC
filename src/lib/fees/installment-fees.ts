import { fromPaise, toPaise } from "@/lib/finance";

export type AcademicCategory = "STANDARD" | "COLLEGE";
export type FeePlanMode = "INSTALLMENT" | "FULL_PAYMENT";
export type InstallmentNumber = 1 | 2;
export type InstallmentLegStatus = "UNPAID" | "PARTIAL" | "PAID";
export type InstallmentFeeStatus =
  | "UNPAID"
  | "PARTIALLY_PAID"
  | "FIRST_INSTALLMENT_PAID"
  | "SECOND_INSTALLMENT_PAID"
  | "PAID";

export const DEFAULT_BRANCH = "GOPIPURA";
export const DEFAULT_FEE_ACADEMIC_YEAR = "2025-26";

export const STANDARD_CLASSES = [
  "Sr. KG",
  "1",
  "2",
  "3",
  "4",
  "5",
  "6",
  "7",
  "8",
  "9",
  "10",
  "11",
  "12",
] as const;

export const COLLEGE_CLASSES = ["F.Y.", "S.Y.", "T.Y."] as const;

export function getClassesForCategory(category: AcademicCategory): readonly string[] {
  return category === "COLLEGE" ? COLLEGE_CLASSES : STANDARD_CLASSES;
}

export interface BranchFeeStructureItem {
  id: string;
  branch: string;
  academicYear: string;
  academicCategory: AcademicCategory;
  classLabel: string;
  sortOrder: number;
  firstInstallmentAmount: number;
  secondInstallmentAmount: number;
  totalAmount: number;
  fullPaymentAmount: number;
  isActive: boolean;
}

/**
 * Official GOPIPURA 2025-26 fee catalog reference.
 * Runtime server-side assignment MUST always look up from PostgreSQL
 * `branch_fee_structures`. This constant mirrors migration 0010 strictly
 * for validation checks, documentation, and automated regression tests.
 */
export const GOPIPURA_2025_26_FEE_CATALOG: readonly BranchFeeStructureItem[] = [
  { id: "fee-gopipura-2025-26-std-sr-kg", branch: "GOPIPURA", academicYear: "2025-26", academicCategory: "STANDARD", classLabel: "Sr. KG", sortOrder: 0, firstInstallmentAmount: 2200, secondInstallmentAmount: 1400, totalAmount: 3600, fullPaymentAmount: 3400, isActive: true },
  { id: "fee-gopipura-2025-26-std-1", branch: "GOPIPURA", academicYear: "2025-26", academicCategory: "STANDARD", classLabel: "1", sortOrder: 1, firstInstallmentAmount: 2200, secondInstallmentAmount: 1400, totalAmount: 3600, fullPaymentAmount: 3400, isActive: true },
  { id: "fee-gopipura-2025-26-std-2", branch: "GOPIPURA", academicYear: "2025-26", academicCategory: "STANDARD", classLabel: "2", sortOrder: 2, firstInstallmentAmount: 2200, secondInstallmentAmount: 1400, totalAmount: 3600, fullPaymentAmount: 3400, isActive: true },
  { id: "fee-gopipura-2025-26-std-3", branch: "GOPIPURA", academicYear: "2025-26", academicCategory: "STANDARD", classLabel: "3", sortOrder: 3, firstInstallmentAmount: 2200, secondInstallmentAmount: 1500, totalAmount: 3700, fullPaymentAmount: 3500, isActive: true },
  { id: "fee-gopipura-2025-26-std-4", branch: "GOPIPURA", academicYear: "2025-26", academicCategory: "STANDARD", classLabel: "4", sortOrder: 4, firstInstallmentAmount: 2400, secondInstallmentAmount: 1400, totalAmount: 3800, fullPaymentAmount: 3600, isActive: true },
  { id: "fee-gopipura-2025-26-std-5", branch: "GOPIPURA", academicYear: "2025-26", academicCategory: "STANDARD", classLabel: "5", sortOrder: 5, firstInstallmentAmount: 2700, secondInstallmentAmount: 2000, totalAmount: 4700, fullPaymentAmount: 4500, isActive: true },
  { id: "fee-gopipura-2025-26-std-6", branch: "GOPIPURA", academicYear: "2025-26", academicCategory: "STANDARD", classLabel: "6", sortOrder: 6, firstInstallmentAmount: 3200, secondInstallmentAmount: 2000, totalAmount: 5200, fullPaymentAmount: 5000, isActive: true },
  { id: "fee-gopipura-2025-26-std-7", branch: "GOPIPURA", academicYear: "2025-26", academicCategory: "STANDARD", classLabel: "7", sortOrder: 7, firstInstallmentAmount: 3300, secondInstallmentAmount: 2200, totalAmount: 5500, fullPaymentAmount: 5200, isActive: true },
  { id: "fee-gopipura-2025-26-std-8", branch: "GOPIPURA", academicYear: "2025-26", academicCategory: "STANDARD", classLabel: "8", sortOrder: 8, firstInstallmentAmount: 3700, secondInstallmentAmount: 2600, totalAmount: 6300, fullPaymentAmount: 6000, isActive: true },
  { id: "fee-gopipura-2025-26-std-9", branch: "GOPIPURA", academicYear: "2025-26", academicCategory: "STANDARD", classLabel: "9", sortOrder: 9, firstInstallmentAmount: 4500, secondInstallmentAmount: 3000, totalAmount: 7500, fullPaymentAmount: 7000, isActive: true },
  { id: "fee-gopipura-2025-26-std-10", branch: "GOPIPURA", academicYear: "2025-26", academicCategory: "STANDARD", classLabel: "10", sortOrder: 10, firstInstallmentAmount: 6500, secondInstallmentAmount: 5000, totalAmount: 11500, fullPaymentAmount: 10500, isActive: true },
  { id: "fee-gopipura-2025-26-std-11", branch: "GOPIPURA", academicYear: "2025-26", academicCategory: "STANDARD", classLabel: "11", sortOrder: 11, firstInstallmentAmount: 6500, secondInstallmentAmount: 5000, totalAmount: 11500, fullPaymentAmount: 11000, isActive: true },
  { id: "fee-gopipura-2025-26-std-12", branch: "GOPIPURA", academicYear: "2025-26", academicCategory: "STANDARD", classLabel: "12", sortOrder: 12, firstInstallmentAmount: 7000, secondInstallmentAmount: 5500, totalAmount: 12500, fullPaymentAmount: 12000, isActive: true },
  { id: "fee-gopipura-2025-26-col-fy", branch: "GOPIPURA", academicYear: "2025-26", academicCategory: "COLLEGE", classLabel: "F.Y.", sortOrder: 13, firstInstallmentAmount: 4500, secondInstallmentAmount: 4500, totalAmount: 9000, fullPaymentAmount: 8000, isActive: true },
  { id: "fee-gopipura-2025-26-col-sy", branch: "GOPIPURA", academicYear: "2025-26", academicCategory: "COLLEGE", classLabel: "S.Y.", sortOrder: 14, firstInstallmentAmount: 5500, secondInstallmentAmount: 5500, totalAmount: 11000, fullPaymentAmount: 10500, isActive: true },
  { id: "fee-gopipura-2025-26-col-ty", branch: "GOPIPURA", academicYear: "2025-26", academicCategory: "COLLEGE", classLabel: "T.Y.", sortOrder: 15, firstInstallmentAmount: 4500, secondInstallmentAmount: 4500, totalAmount: 9000, fullPaymentAmount: 8000, isActive: true },
];

export interface InstallmentAccountSnapshot {
  branch: string | null;
  academicCategory: AcademicCategory | null;
  classLabel: string | null;
  feePlanMode: FeePlanMode | null;
  firstInstallmentAmount: number;
  secondInstallmentAmount: number;
  installmentTotalAmount: number;
  fullPaymentDiscountAmount: number;
}

export interface InstallmentPaymentRecord {
  id: string;
  amount: number | string;
  status: string;
  paymentPlanType?: FeePlanMode | null;
  installmentNumber?: InstallmentNumber | number | null;
  reversedAmount?: number | string;
}

export interface InstallmentAccountState {
  branch: string | null;
  academicCategory: AcademicCategory | null;
  classLabel: string | null;
  effectivePlanMode: FeePlanMode | null;
  firstInstallmentAmount: number;
  secondInstallmentAmount: number;
  installmentTotalAmount: number;
  fullPaymentDiscountAmount: number;
  discountSavings: number;
  firstInstallmentPaid: number;
  firstInstallmentRemaining: number;
  firstInstallmentStatus: InstallmentLegStatus;
  secondInstallmentPaid: number;
  secondInstallmentRemaining: number;
  secondInstallmentStatus: InstallmentLegStatus;
  fullPaymentPaid: number;
  fullPaymentRemaining: number;
  installmentPaidTotal: number;
  legacyPaidTotal: number;
  adjustmentsTotal: number;
  totalPayable: number;
  totalPaid: number;
  remainingBalance: number;
  overpaidAmount: number;
  progressPercent: number;
  status: InstallmentFeeStatus;
}

function legStatus(duePaise: number, paidPaise: number): InstallmentLegStatus {
  if (paidPaise <= 0) return "UNPAID";
  if (duePaise > 0 && paidPaise >= duePaise) return "PAID";
  return "PARTIAL";
}

/**
 * Pure server-authoritative integer-paise calculator for installment and
 * discounted full-payment accounts.
 *
 * Guarantees:
 * - Zero floating-point drift (all math uses integer paise).
 * - Only CONFIRMED payments count, net of linked payment_reversals.
 * - FULL_PAYMENT uses the discounted full-payment amount (never the normal total).
 * - Partial full-payment NEVER marks status as PAID.
 * - 1st and 2nd installments are tracked independently.
 */
export function computeInstallmentAccountState(
  snapshot: InstallmentAccountSnapshot,
  payments: readonly InstallmentPaymentRecord[],
  adjustmentsTotal = 0
): InstallmentAccountState {
  const firstDueP = Math.max(0, toPaise(snapshot.firstInstallmentAmount));
  const secondDueP = Math.max(0, toPaise(snapshot.secondInstallmentAmount));
  const instTotalP = Math.max(0, toPaise(snapshot.installmentTotalAmount));
  const fullDueP = Math.max(0, toPaise(snapshot.fullPaymentDiscountAmount));
  const adjP = toPaise(adjustmentsTotal);

  let firstPaidP = 0;
  let secondPaidP = 0;
  let fullPaidP = 0;
  let legacyPaidP = 0;

  for (const p of payments) {
    if (p.status !== "CONFIRMED") continue;
    const netP = Math.max(0, toPaise(p.amount) - Math.max(0, toPaise(p.reversedAmount ?? 0)));
    if (netP <= 0) continue;

    if (p.paymentPlanType === "FULL_PAYMENT") {
      fullPaidP += netP;
    } else if (p.paymentPlanType === "INSTALLMENT" && Number(p.installmentNumber) === 1) {
      firstPaidP += netP;
    } else if (p.paymentPlanType === "INSTALLMENT" && Number(p.installmentNumber) === 2) {
      secondPaidP += netP;
    } else {
      legacyPaidP += netP;
    }
  }

  const instPaidTotalP = firstPaidP + secondPaidP;

  let effectivePlanMode: FeePlanMode | null = snapshot.feePlanMode;
  if (fullPaidP > 0 && instPaidTotalP === 0) {
    effectivePlanMode = "FULL_PAYMENT";
  } else if (instPaidTotalP > 0 && fullPaidP === 0) {
    effectivePlanMode = "INSTALLMENT";
  }

  const basePayableP = effectivePlanMode === "FULL_PAYMENT" ? fullDueP : instTotalP;
  const totalPayableP = Math.max(0, basePayableP + adjP);
  const totalPaidP = instPaidTotalP + fullPaidP + legacyPaidP;

  const rawRemainingP = totalPayableP - totalPaidP;
  const remainingP = Math.max(0, rawRemainingP);
  const overpaidP = Math.max(0, -rawRemainingP);

  const firstRemainingP = Math.max(0, firstDueP - firstPaidP);
  const secondRemainingP = Math.max(0, secondDueP - secondPaidP);
  const fullRemainingP = Math.max(0, fullDueP + adjP - fullPaidP);

  let status: InstallmentFeeStatus = "UNPAID";
  if (effectivePlanMode === "FULL_PAYMENT") {
    if (totalPayableP > 0 && totalPaidP >= totalPayableP) {
      status = "PAID";
    } else if (totalPaidP > 0) {
      status = "PARTIALLY_PAID";
    } else {
      status = "UNPAID";
    }
  } else {
    const firstDone = firstDueP > 0 ? firstPaidP >= firstDueP : true;
    const secondDone = secondDueP > 0 ? secondPaidP >= secondDueP : true;

    if (totalPayableP > 0 && (totalPaidP >= totalPayableP || (firstDone && secondDone && instPaidTotalP > 0))) {
      status = "PAID";
    } else if (firstPaidP >= firstDueP && firstDueP > 0 && secondPaidP === 0) {
      status = "FIRST_INSTALLMENT_PAID";
    } else if (secondPaidP >= secondDueP && secondDueP > 0 && firstPaidP === 0) {
      status = "SECOND_INSTALLMENT_PAID";
    } else if (totalPaidP > 0) {
      status = "PARTIALLY_PAID";
    } else {
      status = "UNPAID";
    }
  }

  const progressPercent =
    totalPayableP > 0
      ? Math.min(100, Math.round((totalPaidP / totalPayableP) * 100))
      : totalPaidP > 0
      ? 100
      : 0;

  return {
    branch: snapshot.branch,
    academicCategory: snapshot.academicCategory,
    classLabel: snapshot.classLabel,
    effectivePlanMode,
    firstInstallmentAmount: fromPaise(firstDueP),
    secondInstallmentAmount: fromPaise(secondDueP),
    installmentTotalAmount: fromPaise(instTotalP),
    fullPaymentDiscountAmount: fromPaise(fullDueP),
    discountSavings: fromPaise(Math.max(0, instTotalP - fullDueP)),
    firstInstallmentPaid: fromPaise(firstPaidP),
    firstInstallmentRemaining: fromPaise(firstRemainingP),
    firstInstallmentStatus: legStatus(firstDueP, firstPaidP),
    secondInstallmentPaid: fromPaise(secondPaidP),
    secondInstallmentRemaining: fromPaise(secondRemainingP),
    secondInstallmentStatus: legStatus(secondDueP, secondPaidP),
    fullPaymentPaid: fromPaise(fullPaidP),
    fullPaymentRemaining: fromPaise(Math.max(0, fullRemainingP)),
    installmentPaidTotal: fromPaise(instPaidTotalP),
    legacyPaidTotal: fromPaise(legacyPaidP),
    adjustmentsTotal: fromPaise(adjP),
    totalPayable: fromPaise(totalPayableP),
    totalPaid: fromPaise(totalPaidP),
    remainingBalance: fromPaise(remainingP),
    overpaidAmount: fromPaise(overpaidP),
    progressPercent,
    status,
  };
}

export type PaymentValidationCode =
  | "OK"
  | "INVALID_AMOUNT"
  | "INSTALLMENT_NUMBER_REQUIRED"
  | "CONFLICTING_PAYMENT_PLAN"
  | "EXCEEDS_INSTALLMENT_BALANCE"
  | "EXCEEDS_FULL_PAYMENT_BALANCE"
  | "ACCOUNT_ALREADY_PAID";

/**
 * Validates a proposed CONFIRMED payment against the locked fee account snapshot
 * using integer-paise arithmetic. Never trusts client-computed totals.
 */
export function validateInstallmentPayment(
  state: InstallmentAccountState,
  input: {
    amount: number;
    paymentPlanType: FeePlanMode;
    installmentNumber?: InstallmentNumber | null;
    status?: string;
  }
): { ok: true } | { ok: false; code: PaymentValidationCode; maxAllowed: number } {
  const amountP = toPaise(input.amount);
  if (amountP <= 0) {
    return { ok: false, code: "INVALID_AMOUNT", maxAllowed: 0 };
  }

  // Only enforce over-collection caps on payments that settle balance (CONFIRMED / PENDING)
  const enforcesCap = input.status === undefined || input.status === "CONFIRMED" || input.status === "PENDING";
  if (!enforcesCap) {
    return { ok: true };
  }

  if (state.status === "PAID" && state.remainingBalance <= 0) {
    return { ok: false, code: "ACCOUNT_ALREADY_PAID", maxAllowed: 0 };
  }

  if (input.paymentPlanType === "FULL_PAYMENT") {
    if (toPaise(state.installmentPaidTotal) > 0) {
      return { ok: false, code: "CONFLICTING_PAYMENT_PLAN", maxAllowed: 0 };
    }
    const maxP = toPaise(state.fullPaymentRemaining);
    if (maxP <= 0) {
      return { ok: false, code: "ACCOUNT_ALREADY_PAID", maxAllowed: 0 };
    }
    if (amountP > maxP) {
      return { ok: false, code: "EXCEEDS_FULL_PAYMENT_BALANCE", maxAllowed: fromPaise(maxP) };
    }
    return { ok: true };
  }

  // INSTALLMENT path
  if (toPaise(state.fullPaymentPaid) > 0) {
    return { ok: false, code: "CONFLICTING_PAYMENT_PLAN", maxAllowed: 0 };
  }
  if (input.installmentNumber !== 1 && input.installmentNumber !== 2) {
    return { ok: false, code: "INSTALLMENT_NUMBER_REQUIRED", maxAllowed: 0 };
  }

  const maxP =
    input.installmentNumber === 1
      ? toPaise(state.firstInstallmentRemaining)
      : toPaise(state.secondInstallmentRemaining);

  if (maxP <= 0) {
    return { ok: false, code: "EXCEEDS_INSTALLMENT_BALANCE", maxAllowed: 0 };
  }
  if (amountP > maxP) {
    return { ok: false, code: "EXCEEDS_INSTALLMENT_BALANCE", maxAllowed: fromPaise(maxP) };
  }

  return { ok: true };
}

export function isValidClassForCategory(
  category: AcademicCategory,
  classLabel: string
): boolean {
  return getClassesForCategory(category).includes(classLabel);
}

/**
 * Formats an authoritative installment fee status label for CSV/reports.
 */
export function formatInstallmentStatusLabel(status: string): string {
  switch (status) {
    case "FIRST_INSTALLMENT_PAID":
      return "1st Installment Paid";
    case "SECOND_INSTALLMENT_PAID":
      return "2nd Installment Paid";
    case "PARTIALLY_PAID":
    case "PARTIAL":
      return "Partially Paid";
    case "PAID":
      return "Paid";
    case "OVERPAID":
      return "Overpaid";
    case "NOT_SET":
      return "Not Set";
    default:
      return "Unpaid";
  }
}
