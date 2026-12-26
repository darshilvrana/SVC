import Link from "next/link";
import { Wallet, Printer, CheckCircle2, Clock, Sparkles } from "lucide-react";
import { getRequestLocale, requireRole } from "@/lib/auth/session";
import { getSql, toIsoStringSafe, toNumber } from "@/lib/db";
import { getAuthoritativeAccountBalance } from "@/lib/db/finance";
import { getInstallmentAccountState } from "@/lib/db/installment-fees";
import { getDictionary } from "@/lib/i18n";
import { formatCurrencyINR } from "@/lib/utils";
import { Badge, Card, EmptyState, PageHeader, ProgressBar } from "@/components/ui/primitives";

export default async function ParentFeesPage() {
  const [user, locale] = await Promise.all([requireRole("PARENT"), getRequestLocale()]);
  const t = getDictionary(locale);
  const sql = getSql();

  const accounts = await sql<
    {
      account_id: string;
      student_user_id: string;
      student_name: string;
      student_code: string;
      academic_year: string;
      installment_total_amount: string | null;
    }[]
  >`
    SELECT fa.id AS account_id, fa.student_user_id, u.full_name AS student_name,
           sp.student_code, fa.academic_year, fa.installment_total_amount::text
    FROM parent_student_links l
    JOIN fee_accounts fa ON fa.student_user_id = l.student_user_id
    JOIN users u ON u.id = l.student_user_id
    JOIN student_profiles sp ON sp.user_id = u.id
    WHERE l.parent_user_id = ${user.id} AND l.is_verified = TRUE
    ORDER BY u.full_name ASC, fa.academic_year DESC
  `;

  const balances = new Map<string, Awaited<ReturnType<typeof getAuthoritativeAccountBalance>>>();
  const installmentStates = new Map<
    string,
    Awaited<ReturnType<typeof getInstallmentAccountState>>
  >();

  for (const acc of accounts) {
    const [bal, inst] = await Promise.all([
      getAuthoritativeAccountBalance(sql, acc.account_id),
      acc.installment_total_amount !== null
        ? getInstallmentAccountState(sql, acc.account_id)
        : Promise.resolve(null),
    ]);
    balances.set(acc.account_id, bal);
    installmentStates.set(acc.account_id, inst);
  }

  const payments = await sql<
    {
      id: string;
      fee_account_id: string;
      amount: string;
      description: string;
      payment_method: string;
      status: string;
      paid_at: Date | string;
      payment_plan_type: "INSTALLMENT" | "FULL_PAYMENT" | null;
      installment_number: number | null;
    }[]
  >`
    SELECT fp.id, fp.fee_account_id, fp.amount::text, fp.description,
           fp.payment_method, fp.status, fp.paid_at,
           fp.payment_plan_type, fp.installment_number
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
        title={t.print.parentFeesTitle}
        subtitle={t.print.parentFeesSubtitle}
      />

      {accounts.length === 0 ? (
        <EmptyState
          icon={<Wallet className="h-6 w-6" />}
          title="No Fee Accounts Yet"
          description="Fee accounts assigned to your linked children will appear here."
        />
      ) : (
        <div className="space-y-5">
          {accounts.map((acc) => {
            const bal = balances.get(acc.account_id)!;
            const inst = installmentStates.get(acc.account_id) ?? null;
            const accPayments = payments.filter((p) => p.fee_account_id === acc.account_id);

            const totalPayable = inst ? inst.totalPayable : bal.assignedFees;
            const totalPaid = inst ? inst.totalPaid : bal.confirmedPaymentsTotal;
            const remaining = inst ? inst.remainingBalance : bal.remainingBalance;
            const netDue = Math.max(
              0,
              inst ? inst.totalPayable : bal.assignedFees + bal.adjustmentsTotal + bal.reversalsTotal
            );
            const pct = inst
              ? inst.progressPercent
              : netDue > 0
              ? Math.min(100, Math.round((bal.confirmedPaymentsTotal / netDue) * 100))
              : 0;

            const badgeLabel = inst
              ? inst.status === "PAID"
                ? t.installmentFees.statusPaid
                : inst.status === "FIRST_INSTALLMENT_PAID"
                ? t.installmentFees.statusFirstPaid
                : inst.status === "SECOND_INSTALLMENT_PAID"
                ? t.installmentFees.statusSecondPaid
                : inst.status === "PARTIALLY_PAID"
                ? t.installmentFees.statusPartiallyPaid
                : t.installmentFees.statusUnpaid
              : remaining === 0
              ? "PAID"
              : "PENDING";

            const badgeVariant =
              remaining === 0 && totalPayable > 0
                ? "success"
                : inst?.status === "FIRST_INSTALLMENT_PAID" ||
                  inst?.status === "SECOND_INSTALLMENT_PAID"
                ? "indigo"
                : "warning";

            return (
              <Card key={acc.account_id} accent="gold" className="p-5 sm:p-6 space-y-5">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div>
                    <h2 className="text-lg font-extrabold text-[#0B1B5B]">{acc.student_name}</h2>
                    <p className="font-mono text-xs text-[#64748B]">
                      {acc.student_code} • {acc.academic_year}
                      {inst?.classLabel ? ` • ${inst.academicCategory} ${inst.classLabel}` : ""}
                    </p>
                  </div>
                  <Badge variant={badgeVariant}>{badgeLabel}</Badge>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 text-xs">
                  <div className="rounded-xl bg-[#F8FAFC] p-3.5 border border-[#E2E8F0] flex items-center justify-between">
                    <div>
                      <p className="text-[#64748B] font-semibold">Assigned</p>
                      <p className="mt-1 text-base font-extrabold text-[#0B1B5B] tabular-nums">
                        {formatCurrencyINR(totalPayable, locale)}
                      </p>
                    </div>
                    <Wallet className="h-5 w-5 text-[#0B1B5B]/40" aria-hidden="true" />
                  </div>
                  <div className="rounded-xl bg-gradient-to-br from-[#ECFDF5] to-white p-3.5 border border-[#059669]/25 flex items-center justify-between">
                    <div>
                      <p className="text-[#065F46] font-semibold">Paid</p>
                      <p className="mt-1 text-base font-extrabold text-[#059669] tabular-nums">
                        {formatCurrencyINR(totalPaid, locale)}
                      </p>
                    </div>
                    <CheckCircle2 className="h-5 w-5 text-[#059669]/60" aria-hidden="true" />
                  </div>
                  <div className="rounded-xl bg-gradient-to-br from-[#FFFBEB] to-white p-3.5 border border-[#F4B400]/40 flex items-center justify-between">
                    <div>
                      <p className="text-[#92400E] font-semibold">Remaining</p>
                      <p className="mt-1 text-base font-extrabold text-[#B45309] tabular-nums">
                        {formatCurrencyINR(remaining, locale)}
                      </p>
                    </div>
                    <Clock className="h-5 w-5 text-[#D97706]/60" aria-hidden="true" />
                  </div>
                </div>

                {inst && (
                  <div className="grid grid-cols-1 gap-3 sm:grid-cols-3 text-xs">
                    <div className="rounded-xl border border-[#E2E8F0] bg-[#F8FAFC] p-3">
                      <p className="font-bold text-[#0B1B5B]">{t.installmentFees.firstInstallment}</p>
                      <p className="mt-1 font-extrabold tabular-nums">
                        {formatCurrencyINR(inst.firstInstallmentAmount, locale)}
                      </p>
                      <p className="text-[11px] text-[#64748B] tabular-nums">
                        {t.installmentFees.paidLabel}:{" "}
                        {formatCurrencyINR(inst.firstInstallmentPaid, locale)} •{" "}
                        {t.installmentFees.remainingLabel}:{" "}
                        {formatCurrencyINR(inst.firstInstallmentRemaining, locale)}
                      </p>
                    </div>
                    <div className="rounded-xl border border-[#E2E8F0] bg-[#F8FAFC] p-3">
                      <p className="font-bold text-[#0B1B5B]">{t.installmentFees.secondInstallment}</p>
                      <p className="mt-1 font-extrabold tabular-nums">
                        {formatCurrencyINR(inst.secondInstallmentAmount, locale)}
                      </p>
                      <p className="text-[11px] text-[#64748B] tabular-nums">
                        {t.installmentFees.paidLabel}:{" "}
                        {formatCurrencyINR(inst.secondInstallmentPaid, locale)} •{" "}
                        {t.installmentFees.remainingLabel}:{" "}
                        {formatCurrencyINR(inst.secondInstallmentRemaining, locale)}
                      </p>
                    </div>
                    <div className="rounded-xl border border-[#059669]/30 bg-[#ECFDF5]/60 p-3">
                      <div className="flex items-center gap-1 font-bold text-[#065F46]">
                        <Sparkles className="h-3.5 w-3.5" aria-hidden="true" />
                        <span>{t.installmentFees.discountedFullFee}</span>
                      </div>
                      <p className="mt-1 font-extrabold text-[#047857] tabular-nums">
                        {formatCurrencyINR(inst.fullPaymentDiscountAmount, locale)}
                      </p>
                      <p className="text-[11px] text-[#065F46] tabular-nums">
                        {t.installmentFees.saveDiscount}{" "}
                        {formatCurrencyINR(inst.discountSavings, locale)}
                      </p>
                    </div>
                  </div>
                )}

                <div className="space-y-1.5">
                  <div className="flex items-center justify-between text-xs font-bold text-[#475569]">
                    <span>Payment Progress</span>
                    <span className="tabular-nums">{pct}%</span>
                  </div>
                  <ProgressBar value={pct} tone="gold" />
                  {(bal.adjustmentsTotal !== 0 || bal.reversalsTotal !== 0) && (
                    <p className="text-[11px] text-[#64748B]">
                      {bal.adjustmentsTotal !== 0
                        ? `Adjustments: ${formatCurrencyINR(bal.adjustmentsTotal, locale)} `
                        : ""}
                      {bal.reversalsTotal !== 0
                        ? `• Reversals: ${formatCurrencyINR(bal.reversalsTotal, locale)}`
                        : ""}
                    </p>
                  )}
                </div>

                {accPayments.length > 0 && (
                  <div className="divide-y divide-[#E2E8F0] border-t border-[#E2E8F0] pt-2">
                    {accPayments.map((p) => (
                      <div key={p.id} className="flex flex-wrap items-center justify-between gap-2 py-3 text-xs">
                        <div className="min-w-0">
                          <p className="font-bold text-[#0F172A] truncate">{p.description}</p>
                          <p className="text-[#64748B]">
                            {toIsoStringSafe(p.paid_at).slice(0, 10)} • {p.payment_method} • {p.status}
                          </p>
                          {p.payment_plan_type && (
                            <div className="mt-1">
                              <Badge variant={p.payment_plan_type === "FULL_PAYMENT" ? "success" : "indigo"}>
                                {p.payment_plan_type === "FULL_PAYMENT"
                                  ? t.installmentFees.fullPaymentMode
                                  : p.installment_number === 1
                                  ? t.installmentFees.firstInstallment
                                  : t.installmentFees.secondInstallment}
                              </Badge>
                            </div>
                          )}
                        </div>
                        <div className="flex items-center gap-3 shrink-0">
                          <span className="text-sm font-extrabold text-[#0B1B5B] tabular-nums">
                            {formatCurrencyINR(toNumber(p.amount), locale)}
                          </span>
                          <Link
                            href={`/receipts/${p.id}`}
                            className="inline-flex min-h-[40px] items-center gap-1.5 rounded-xl border border-[#CBD5E1] bg-white px-3 font-bold text-[#0B1B5B] hover:bg-[#E0E7FF]/40 svc-focus"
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
