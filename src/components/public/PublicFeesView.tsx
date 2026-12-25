"use client";

import React from "react";
import Link from "next/link";
import { PhoneCall, Sparkles, GraduationCap, BookOpen } from "lucide-react";
import type { BranchFeeStructureItem } from "@/lib/fees/installment-fees";
import { useI18n } from "@/components/providers/I18nProvider";
import { formatCurrencyINR } from "@/lib/utils";
import { Badge, Card } from "@/components/ui/primitives";

export interface PublicFeeRow {
  courseId: string;
  courseNameEn: string;
  courseNameGu: string;
  courseNameHi: string;
  categoryNameEn: string;
  categoryNameGu: string;
  categoryNameHi: string;
  m3: number | null;
  m6: number | null;
  m12: number | null;
}

function InstallmentSection({
  title,
  icon,
  items,
  locale,
  labels,
}: {
  title: string;
  icon: React.ReactNode;
  items: BranchFeeStructureItem[];
  locale: "en" | "gu" | "hi";
  labels: {
    classCol: string;
    firstCol: string;
    secondCol: string;
    totalCol: string;
    fullCol: string;
    save: string;
  };
}) {
  if (items.length === 0) return null;

  return (
    <Card className="overflow-hidden p-0 border-[#0B1B5B]/15 shadow-sm">
      <div className="flex flex-wrap items-center justify-between gap-2 bg-gradient-to-r from-[#0B1B5B] via-[#132A7A] to-[#0B1B5B] px-5 py-3.5 text-white">
        <div className="flex items-center gap-2 text-sm font-bold">
          {icon}
          <span>{title}</span>
        </div>
        <span className="rounded-full bg-[#F4B400]/20 px-3 py-0.5 text-[11px] font-bold text-[#F4B400]">
          {items[0].branch} • {items[0].academicYear}
        </span>
      </div>

      {/* Mobile card layout */}
      <div className="divide-y divide-[#E2E8F0] md:hidden">
        {items.map((item) => {
          const savings = Math.max(0, item.totalAmount - item.fullPaymentAmount);
          const displayClass =
            item.academicCategory === "STANDARD" && /^\d+$/.test(item.classLabel)
              ? `Std ${item.classLabel}`
              : item.classLabel;

          return (
            <div key={item.id} className="p-4 space-y-2.5 bg-white">
              <div className="flex items-center justify-between gap-2">
                <span className="text-base font-extrabold text-[#0B1B5B]">{displayClass}</span>
                {savings > 0 && (
                  <Badge variant="success">
                    {labels.save} {formatCurrencyINR(savings, locale)}
                  </Badge>
                )}
              </div>
              <div className="grid grid-cols-2 gap-2 text-xs">
                <div className="rounded-lg bg-[#F8FAFC] p-2 border border-[#E2E8F0]">
                  <p className="text-[10px] font-semibold text-[#64748B]">{labels.firstCol}</p>
                  <p className="mt-0.5 font-bold text-[#0F172A] tabular-nums">
                    {formatCurrencyINR(item.firstInstallmentAmount, locale)}
                  </p>
                </div>
                <div className="rounded-lg bg-[#F8FAFC] p-2 border border-[#E2E8F0]">
                  <p className="text-[10px] font-semibold text-[#64748B]">{labels.secondCol}</p>
                  <p className="mt-0.5 font-bold text-[#0F172A] tabular-nums">
                    {formatCurrencyINR(item.secondInstallmentAmount, locale)}
                  </p>
                </div>
                <div className="rounded-lg bg-[#E0E7FF]/35 p-2 border border-[#C7D2FE]">
                  <p className="text-[10px] font-semibold text-[#3730A3]">{labels.totalCol}</p>
                  <p className="mt-0.5 font-extrabold text-[#0B1B5B] tabular-nums">
                    {formatCurrencyINR(item.totalAmount, locale)}
                  </p>
                </div>
                <div className="rounded-lg bg-[#ECFDF5] p-2 border border-[#A7F3D0]">
                  <p className="text-[10px] font-semibold text-[#065F46]">{labels.fullCol}</p>
                  <p className="mt-0.5 font-extrabold text-[#047857] tabular-nums">
                    {formatCurrencyINR(item.fullPaymentAmount, locale)}
                  </p>
                </div>
              </div>
            </div>
          );
        })}
      </div>

      {/* Desktop table layout */}
      <div className="hidden md:block overflow-x-auto">
        <table className="w-full text-left text-sm">
          <thead className="border-b border-[#E2E8F0] bg-[#F8FAFC] text-[11px] font-bold uppercase tracking-wider text-[#475569]">
            <tr>
              <th className="px-5 py-3.5">{labels.classCol}</th>
              <th className="px-5 py-3.5 text-right">{labels.firstCol}</th>
              <th className="px-5 py-3.5 text-right">{labels.secondCol}</th>
              <th className="px-5 py-3.5 text-right">{labels.totalCol}</th>
              <th className="px-5 py-3.5 text-right text-[#065F46]">{labels.fullCol}</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-[#E2E8F0]">
            {items.map((item) => {
              const savings = Math.max(0, item.totalAmount - item.fullPaymentAmount);
              const displayClass =
                item.academicCategory === "STANDARD" && /^\d+$/.test(item.classLabel)
                  ? `Standard ${item.classLabel}`
                  : item.classLabel;

              return (
                <tr key={item.id} className="hover:bg-[#F8FAFC] transition-colors">
                  <td className="px-5 py-3.5 font-bold text-[#0F172A]">{displayClass}</td>
                  <td className="px-5 py-3.5 text-right font-semibold text-[#334155] tabular-nums">
                    {formatCurrencyINR(item.firstInstallmentAmount, locale)}
                  </td>
                  <td className="px-5 py-3.5 text-right font-semibold text-[#334155] tabular-nums">
                    {formatCurrencyINR(item.secondInstallmentAmount, locale)}
                  </td>
                  <td className="px-5 py-3.5 text-right font-extrabold text-[#0B1B5B] tabular-nums">
                    {formatCurrencyINR(item.totalAmount, locale)}
                  </td>
                  <td className="px-5 py-3.5 text-right whitespace-nowrap tabular-nums">
                    <span className="inline-flex items-center gap-2">
                      <span className="font-extrabold text-[#047857]">
                        {formatCurrencyINR(item.fullPaymentAmount, locale)}
                      </span>
                      {savings > 0 && (
                        <span className="rounded-full bg-[#DCFCE7] px-2 py-0.5 text-[10px] font-bold text-[#166534]">
                          {labels.save} {formatCurrencyINR(savings, locale)}
                        </span>
                      )}
                    </span>
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>
    </Card>
  );
}

export function PublicFeesView({
  rows,
  branchFees = [],
}: {
  rows: PublicFeeRow[];
  branchFees?: BranchFeeStructureItem[];
}) {
  const { t, locale } = useI18n();

  const standardFees = branchFees.filter((f) => f.academicCategory === "STANDARD");
  const collegeFees = branchFees.filter((f) => f.academicCategory === "COLLEGE");

  const grouped = new Map<string, { label: string; items: PublicFeeRow[] }>();
  for (const r of rows) {
    const catLabel =
      locale === "gu"
        ? r.categoryNameGu || r.categoryNameEn
        : locale === "hi"
        ? r.categoryNameHi || r.categoryNameEn
        : r.categoryNameEn;
    if (!grouped.has(catLabel)) grouped.set(catLabel, { label: catLabel, items: [] });
    grouped.get(catLabel)!.items.push(r);
  }

  const cell = (amount: number | null) =>
    amount !== null ? (
      <span className="font-bold text-[#0B1B5B]">{formatCurrencyINR(amount, locale)}</span>
    ) : (
      <span className="text-xs font-medium text-[#64748B]">
        {t.phase5c.publicFees.contactForFees}
      </span>
    );

  const labels = {
    classCol: t.installmentFees.classLabel,
    firstCol: t.installmentFees.firstInstallment,
    secondCol: t.installmentFees.secondInstallment,
    totalCol: t.installmentFees.normalTotal,
    fullCol: t.installmentFees.discountedFullFee,
    save: t.installmentFees.saveDiscount,
  };

  return (
    <div className="mx-auto max-w-6xl px-4 py-12 sm:px-6 lg:px-8 space-y-8">
      <div className="text-center space-y-2.5">
        <Badge variant="gold">
          {branchFees.length > 0
            ? `${branchFees[0].branch} • ${branchFees[0].academicYear}`
            : t.brand.tagline}
        </Badge>
        <h1 className="text-3xl font-extrabold tracking-tight text-[#0B1B5B] sm:text-4xl">
          {t.phase5c.publicFees.title}
        </h1>
        <p className="mx-auto max-w-2xl text-sm text-[#475569] sm:text-base">
          {t.phase5c.publicFees.subtitle}
        </p>
        {branchFees.length > 0 && (
          <div className="inline-flex items-center gap-1.5 rounded-full border border-[#A7F3D0] bg-[#ECFDF5] px-4 py-1.5 text-xs font-bold text-[#065F46]">
            <Sparkles className="h-3.5 w-3.5" aria-hidden="true" />
            <span>
              {t.installmentFees.fullPaymentMode} — {t.installmentFees.saveDiscount} up to{" "}
              {formatCurrencyINR(
                Math.max(
                  ...branchFees.map((f) => Math.max(0, f.totalAmount - f.fullPaymentAmount))
                ),
                locale
              )}
            </span>
          </div>
        )}
      </div>

      {branchFees.length > 0 ? (
        <div className="space-y-6">
          <InstallmentSection
            title={t.installmentFees.standardCategory}
            icon={<BookOpen className="h-4 w-4 text-[#F4B400]" aria-hidden="true" />}
            items={standardFees}
            locale={locale}
            labels={labels}
          />
          <InstallmentSection
            title={t.installmentFees.collegeCategory}
            icon={<GraduationCap className="h-4 w-4 text-[#F4B400]" aria-hidden="true" />}
            items={collegeFees}
            locale={locale}
            labels={labels}
          />
        </div>
      ) : (
        Array.from(grouped.values()).map((group) => (
          <Card key={group.label} className="overflow-hidden p-0">
            <div className="border-b border-[#E2E8F0] bg-[#0B1B5B] px-5 py-3.5 text-sm font-bold text-white">
              {group.label}
            </div>
            <div className="overflow-x-auto">
              <table className="w-full text-left text-sm">
                <thead className="border-b border-[#E2E8F0] bg-[#F8FAFC] text-[11px] font-bold uppercase tracking-wider text-[#475569]">
                  <tr>
                    <th className="px-5 py-3">{t.phase5c.publicFees.courseCol}</th>
                    <th className="px-5 py-3 text-right">{t.phase5c.publicFees.m3}</th>
                    <th className="px-5 py-3 text-right">{t.phase5c.publicFees.m6}</th>
                    <th className="px-5 py-3 text-right">{t.phase5c.publicFees.m12}</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#E2E8F0]">
                  {group.items.map((r) => (
                    <tr key={r.courseId} className="hover:bg-[#F8FAFC]">
                      <td className="px-5 py-3.5 font-semibold text-[#0F172A]">
                        {locale === "gu"
                          ? r.courseNameGu || r.courseNameEn
                          : locale === "hi"
                          ? r.courseNameHi || r.courseNameEn
                          : r.courseNameEn}
                      </td>
                      <td className="px-5 py-3.5 text-right">{cell(r.m3)}</td>
                      <td className="px-5 py-3.5 text-right">{cell(r.m6)}</td>
                      <td className="px-5 py-3.5 text-right">{cell(r.m12)}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </Card>
        ))
      )}

      <Card className="flex flex-col items-center justify-between gap-4 border-[#F4B400]/45 bg-[#FFFBEB] p-6 text-center sm:flex-row sm:text-left">
        <p className="text-xs font-medium text-[#0F172A] sm:text-sm">
          {t.phase5c.publicFees.note}
        </p>
        <Link
          href="/contact"
          className="inline-flex min-h-[44px] shrink-0 items-center gap-2 rounded-xl bg-[#0B1B5B] px-5 text-xs font-bold text-white hover:bg-[#1E3A8A]"
        >
          <PhoneCall className="h-4 w-4 text-[#F4B400]" aria-hidden="true" />
          <span>{t.pub.nav.contact}</span>
        </Link>
      </Card>
    </div>
  );
}
