"use client";

import React from "react";
import Link from "next/link";
import { Printer, Wallet, CheckCircle2, Clock } from "lucide-react";
import type { FeePaymentItem, FeeSummary } from "@/lib/types";
import { useI18n } from "@/components/providers/I18nProvider";
import { formatCurrencyINR, formatDate } from "@/lib/utils";
import {
  Badge,
  Card,
  EmptyState,
  PageHeader,
  ProgressBar,
  TableShell,
} from "@/components/ui/primitives";
import { AnimatedNumber } from "@/components/animation/MotionPrimitives";

export function StudentFeesView({
  feeSummary,
  payments = [],
}: {
  feeSummary: FeeSummary;
  payments?: FeePaymentItem[];
}) {
  const { t, locale } = useI18n();

  const statusLabel =
    feeSummary.status === "PAID"
      ? t.student.feeStatusPaid
      : feeSummary.status === "OVERPAID"
      ? t.p2.fees.overpaid
      : feeSummary.status === "PARTIAL"
      ? t.student.feeStatusPartial
      : feeSummary.status === "UNPAID"
      ? t.student.feeStatusUnpaid
      : t.student.feeStatusNotSet;

  const statusVariant =
    feeSummary.status === "PAID"
      ? "success"
      : feeSummary.status === "OVERPAID"
      ? "purple"
      : feeSummary.status === "PARTIAL"
      ? "warning"
      : feeSummary.status === "UNPAID"
      ? "danger"
      : "neutral";

  return (
    <div className="space-y-6">
      <PageHeader
        title={t.student.feesTitle}
        subtitle={t.student.feesSubtitle}
        badge={<Badge variant={statusVariant}>{statusLabel}</Badge>}
      />

      <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
        <Card accent="indigo" className="flex items-start justify-between gap-3">
          <div>
            <p className="text-xs font-semibold uppercase tracking-wide text-[#64748B]">
              {t.student.totalFees}
            </p>
            <p className="mt-1.5 text-2xl font-extrabold text-[#0B1B5B] tabular-nums">
              <AnimatedNumber
                value={feeSummary.totalFees}
                locale={locale}
                formatter={(v) => formatCurrencyINR(v, locale)}
              />
            </p>
          </div>
          <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-[#E0E7FF] text-[#0B1B5B]">
            <Wallet className="h-5 w-5" aria-hidden="true" />
          </span>
        </Card>

        <Card className="border-t-2 border-t-[#059669] bg-gradient-to-br from-[#ECFDF5]/80 to-white flex items-start justify-between gap-3">
          <div>
            <p className="text-xs font-semibold uppercase tracking-wide text-[#065F46]">
              {t.student.paidFees}
            </p>
            <p className="mt-1.5 text-2xl font-extrabold text-[#047857] tabular-nums">
              <AnimatedNumber
                value={feeSummary.paidFees}
                locale={locale}
                formatter={(v) => formatCurrencyINR(v, locale)}
              />
            </p>
          </div>
          <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-[#D1FAE5] text-[#047857]">
            <CheckCircle2 className="h-5 w-5" aria-hidden="true" />
          </span>
        </Card>

        <Card accent="gold" className="bg-gradient-to-br from-[#FFFBEB]/80 to-white flex items-start justify-between gap-3">
          <div>
            <p className="text-xs font-semibold uppercase tracking-wide text-[#92400E]">
              {t.student.remainingFees}
            </p>
            <p className="mt-1.5 text-2xl font-extrabold text-[#B45309] tabular-nums">
              <AnimatedNumber
                value={feeSummary.remainingFees}
                locale={locale}
                formatter={(v) => formatCurrencyINR(v, locale)}
              />
            </p>
          </div>
          <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-[#FEF3C7] text-[#B45309]">
            <Clock className="h-5 w-5" aria-hidden="true" />
          </span>
        </Card>
      </div>

      <Card>
        <div className="mb-2.5 flex items-center justify-between text-xs font-bold">
          <span className="text-[#0B1B5B]">{t.student.feeProgress}</span>
          <span className="text-[#475569] tabular-nums">{feeSummary.progressPercent}%</span>
        </div>
        <ProgressBar value={feeSummary.progressPercent} tone="gold" />
        {feeSummary.overpaidAmount > 0 && (
          <p className="mt-2.5 text-xs font-semibold text-[#6D28D9]">
            {t.p2.fees.overpaidNote}: {formatCurrencyINR(feeSummary.overpaidAmount, locale)}
          </p>
        )}
        <p className="mt-3 text-xs text-[#64748B]">{t.student.feeNote}</p>
      </Card>

      {payments.length === 0 ? (
        <EmptyState
          icon={<Wallet className="h-6 w-6" />}
          title={t.student.noPaymentsTitle}
          description={t.student.noPaymentsBody}
        />
      ) : (
        <div className="space-y-3">
          <h2 className="text-base font-extrabold text-[#0B1B5B]">{t.student.paymentHistory}</h2>

          {/* Mobile Card Layout */}
          <div className="grid grid-cols-1 gap-3 md:hidden">
            {payments.map((p) => (
              <Card key={p.id} className="p-4 space-y-3">
                <div className="flex items-start justify-between gap-2">
                  <div className="min-w-0">
                    <p className="text-sm font-bold text-[#0F172A] truncate">{p.description}</p>
                    <p className="mt-0.5 text-xs text-[#64748B]">
                      {formatDate(p.paidAt, locale)} • {t.p2.fees.methods[p.paymentMethod]}
                    </p>
                  </div>
                  <Badge variant={p.status === "CONFIRMED" ? "success" : "neutral"}>
                    {t.p2.fees.statuses[p.status]}
                  </Badge>
                </div>
                {p.referenceNo && (
                  <p className="font-mono text-[11px] text-[#64748B]">Ref: {p.referenceNo}</p>
                )}
                <div className="flex items-center justify-between border-t border-[#E2E8F0] pt-3">
                  <span className="text-base font-extrabold text-[#0B1B5B] tabular-nums">
                    {formatCurrencyINR(p.amount, locale)}
                  </span>
                  {p.status === "CONFIRMED" && (
                    <Link
                      href={`/receipts/${p.id}`}
                      className="inline-flex min-h-[40px] items-center gap-1.5 rounded-xl border border-[#CBD5E1] bg-white px-3 text-xs font-bold text-[#0B1B5B] hover:bg-[#E0E7FF]/40 svc-focus"
                    >
                      <Printer className="h-3.5 w-3.5" aria-hidden="true" />
                      <span>{t.print.receiptTitle}</span>
                    </Link>
                  )}
                </div>
              </Card>
            ))}
          </div>

          {/* Desktop Table */}
          <TableShell className="hidden md:block">
            <table className="w-full text-left text-xs">
              <thead className="border-b border-[#E2E8F0] bg-[#F8FAFC] text-[#475569]">
                <tr>
                  <th className="px-4 py-3.5 font-bold">{t.common.date}</th>
                  <th className="px-4 py-3.5 font-bold">{t.common.description}</th>
                  <th className="px-4 py-3.5 font-bold">{t.p2.fees.method}</th>
                  <th className="px-4 py-3.5 font-bold">{t.common.status}</th>
                  <th className="px-4 py-3.5 font-bold text-right">{t.p2.fees.amount}</th>
                  <th className="px-4 py-3.5 font-bold text-right">Receipt</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#E2E8F0]">
                {payments.map((p) => (
                  <tr key={p.id} className="hover:bg-[#F8FAFC]/80 transition-colors">
                    <td className="px-4 py-3.5 whitespace-nowrap">{formatDate(p.paidAt, locale)}</td>
                    <td className="px-4 py-3.5 font-semibold text-[#0F172A]">
                      {p.description}
                      {p.referenceNo && (
                        <span className="block font-mono text-[10px] font-normal text-[#64748B]">
                          Ref: {p.referenceNo}
                        </span>
                      )}
                    </td>
                    <td className="px-4 py-3.5 whitespace-nowrap">{t.p2.fees.methods[p.paymentMethod]}</td>
                    <td className="px-4 py-3.5 whitespace-nowrap">
                      <Badge variant={p.status === "CONFIRMED" ? "success" : "neutral"}>
                        {t.p2.fees.statuses[p.status]}
                      </Badge>
                    </td>
                    <td className="px-4 py-3.5 text-right font-extrabold text-[#0B1B5B] whitespace-nowrap tabular-nums">
                      {formatCurrencyINR(p.amount, locale)}
                    </td>
                    <td className="px-4 py-3.5 text-right whitespace-nowrap">
                      {p.status === "CONFIRMED" ? (
                        <Link
                          href={`/receipts/${p.id}`}
                          className="inline-flex min-h-[34px] items-center gap-1 rounded-lg border border-[#CBD5E1] px-2.5 text-[11px] font-bold text-[#0B1B5B] hover:bg-[#E0E7FF]/40"
                        >
                          <Printer className="h-3.5 w-3.5" aria-hidden="true" />
                          <span>Print</span>
                        </Link>
                      ) : (
                        <span className="text-[#94A3B8]">—</span>
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </TableShell>
        </div>
      )}
    </div>
  );
}
