import Link from "next/link";
import { Wallet, Printer } from "lucide-react";
import { requireRole } from "@/lib/auth/session";
import { getSql, toIsoStringSafe, toNumber } from "@/lib/db";
import { computeLedgerBalance } from "@/lib/finance";
import { formatCurrencyINR } from "@/lib/utils";
import { Badge, Card, EmptyState, PageHeader } from "@/components/ui/primitives";

export default async function ParentFeesPage() {
  const user = await requireRole("PARENT");
  const sql = getSql();

  const accounts = await sql<
    {
      account_id: string;
      student_user_id: string;
      student_name: string;
      student_code: string;
      academic_year: string;
      total_fees: string;
      paid_fees: string;
    }[]
  >`
    SELECT fa.id AS account_id, fa.student_user_id, u.full_name AS student_name,
           sp.student_code, fa.academic_year, fa.total_fees::text,
           COALESCE((
             SELECT SUM(fp.amount) FROM fee_payments fp
             WHERE fp.fee_account_id = fa.id AND fp.status = 'CONFIRMED'
           ), 0)::text AS paid_fees
    FROM parent_student_links l
    JOIN fee_accounts fa ON fa.student_user_id = l.student_user_id
    JOIN users u ON u.id = l.student_user_id
    JOIN student_profiles sp ON sp.user_id = u.id
    WHERE l.parent_user_id = ${user.id} AND l.is_verified = TRUE
    ORDER BY u.full_name ASC, fa.academic_year DESC
  `;

  const payments = await sql<
    {
      id: string;
      fee_account_id: string;
      amount: string;
      description: string;
      payment_method: string;
      status: string;
      paid_at: Date | string;
    }[]
  >`
    SELECT fp.id, fp.fee_account_id, fp.amount::text, fp.description,
           fp.payment_method, fp.status, fp.paid_at
    FROM fee_payments fp
    JOIN fee_accounts fa ON fa.id = fp.fee_account_id
    JOIN parent_student_links l
      ON l.student_user_id = fa.student_user_id
     AND l.parent_user_id = ${user.id}
     AND l.is_verified = TRUE
    ORDER BY fp.paid_at DESC
    LIMIT 50
  `;

  return (
    <div className="space-y-6">
      <PageHeader
        title="Fees & Receipts"
        subtitle="Authorized fee summaries and payment receipts for your verified linked children."
      />

      {accounts.length === 0 ? (
        <Card className="p-6">
          <EmptyState
            icon={<Wallet className="h-6 w-6" />}
            title="No fee accounts yet"
            description="Fee accounts assigned to your linked children will appear here."
          />
        </Card>
      ) : (
        <div className="space-y-5">
          {accounts.map((acc) => {
            const bal = computeLedgerBalance({
              assignedFees: toNumber(acc.total_fees),
              adjustmentsTotal: 0,
              confirmedPaymentsTotal: toNumber(acc.paid_fees),
              reversalsTotal: 0,
            });
            const accPayments = payments.filter((p) => p.fee_account_id === acc.account_id);

            return (
              <Card key={acc.account_id} className="p-6 space-y-4">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div>
                    <h2 className="text-base font-extrabold text-[#0B1B5B]">{acc.student_name}</h2>
                    <p className="font-mono text-xs text-[#64748B]">
                      {acc.student_code} • {acc.academic_year}
                    </p>
                  </div>
                  <Badge variant={bal.remainingBalance === 0 ? "success" : "warning"}>
                    {bal.remainingBalance === 0 ? "PAID" : "PENDING"}
                  </Badge>
                </div>

                <div className="grid grid-cols-3 gap-3 text-center text-xs">
                  <div className="rounded-xl bg-[#F8FAFC] p-3 border border-[#E2E8F0]">
                    <p className="text-[#64748B]">Assigned</p>
                    <p className="text-sm font-extrabold text-[#0B1B5B]">
                      {formatCurrencyINR(bal.assignedFees, "en")}
                    </p>
                  </div>
                  <div className="rounded-xl bg-[#ECFDF5] p-3 border border-[#059669]/25">
                    <p className="text-[#065F46]">Paid</p>
                    <p className="text-sm font-extrabold text-[#059669]">
                      {formatCurrencyINR(bal.confirmedPaymentsTotal, "en")}
                    </p>
                  </div>
                  <div className="rounded-xl bg-[#FFFBEB] p-3 border border-[#F4B400]/40">
                    <p className="text-[#92400E]">Remaining</p>
                    <p className="text-sm font-extrabold text-[#B45309]">
                      {formatCurrencyINR(bal.remainingBalance, "en")}
                    </p>
                  </div>
                </div>

                {accPayments.length > 0 && (
                  <div className="divide-y divide-[#E2E8F0] border-t border-[#E2E8F0] pt-2">
                    {accPayments.map((p) => (
                      <div key={p.id} className="flex flex-wrap items-center justify-between gap-2 py-2.5 text-xs">
                        <div>
                          <p className="font-semibold text-[#0F172A]">{p.description}</p>
                          <p className="text-[#64748B]">
                            {toIsoStringSafe(p.paid_at).slice(0, 10)} • {p.payment_method} • {p.status}
                          </p>
                        </div>
                        <div className="flex items-center gap-3">
                          <span className="font-bold text-[#0B1B5B]">
                            {formatCurrencyINR(toNumber(p.amount), "en")}
                          </span>
                          <Link
                            href={`/receipts/${p.id}`}
                            className="inline-flex min-h-[34px] items-center gap-1 rounded-lg border border-[#CBD5E1] px-2.5 font-semibold text-[#0B1B5B] hover:bg-[#E0E7FF]/40"
                          >
                            <Printer className="h-3.5 w-3.5" aria-hidden="true" />
                            <span>Receipt</span>
                          </Link>
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </Card>
            );
          })}
        </div>
      )}
    </div>
  );
}
