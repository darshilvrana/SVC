"use client";

import React from "react";
import Link from "next/link";
import { PhoneCall } from "lucide-react";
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

export function PublicFeesView({ rows }: { rows: PublicFeeRow[] }) {
  const { t, locale } = useI18n();

  const grouped = new Map<string, { label: string; items: PublicFeeRow[] }>();
  for (const r of rows) {
    const catLabel =
      locale === "gu" ? r.categoryNameGu || r.categoryNameEn : locale === "hi" ? r.categoryNameHi || r.categoryNameEn : r.categoryNameEn;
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

  return (
    <div className="mx-auto max-w-6xl px-4 py-12 sm:px-6 lg:px-8 space-y-8">
      <div className="text-center space-y-2">
        <Badge variant="gold">{t.brand.tagline}</Badge>
        <h1 className="text-3xl font-extrabold tracking-tight text-[#0B1B5B] sm:text-4xl">
          {t.phase5c.publicFees.title}
        </h1>
        <p className="mx-auto max-w-2xl text-sm text-[#475569] sm:text-base">
          {t.phase5c.publicFees.subtitle}
        </p>
      </div>

      {Array.from(grouped.values()).map((group) => (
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
      ))}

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
