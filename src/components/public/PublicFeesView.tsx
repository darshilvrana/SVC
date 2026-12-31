"use client";

import React from "react";
import Link from "next/link";
import { ArrowRight, BookOpen, GraduationCap, PhoneCall, Sparkles, Wallet } from "lucide-react";
import type { BranchFeeStructureItem } from "@/lib/fees/installment-fees";
import { useI18n } from "@/components/providers/I18nProvider";
import { formatCurrencyINR } from "@/lib/utils";
import { Badge, Card } from "@/components/ui/primitives";
import { RevealOnScroll } from "@/components/animation/MotionPrimitives";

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
    <Card className="overflow-hidden p-0 border-[#0B1B5B]/15 shadow-[0_12px_28px_-14px_rgba(11,27,91,0.16)]">
      <div className="relative flex flex-wrap items-center justify-between gap-2 bg-svc-gradient-deep px-5 py-4 text-white">
        <span
          className="pointer-events-none absolute inset-x-0 bottom-0 h-[1.5px] bg-gradient-to-r from-transparent via-[#F4B400]/70 to-transparent"
          aria-hidden="true"
        />
        <div className="flex items-center gap-2.5 text-sm font-extrabold tracking-tight">
          <span className="flex h-8 w-8 items-center justify-center rounded-xl bg-white/10 text-[#F4B400]">
            {icon}
          </span>
          <span>{title}</span>
        </div>
        <span className="rounded-full border border-[#F4B400]/35 bg-[#F4B400]/16 px-3 py-1 text-[11px] font-bold text-[#FDE68A]">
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
                <div className="rounded-xl bg-[#F8FAFC] p-2.5 border border-[#E2E8F0]">
                  <p className="text-[10px] font-semibold text-[#64748B]">{labels.firstCol}</p>
                  <p className="mt-0.5 font-bold text-[#0F172A] svc-num">
                    {formatCurrencyINR(item.firstInstallmentAmount, locale)}
                  </p>
                </div>
                <div className="rounded-xl bg-[#F8FAFC] p-2.5 border border-[#E2E8F0]">
                  <p className="text-[10px] font-semibold text-[#64748B]">{labels.secondCol}</p>
                  <p className="mt-0.5 font-bold text-[#0F172A] svc-num">
                    {formatCurrencyINR(item.secondInstallmentAmount, locale)}
                  </p>
                </div>
                <div className="rounded-xl bg-[#E0E7FF]/40 p-2.5 border border-[#C7D2FE]">
                  <p className="text-[10px] font-semibold text-[#3730A3]">{labels.totalCol}</p>
                  <p className="mt-0.5 font-extrabold text-[#0B1B5B] svc-num">
                    {formatCurrencyINR(item.totalAmount, locale)}
                  </p>
                </div>
                <div className="rounded-xl bg-[#ECFDF5] p-2.5 border border-[#A7F3D0]">
                  <p className="text-[10px] font-semibold text-[#065F46]">{labels.fullCol}</p>
                  <p className="mt-0.5 font-extrabold text-[#047857] svc-num">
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
            {items.map((item, idx) => {
              const savings = Math.max(0, item.totalAmount - item.fullPaymentAmount);
              const displayClass =
                item.academicCategory === "STANDARD" && /^\d+$/.test(item.classLabel)
                  ? `Standard ${item.classLabel}`
                  : item.classLabel;

              return (
                <tr
                  key={item.id}
                  className={`transition-colors hover:bg-[#E0E7FF]/25 ${
                    idx % 2 === 1 ? "bg-[#F8FAFC]/55" : "bg-white"
                  }`}
                >
                  <td className="px-5 py-3.5 font-extrabold text-[#0B1B5B]">{displayClass}</td>
                  <td className="px-5 py-3.5 text-right font-semibold text-[#334155] svc-num">
                    {formatCurrencyINR(item.firstInstallmentAmount, locale)}
                  </td>
                  <td className="px-5 py-3.5 text-right font-semibold text-[#334155] svc-num">
                    {formatCurrencyINR(item.secondInstallmentAmount, locale)}
                  </td>
                  <td className="px-5 py-3.5 text-right font-extrabold text-[#0B1B5B] svc-num">
                    {formatCurrencyINR(item.totalAmount, locale)}
                  </td>
                  <td className="px-5 py-3.5 text-right whitespace-nowrap svc-num">
                    <span className="inline-flex items-center gap-2">
                      <span className="font-extrabold text-[#047857]">
                        {formatCurrencyINR(item.fullPaymentAmount, locale)}
                      </span>
                      {savings > 0 && (
                        <span className="rounded-full border border-[#A7F3D0] bg-[#ECFDF5] px-2 py-0.5 text-[10px] font-bold text-[#065F46]">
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
  const maxSavings =
    branchFees.length > 0
      ? Math.max(...branchFees.map((f) => Math.max(0, f.totalAmount - f.fullPaymentAmount)))
      : 0;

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
      <span className="font-bold text-[#0B1B5B] svc-num">{formatCurrencyINR(amount, locale)}</span>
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
      {/* Editorial Hero Header */}
      <div className="relative overflow-hidden rounded-3xl bg-svc-gradient-deep px-6 py-9 text-center text-white sm:px-10 sm:py-11 shadow-[0_18px_42px_-16px_rgba(11,27,91,0.45)] animate-svc-enter">
        <span
          className="pointer-events-none absolute inset-x-0 top-0 h-[2px] bg-gradient-to-r from-transparent via-[#F4B400]/80 to-transparent"
          aria-hidden="true"
        />
        <div
          className="svc-glow-gold pointer-events-none absolute -right-14 -top-14 h-56 w-56 rounded-full opacity-50"
          aria-hidden="true"
        />
        <div
          className="svc-glow-cyan pointer-events-none absolute -left-16 bottom-0 h-52 w-52 rounded-full opacity-40"
          aria-hidden="true"
        />

        <div className="relative z-10 mx-auto max-w-2xl space-y-3.5">
          <div className="inline-flex items-center gap-1.5 rounded-full border border-[#F4B400]/45 bg-[#F4B400]/16 px-3.5 py-1 text-xs font-bold text-[#FDE68A]">
            <Wallet className="h-3.5 w-3.5" aria-hidden="true" />
            <span>
              {branchFees.length > 0
                ? `${branchFees[0].branch} • ${branchFees[0].academicYear}`
                : t.brand.tagline}
            </span>
          </div>
          <h1 className="svc-h1 text-white">{t.phase5c.publicFees.title}</h1>
          <p className="text-sm text-[#E0E7FF]/90 sm:text-base leading-relaxed">
            {t.phase5c.publicFees.subtitle}
          </p>
          {branchFees.length > 0 && maxSavings > 0 && (
            <div className="pt-1">
              <span className="inline-flex items-center gap-1.5 rounded-full border border-[#34D399]/40 bg-[#059669]/25 px-4 py-1.5 text-xs font-bold text-[#A7F3D0]">
                <Sparkles className="h-3.5 w-3.5 text-[#FDE68A]" aria-hidden="true" />
                <span>
                  {t.installmentFees.fullPaymentMode} — {t.installmentFees.saveDiscount} up to{" "}
                  {formatCurrencyINR(maxSavings, locale)}
                </span>
              </span>
            </div>
          )}
        </div>
      </div>

      {branchFees.length > 0 ? (
        <div className="space-y-6">
          <RevealOnScroll>
            <InstallmentSection
              title={t.installmentFees.standardCategory}
              icon={<BookOpen className="h-4 w-4" aria-hidden="true" />}
              items={standardFees}
              locale={locale}
              labels={labels}
            />
          </RevealOnScroll>
          <RevealOnScroll>
            <InstallmentSection
              title={t.installmentFees.collegeCategory}
              icon={<GraduationCap className="h-4 w-4" aria-hidden="true" />}
              items={collegeFees}
              locale={locale}
              labels={labels}
            />
          </RevealOnScroll>
        </div>
      ) : (
        Array.from(grouped.values()).map((group) => (
          <Card key={group.label} className="overflow-hidden p-0 shadow-sm">
            <div className="border-b border-[#E2E8F0] bg-svc-gradient-deep px-5 py-3.5 text-sm font-extrabold text-white">
              {group.label}
            </div>
            <div className="overflow-x-auto">
              <table className="w-full text-left text-sm">
                <thead className="border-b border-[#E2E8F0] bg-[#F8FAFC] text-[11px] font-bold uppercase tracking-wider text-[#475569]">
                  <tr>
                    <th className="px-5 py-3.5">{t.phase5c.publicFees.courseCol}</th>
                    <th className="px-5 py-3.5 text-right">{t.phase5c.publicFees.m3}</th>
                    <th className="px-5 py-3.5 text-right">{t.phase5c.publicFees.m6}</th>
                    <th className="px-5 py-3.5 text-right">{t.phase5c.publicFees.m12}</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#E2E8F0]">
                  {group.items.map((r, idx) => (
                    <tr
                      key={r.courseId}
                      className={`hover:bg-[#E0E7FF]/25 ${
                        idx % 2 === 1 ? "bg-[#F8FAFC]/55" : "bg-white"
                      }`}
                    >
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
        <p className="text-xs font-medium text-[#0F172A] sm:text-sm max-w-2xl">
          {t.phase5c.publicFees.note}
        </p>
        <div className="flex flex-wrap items-center justify-center gap-2.5 shrink-0">
          <Link
            href="/admission"
            className="inline-flex min-h-[44px] items-center gap-2 rounded-xl bg-gradient-to-b from-[#FDE047] via-[#F4B400] to-[#E5A400] px-5 text-xs font-bold text-[#0B1B5B] ring-1 ring-inset ring-white/40 transition-all hover:brightness-105 svc-focus"
          >
            <span>{t.admission.title}</span>
            <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
          </Link>
          <Link
            href="/contact"
            className="inline-flex min-h-[44px] shrink-0 items-center gap-2 rounded-xl bg-[#0B1B5B] px-5 text-xs font-bold text-white transition-colors hover:bg-[#1E3A8A] svc-focus"
          >
            <PhoneCall className="h-4 w-4 text-[#F4B400]" aria-hidden="true" />
            <span>{t.pub.nav.contact}</span>
          </Link>
        </div>
      </Card>
    </div>
  );
}
