"use client";

import React, { useState } from "react";
import { Download, Save, Sparkles } from "lucide-react";
import type { BranchFeeStructureItem } from "@/lib/fees/installment-fees";
import { useI18n } from "@/components/providers/I18nProvider";
import { useToast } from "@/components/ui/ToastProvider";
import { formatCurrencyINR } from "@/lib/utils";
import { Badge, Button, Card, Input, PageHeader } from "@/components/ui/primitives";

interface FeeStructRow {
  id: string;
  course_id: string;
  course_name: string;
  duration_months: number;
  amount: number;
  academic_year: string;
  is_active: boolean;
  is_published: boolean;
}

export function AdminFeeStructuresView({
  initialItems,
  courses,
  branchFees = [],
}: {
  initialItems: FeeStructRow[];
  courses: { id: string; name_en: string }[];
  branchFees?: BranchFeeStructureItem[];
}) {
  const { t, locale } = useI18n();
  const { notify } = useToast();
  const [items, setItems] = useState<FeeStructRow[]>(initialItems);
  const [saving, setSaving] = useState(false);
  const [form, setForm] = useState({
    courseId: courses[0]?.id ?? "",
    durationMonths: "12",
    amount: "",
    academicYear: "2026-27",
    isPublished: true,
  });

  async function refresh() {
    const res = await fetch("/api/admin/fee-structures");
    if (res.ok) {
      const data = await res.json();
      setItems(data.items ?? []);
    }
  }

  async function handleSave(e: React.FormEvent) {
    e.preventDefault();
    setSaving(true);
    try {
      const res = await fetch("/api/admin/fee-structures", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          courseId: form.courseId,
          durationMonths: Number(form.durationMonths),
          amount: Number(form.amount),
          academicYear: form.academicYear,
          isActive: true,
          isPublished: form.isPublished,
        }),
      });
      if (!res.ok) {
        notify(t.p2.actionFailed, "error");
        return;
      }
      notify(t.phase5c.adminFees.saved, "success");
      setForm({ ...form, amount: "" });
      await refresh();
    } finally {
      setSaving(false);
    }
  }

  return (
    <div className="space-y-6">
      <PageHeader
        title={t.phase5c.adminFees.title}
        subtitle={t.phase5c.adminFees.subtitle}
        action={
          <a
            href="/api/admin/fees/export"
            className="inline-flex min-h-[44px] items-center gap-2 rounded-xl border border-[#CBD5E1] bg-white px-4 text-xs font-semibold text-[#0B1B5B] hover:bg-[#E0E7FF]/40"
          >
            <Download className="h-4 w-4" aria-hidden="true" />
            <span>{t.phase5c.adminFees.exportCsv}</span>
          </a>
        }
      />

      {branchFees.length > 0 && (
        <Card className="p-0 overflow-hidden border-[#0B1B5B]/15">
          <div className="flex flex-wrap items-center justify-between gap-2 bg-gradient-to-r from-[#0B1B5B] via-[#132A7A] to-[#0B1B5B] px-5 py-3.5 text-white">
            <div className="flex items-center gap-2 text-sm font-bold">
              <Sparkles className="h-4 w-4 text-[#F4B400]" aria-hidden="true" />
              <span>Official Installment Fee Structure</span>
            </div>
            <Badge variant="gold">
              {branchFees[0].branch} • {branchFees[0].academicYear}
            </Badge>
          </div>
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead className="border-b border-[#E2E8F0] bg-[#F8FAFC] text-[11px] font-bold uppercase tracking-wider text-[#475569]">
                <tr>
                  <th className="px-4 py-3">{t.installmentFees.academicCategory}</th>
                  <th className="px-4 py-3">{t.installmentFees.classLabel}</th>
                  <th className="px-4 py-3 text-right">{t.installmentFees.firstInstallment}</th>
                  <th className="px-4 py-3 text-right">{t.installmentFees.secondInstallment}</th>
                  <th className="px-4 py-3 text-right">{t.installmentFees.normalTotal}</th>
                  <th className="px-4 py-3 text-right text-[#065F46]">{t.installmentFees.discountedFullFee}</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#E2E8F0]">
                {branchFees.map((f) => {
                  const save = Math.max(0, f.totalAmount - f.fullPaymentAmount);
                  return (
                    <tr key={f.id} className="hover:bg-[#F8FAFC]">
                      <td className="px-4 py-2.5 whitespace-nowrap">
                        <Badge variant={f.academicCategory === "COLLEGE" ? "purple" : "indigo"}>
                          {f.academicCategory}
                        </Badge>
                      </td>
                      <td className="px-4 py-2.5 font-bold text-[#0F172A]">{f.classLabel}</td>
                      <td className="px-4 py-2.5 text-right font-semibold tabular-nums">
                        {formatCurrencyINR(f.firstInstallmentAmount, locale)}
                      </td>
                      <td className="px-4 py-2.5 text-right font-semibold tabular-nums">
                        {formatCurrencyINR(f.secondInstallmentAmount, locale)}
                      </td>
                      <td className="px-4 py-2.5 text-right font-extrabold text-[#0B1B5B] tabular-nums">
                        {formatCurrencyINR(f.totalAmount, locale)}
                      </td>
                      <td className="px-4 py-2.5 text-right font-extrabold text-[#047857] tabular-nums whitespace-nowrap">
                        {formatCurrencyINR(f.fullPaymentAmount, locale)}
                        {save > 0 && (
                          <span className="ml-2 rounded-full bg-[#DCFCE7] px-2 py-0.5 text-[10px] font-bold text-[#166534]">
                            {t.installmentFees.saveDiscount} {formatCurrencyINR(save, locale)}
                          </span>
                        )}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </Card>
      )}

      <Card className="p-6">
        <form onSubmit={handleSave} className="grid grid-cols-1 gap-3 sm:grid-cols-5 sm:items-end">
          <div className="sm:col-span-2">
            <label className="mb-1 block text-xs font-semibold text-[#334155]">{t.common.course}</label>
            <select
              value={form.courseId}
              onChange={(e) => setForm({ ...form, courseId: e.target.value })}
              className="min-h-[44px] w-full rounded-xl border border-[#CBD5E1] bg-white px-3 text-sm font-medium text-[#0F172A]"
            >
              {courses.map((c) => (
                <option key={c.id} value={c.id}>{c.name_en}</option>
              ))}
            </select>
          </div>
          <div>
            <label className="mb-1 block text-xs font-semibold text-[#334155]">Duration</label>
            <select
              value={form.durationMonths}
              onChange={(e) => setForm({ ...form, durationMonths: e.target.value })}
              className="min-h-[44px] w-full rounded-xl border border-[#CBD5E1] bg-white px-3 text-sm font-medium text-[#0F172A]"
            >
              <option value="3">{t.phase5c.publicFees.m3}</option>
              <option value="6">{t.phase5c.publicFees.m6}</option>
              <option value="12">{t.phase5c.publicFees.m12}</option>
            </select>
          </div>
          <div>
            <label className="mb-1 block text-xs font-semibold text-[#334155]">INR (₹)</label>
            <Input type="number" min={1} required value={form.amount} onChange={(e) => setForm({ ...form, amount: e.target.value })} />
          </div>
          <Button type="submit" variant="gold" disabled={saving}>
            <Save className="h-4 w-4" aria-hidden="true" />
            <span>{t.phase5c.adminFees.savePlan}</span>
          </Button>
        </form>
      </Card>

      <Card className="p-0 overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-left text-sm">
            <thead className="border-b border-[#E2E8F0] bg-[#F8FAFC] text-[11px] font-bold uppercase tracking-wider text-[#475569]">
              <tr>
                <th className="px-4 py-3">{t.common.course}</th>
                <th className="px-4 py-3">Duration</th>
                <th className="px-4 py-3 text-right">Amount</th>
                <th className="px-4 py-3">Year</th>
                <th className="px-4 py-3">Status</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#E2E8F0]">
              {items.length === 0 ? (
                <tr>
                  <td colSpan={5} className="px-4 py-8 text-center text-xs text-[#64748B]">
                    No fee plans configured yet. Unconfigured courses display &ldquo;{t.phase5c.publicFees.contactForFees}&rdquo; publicly.
                  </td>
                </tr>
              ) : (
                items.map((item) => (
                  <tr key={item.id} className="hover:bg-[#F8FAFC]">
                    <td className="px-4 py-3 font-semibold text-[#0F172A]">{item.course_name}</td>
                    <td className="px-4 py-3">{item.duration_months} mo</td>
                    <td className="px-4 py-3 text-right font-bold text-[#0B1B5B]">
                      {formatCurrencyINR(item.amount, locale)}
                    </td>
                    <td className="px-4 py-3 text-xs text-[#64748B]">{item.academic_year}</td>
                    <td className="px-4 py-3">
                      <Badge variant={item.is_published && item.is_active ? "success" : "neutral"}>
                        {item.is_published && item.is_active ? "PUBLIC" : "DRAFT"}
                      </Badge>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </Card>
    </div>
  );
}
