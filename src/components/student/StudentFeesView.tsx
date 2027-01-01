"use client";

import React, { useMemo, useState } from "react";
import Link from "next/link";
import { Printer, Wallet, CheckCircle2, Clock, Sparkles } from "lucide-react";
import type { FeePaymentItem, FeeSummary } from "@/lib/types";
import { useI18n } from "@/components/providers/I18nProvider";
import { formatCurrencyINR, formatDate } from "@/lib/utils";
import { SortableHeader, cycleSortState, type SortState } from "@/components/ui/SortableHeader";
import { sortRows } from "@/lib/table-sort";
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
  const inst = feeSummary.installmentState ?? null;
  type SPaySortKey = "paidAt" | "description" | "paymentMethod" | "status" | "amount";
  const DEFAULT_SPAY_SORT: SortState<SPaySortKey> = { key: "paidAt", dir: "desc" };
  const [sort, setSort] = useState<SortState<SPaySortKey>>(DEFAULT_SPAY_SORT);
  const sortedPayments = useMemo(
    () =>
      sortRows(payments, sort, {
        paidAt: { type: "date", get: (p) => p.paidAt },
        description: { type: "text", get: (p) => p.description },
        paymentMethod: { type: "text", get: (p) => p.paymentMethod },
        status: { type: "text", get: (p) => p.status },
        amount: { type: "number", get: (p) => p.amount },
      }),
    [payments, sort]
  );
  const handleSort = (key: SPaySortKey) =>
    setSort((prev) => cycleSortState(prev, key, DEFAULT_SPAY_SORT));

  const statusLabel =
    feeSummary.status === "PAID"
      ? t.student.feeStatusPaid
      : feeSummary.status === "FIRST_INSTALLMENT_PAID"
      ? t.installmentFees.statusFirstPaid
      : feeSummary.status === "SECOND_INSTALLMENT_PAID"
      ? t.installmentFees.statusSecondPaid
      : feeSummary.status === "OVERPAID"
      ? t.p2.fees.overpaid
      : feeSummary.status === "PARTIAL" || feeSummary.status === "PARTIALLY_PAID"
      ? t.student.feeStatusPartial
      : feeSummary.status === "UNPAID"
      ? t.student.feeStatusUnpaid
      : t.student.feeStatusNotSet;

  const statusVariant =
    feeSummary.status === "PAID"
      ? "success"
      : feeSummary.status === "FIRST_INSTALLMENT_PAID" ||
        feeSummary.status === "SECOND_INSTALLMENT_PAID"
      ? "indigo"
      : feeSummary.status === "OVERPAID"
      ? "purple"
      : feeSummary.status === "PARTIAL" || feeSummary.status === "PARTIALLY_PAID"
      ? "warning"
      : feeSummary.status === "UNPAID"
      ? "danger"
      : "neutral";

  const paymentPlanBadge = (p: FeePaymentItem) => {
    if (p.paymentPlanType === "FULL_PAYMENT") {
      return <Badge variant="success">{t.installmentFees.fullPaymentMode}</Badge>;
    }
    if (p.paymentPlanType === "INSTALLMENT") {
      return (
        <Badge variant="indigo">
          {p.installmentNumber === 1
            ? t.installmentFees.firstInstallment
            : t.installmentFees.secondInstallment}
        </Badge>
      );
    }
    return null;
  };

  return (
    <div className="space-y-6">
      <PageHeader
        title={t.student.feesTitle}
        subtitle={t.student.feesSubtitle}
        badge={<Badge variant={statusVariant}>{statusLabel}</Badge>}
      />

      {/* Editorial Royal Indigo Fee Summary Hero */}
      <div className="relative overflow-hidden rounded-3xl bg-svc-gradient-deep p-5 text-white shadow-[0_18px_40px_-16px_rgba(11,27,91,0.45)] sm:p-7 animate-svc-enter">
        <span
          className="pointer-events-none absolute inset-x-0 top-0 h-[2px] bg-gradient-to-r from-transparent via-[#F4B400]/80 to-transparent"
          aria-hidden="true"
        />
        <div
          className="svc-glow-gold pointer-events-none absolute -right-14 -top-14 h-56 w-56 rounded-full opacity-55"
          aria-hidden="true"
        />
        <div className="relative z-10 space-y-5">
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
            <div className="rounded-2xl border border-white/14 bg-white/9 p-4">
              <div className="flex items-center justify-between gap-2">
                <p className="text-[11px] font-bold uppercase tracking-wider text-[#FDE68A]">
                  {t.student.totalFees}
                </p>
                <Wallet className="h-4 w-4 text-[#F4B400]" aria-hidden="true" />
              </div>
              <p className="mt-1.5 text-2xl font-black text-white svc-num">
                <AnimatedNumber
                  value={feeSummary.totalFees}
                  locale={locale}
                  formatter={(v) => formatCurrencyINR(v, locale)}
                />
              </p>
            </div>

            <div className="rounded-2xl border border-[#34D399]/35 bg-[#059669]/18 p-4">
              <div className="flex items-center justify-between gap-2">
                <p className="text-[11px] font-bold uppercase tracking-wider text-[#A7F3D0]">
                  {t.student.paidFees}
                </p>
                <CheckCircle2 className="h-4 w-4 text-[#6EE7B7]" aria-hidden="true" />
              </div>
              <p className="mt-1.5 text-2xl font-black text-white svc-num">
                <AnimatedNumber
                  value={feeSummary.paidFees}
                  locale={locale}
                  formatter={(v) => formatCurrencyINR(v, locale)}
                />
              </p>
            </div>

            <div className="rounded-2xl border border-[#F4B400]/40 bg-[#F4B400]/16 p-4">
              <div className="flex items-center justify-between gap-2">
                <p className="text-[11px] font-bold uppercase tracking-wider text-[#FDE68A]">
                  {t.student.remainingFees}
                </p>
                <Clock className="h-4 w-4 text-[#FDE68A]" aria-hidden="true" />
              </div>
              <p className="mt-1.5 text-2xl font-black text-white svc-num">
                <AnimatedNumber
                  value={feeSummary.remainingFees}
                  locale={locale}
                  formatter={(v) => formatCurrencyINR(v, locale)}
                />
              </p>
            </div>
          </div>

          <div className="space-y-2">
            <div className="flex items-center justify-between text-xs font-bold">
              <span className="text-[#E0E7FF]">{t.student.feeProgress}</span>
              <span className="text-[#FDE68A] svc-num">{feeSummary.progressPercent}%</span>
            </div>
            <ProgressBar value={feeSummary.progressPercent} tone="gold" className="h-3" />
            {feeSummary.overpaidAmount > 0 && (
              <p className="text-xs font-semibold text-[#FDE68A]">
                {t.p2.fees.overpaidNote}: {formatCurrencyINR(feeSummary.overpaidAmount, locale)}
              </p>
            )}
            <p className="text-[11px] text-[#CBD5E1]">{t.student.feeNote}</p>
          </div>
        </div>
      </div>

      {/* Installment & Discounted Full-Payment Breakdown (read-only) */}
      {inst && (
        <Card accent="gold" className="space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <h2 className="text-base font-extrabold text-[#0B1B5B]">
                {t.installmentFees.installmentBreakdown}
              </h2>
              <p className="text-xs text-[#64748B]">
                {inst.branch ?? "GOPIPURA"} • {inst.academicCategory} • Class {inst.classLabel}
              </p>
            </div>
            <Badge
              variant={
                inst.effectivePlanMode === "FULL_PAYMENT"
                  ? "success"
                  : inst.effectivePlanMode === "INSTALLMENT"
                  ? "indigo"
                  : "neutral"
              }
            >
              {inst.effectivePlanMode === "FULL_PAYMENT"
                ? t.installmentFees.fullPaymentMode
                : inst.effectivePlanMode === "INSTALLMENT"
                ? t.installmentFees.installmentMode
                : t.installmentFees.planNotSelected}
            </Badge>
          </div>

          <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
            <div className="rounded-xl border border-[#E2E8F0] bg-[#F8FAFC] p-4 space-y-1.5">
              <div className="flex items-center justify-between gap-2">
                <p className="text-xs font-bold text-[#0B1B5B]">
                  {t.installmentFees.firstInstallment}
                </p>
                <Badge
                  variant={
                    inst.firstInstallmentStatus === "PAID"
                      ? "success"
                      : inst.firstInstallmentStatus === "PARTIAL"
                      ? "warning"
                      : "neutral"
                  }
                >
                  {inst.firstInstallmentStatus}
                </Badge>
              </div>
              <p className="text-lg font-extrabold text-[#0F172A] tabular-nums">
                {formatCurrencyINR(inst.firstInstallmentAmount, locale)}
              </p>
              <p className="text-[11px] text-[#64748B] tabular-nums">
                {t.installmentFees.paidLabel}:{" "}
                <span className="font-semibold text-[#047857]">
                  {formatCurrencyINR(inst.firstInstallmentPaid, locale)}
                </span>{" "}
                • {t.installmentFees.remainingLabel}:{" "}
                <span className="font-semibold text-[#B45309]">
                  {formatCurrencyINR(inst.firstInstallmentRemaining, locale)}
                </span>
              </p>
            </div>

            <div className="rounded-xl border border-[#E2E8F0] bg-[#F8FAFC] p-4 space-y-1.5">
              <div className="flex items-center justify-between gap-2">
                <p className="text-xs font-bold text-[#0B1B5B]">
                  {t.installmentFees.secondInstallment}
                </p>
                <Badge
                  variant={
                    inst.secondInstallmentStatus === "PAID"
                      ? "success"
                      : inst.secondInstallmentStatus === "PARTIAL"
                      ? "warning"
                      : "neutral"
                  }
                >
                  {inst.secondInstallmentStatus}
                </Badge>
              </div>
              <p className="text-lg font-extrabold text-[#0F172A] tabular-nums">
                {formatCurrencyINR(inst.secondInstallmentAmount, locale)}
              </p>
              <p className="text-[11px] text-[#64748B] tabular-nums">
                {t.installmentFees.paidLabel}:{" "}
                <span className="font-semibold text-[#047857]">
                  {formatCurrencyINR(inst.secondInstallmentPaid, locale)}
                </span>{" "}
                • {t.installmentFees.remainingLabel}:{" "}
                <span className="font-semibold text-[#B45309]">
                  {formatCurrencyINR(inst.secondInstallmentRemaining, locale)}
                </span>
              </p>
            </div>

            <div className="rounded-xl border border-[#059669]/30 bg-gradient-to-br from-[#ECFDF5] to-white p-4 space-y-1.5">
              <div className="flex items-center gap-1.5 text-xs font-bold text-[#065F46]">
                <Sparkles className="h-3.5 w-3.5" aria-hidden="true" />
                <span>{t.installmentFees.discountedFullFee}</span>
              </div>
              <p className="text-lg font-extrabold text-[#047857] tabular-nums">
                {formatCurrencyINR(inst.fullPaymentDiscountAmount, locale)}
              </p>
              <p className="text-[11px] text-[#065F46] tabular-nums">
                {t.installmentFees.normalTotal}:{" "}
                {formatCurrencyINR(inst.installmentTotalAmount, locale)} •{" "}
                {t.installmentFees.saveDiscount}{" "}
                {formatCurrencyINR(inst.discountSavings, locale)}
              </p>
            </div>
          </div>
        </Card>
      )}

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
                    <div className="mt-1.5 flex flex-wrap gap-1.5">{paymentPlanBadge(p)}</div>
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
                  <SortableHeader label={t.common.date} sortKey="paidAt" sort={sort} onSort={handleSort} className="px-4 py-3.5" />
                  <SortableHeader label={t.common.description} sortKey="description" sort={sort} onSort={handleSort} className="px-4 py-3.5" />
                  <th scope="col" className="px-4 py-3.5 font-bold">{t.installmentFees.paymentMode}</th>
                  <SortableHeader label={t.p2.fees.method} sortKey="paymentMethod" sort={sort} onSort={handleSort} className="px-4 py-3.5" />
                  <SortableHeader label={t.common.status} sortKey="status" sort={sort} onSort={handleSort} className="px-4 py-3.5" />
                  <SortableHeader label={t.p2.fees.amount} sortKey="amount" sort={sort} onSort={handleSort} align="right" className="px-4 py-3.5" />
                  <th scope="col" className="px-4 py-3.5 font-bold text-right">{t.installmentFees.receiptPrefix}</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#E2E8F0]">
                {sortedPayments.map((p) => (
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
                    <td className="px-4 py-3.5 whitespace-nowrap">
                      {paymentPlanBadge(p) ?? <span className="text-[#94A3B8]">—</span>}
                    </td>
                    <td className="px-4 py-3.5 whitespace-nowrap">
                      {t.p2.fees.methods[p.paymentMethod]}
                    </td>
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
