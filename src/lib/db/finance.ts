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
 *
 * Migrations 0008 and 0009 are verified live. Database errors propagate directly
 * to the caller / transaction boundary so PostgreSQL never continues inside an
 * aborted transaction (25P02).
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

  const adjRows = await db<{ adj: string }[]>`
    SELECT COALESCE(SUM(amount), 0)::text AS adj
    FROM fee_adjustments
    WHERE fee_account_id = ${feeAccountId}
  `;
  const adjustmentsTotal = toNumber(adjRows[0]?.adj ?? 0);

  const revRows = await db<{ rev: string }[]>`
    SELECT COALESCE(SUM(pr.reversal_amount), 0)::text AS rev
    FROM payment_reversals pr
    JOIN fee_payments fp ON fp.id = pr.payment_id
    WHERE fp.fee_account_id = ${feeAccountId}
  `;
  const reversalsTotal = toNumber(revRows[0]?.rev ?? 0);

  return computeLedgerBalance({
    assignedFees,
    adjustmentsTotal,
    confirmedPaymentsTotal,
    reversalsTotal,
  });
}
