"use client";

import React from "react";
import { Wallet } from "lucide-react";
import type { FeePaymentItem, FeeSummary } from "@/lib/types";
import { useI18n } from "@/components/providers/I18nProvider";
import { formatCurrencyINR, formatDate } from "@/lib/utils";
import { Badge, Card, EmptyState, PageHeader, ProgressBar } from "@/components/ui/primitives";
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
    <div>
      <PageHeader
        title={t.student.feesTitle}
        subtitle={t.student.feesSubtitle}
        badge={<Badge variant={statusVariant}>{statusLabel}</Badge>}
      />

      <div className="grid grid-cols-1 gap-4 sm:grid-cols-3 mb-6">
        <Card>
          <p className="text-xs font-medium text-[#64748B]">{t.student.totalFees}</p>
          <p className="mt-1.5 text-2xl font-bold text-[#0B1B5B]">
            <AnimatedNumber value={feeSummary.totalFees} locale={locale} formatter={(v) => formatCurrencyINR(v, locale)} />
          </p>
        </Card>
        <Card className="border-[#A7F3D0] bg-[#ECFDF5]/60">
          <p className="text-xs font-medium text-[#065F46]">{t.student.paidFees}</p>
          <p className="mt-1.5 text-2xl font-bold text-[#047857]">
            <AnimatedNumber value={feeSummary.paidFees} locale={locale} formatter={(v) => formatCurrencyINR(v, locale)} />
          </p>
        </Card>
        <Card className="border-[#FDE68A] bg-[#FFFBEB]/70">
          <p className="text-xs font-medium text-[#92400E]">{t.student.remainingFees}</p>
          <p className="mt-1.5 text-2xl font-bold text-[#B45309]">
            <AnimatedNumber value={feeSummary.remainingFees} locale={locale} formatter={(v) => formatCurrencyINR(v, locale)} />
          </p>
        </Card>
      </div>

      <Card className="mb-6">
        <div className="mb-2 flex items-center justify-between text-xs font-semibold">
          <span className="text-[#0B1B5B]">{t.student.feeProgress}</span>
          <span className="text-[#475569]">{feeSummary.progressPercent}%</span>
        </div>
        <ProgressBar value={feeSummary.progressPercent} tone="gold" />
        {feeSummary.overpaidAmount > 0 && (
          <p className="mt-2 text-xs font-semibold text-[#6D28D9]">
            {t.p2.fees.overpaidNote}: {formatCurrencyINR(feeSummary.overpaidAmount, locale)}
          </p>
        )}
        <p className="mt-3 text-xs text-[#64748B]">{t.student.feeNote}</p>
      </Card>

      <Card className="p-0 overflow-hidden">
        <div className="border-b border-[#E2E8F0] px-5 py-4">
          <h2 className="text-base font-bold text-[#0B1B5B]">{t.student.paymentHistory}</h2>
        </div>
        {payments.length === 0 ? (
          <div className="p-6">
            <EmptyState
              icon={<Wallet className="h-5 w-5" />}
              title={t.student.noPaymentsTitle}
              description={t.student.noPaymentsBody}
            />
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead className="border-b border-[#E2E8F0] bg-[#F8FAFC] text-[#475569]">
                <tr>
                  <th className="px-4 py-3 font-semibold">{t.common.date}</th>
                  <th className="px-4 py-3 font-semibold">{t.common.description}</th>
                  <th className="px-4 py-3 font-semibold">{t.p2.fees.method}</th>
                  <th className="px-4 py-3 font-semibold">{t.common.status}</th>
                  <th className="px-4 py-3 font-semibold text-right">{t.p2.fees.amount}</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#E2E8F0]">
                {payments.map((p) => (
                  <tr key={p.id}>
                    <td className="px-4 py-3 whitespace-nowrap">{formatDate(p.paidAt, locale)}</td>
                    <td className="px-4 py-3 font-medium">
                      {p.description}
                      {p.referenceNo && (
                        <span className="block text-[10px] text-[#64748B]">Ref: {p.referenceNo}</span>
                      )}
                    </td>
                    <td className="px-4 py-3 whitespace-nowrap">{t.p2.fees.methods[p.paymentMethod]}</td>
                    <td className="px-4 py-3 whitespace-nowrap">
                      <Badge variant={p.status === "CONFIRMED" ? "success" : "neutral"}>
                        {t.p2.fees.statuses[p.status]}
                      </Badge>
                    </td>
                    <td className="px-4 py-3 text-right font-bold text-[#0B1B5B] whitespace-nowrap">
                      {formatCurrencyINR(p.amount, locale)}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </Card>
    </div>
  );
}
