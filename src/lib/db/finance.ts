import type { DbClient } from "@/lib/db";
import { toNumber } from "@/lib/db";
import { computeLedgerBalance } from "@/lib/finance";

export interface AuthoritativeBalance {
  assignedFees: number;
  adjustmentsTotal: number;
  confirmedPaymentsTotal: number;
  reversalsTotal: number;
  remainingBalance: number;
  overpaidAmount: number;
}

/**
 * Computes an authoritative student fee balance using integer-paise math:
 * Remaining = Assigned fees + Adjustments - Confirmed payments + Reversals.
 * Gracefully degrades to assigned - confirmed if optional 0008 tables are absent.
 */
export async function getAuthoritativeAccountBalance(
  db: DbClient,
  feeAccountId: string
): Promise<AuthoritativeBalance> {
  const accRows = await db<{ total_fees: string }[]>`
    SELECT total_fees::text FROM fee_accounts WHERE id = ${feeAccountId} LIMIT 1
  `;
  const assignedFees = toNumber(accRows[0]?.total_fees ?? 0);

  const paidRows = await db<{ paid: string }[]>`
    SELECT COALESCE(SUM(amount), 0)::text AS paid
    FROM fee_payments
    WHERE fee_account_id = ${feeAccountId} AND status = 'CONFIRMED'
  `;
  const confirmedPaymentsTotal = toNumber(paidRows[0]?.paid ?? 0);

  let adjustmentsTotal = 0;
  let reversalsTotal = 0;

  try {
    const adjRows = await db<{ adj: string }[]>`
      SELECT COALESCE(SUM(amount), 0)::text AS adj
      FROM fee_adjustments
      WHERE fee_account_id = ${feeAccountId}
    `;
    adjustmentsTotal = toNumber(adjRows[0]?.adj ?? 0);

    const revRows = await db<{ rev: string }[]>`
      SELECT COALESCE(SUM(pr.reversal_amount), 0)::text AS rev
      FROM payment_reversals pr
      JOIN fee_payments fp ON fp.id = pr.payment_id
      WHERE fp.fee_account_id = ${feeAccountId}
    `;
    reversalsTotal = toNumber(revRows[0]?.rev ?? 0);
  } catch {
    // Graceful compatibility if migration 0008 has not been applied yet
    adjustmentsTotal = 0;
    reversalsTotal = 0;
  }

  return computeLedgerBalance({
    assignedFees,
    adjustmentsTotal,
    confirmedPaymentsTotal,
    reversalsTotal,
  });
}
