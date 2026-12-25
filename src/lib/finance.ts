/**
 * Exact integer-paise arithmetic to eliminate floating-point financial drift.
 * Remaining balance = Assigned fees + Adjustments - Confirmed payments + Reversals
 */
export function toPaise(amount: number | string): number {
  const num = typeof amount === "string" ? Number.parseFloat(amount) : amount;
  if (!Number.isFinite(num)) return 0;
  return Math.round(num * 100);
}

export function fromPaise(paise: number): number {
  return Math.round(paise) / 100;
}

export function computeLedgerBalance(params: {
  assignedFees: number;
  adjustmentsTotal: number;
  confirmedPaymentsTotal: number;
  reversalsTotal: number;
}): {
  assignedFees: number;
  adjustmentsTotal: number;
  confirmedPaymentsTotal: number;
  reversalsTotal: number;
  remainingBalance: number;
  overpaidAmount: number;
} {
  const assignedP = toPaise(params.assignedFees);
  const adjustP = toPaise(params.adjustmentsTotal);
  const paidP = toPaise(params.confirmedPaymentsTotal);
  const revP = toPaise(params.reversalsTotal);

  const rawRemainingP = assignedP + adjustP - paidP + revP;
  return {
    assignedFees: fromPaise(assignedP),
    adjustmentsTotal: fromPaise(adjustP),
    confirmedPaymentsTotal: fromPaise(paidP),
    reversalsTotal: fromPaise(revP),
    remainingBalance: fromPaise(Math.max(0, rawRemainingP)),
    overpaidAmount: fromPaise(Math.max(0, -rawRemainingP)),
  };
}

/**
 * Attendance percentage using strictly eligible days (Present + Absent).
 * Holidays, approved leave, and unmarked days do NOT inflate absences.
 */
export function computeAttendancePercentage(presentDays: number, absentDays: number): number | null {
  const eligible = presentDays + absentDays;
  if (eligible <= 0) return null;
  return Math.round((presentDays / eligible) * 100);
}
