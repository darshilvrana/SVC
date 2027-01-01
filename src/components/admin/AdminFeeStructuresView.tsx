"use client";

import React, { useMemo, useState } from "react";
import { Download, Save, Edit3, Sparkles, ShieldCheck } from "lucide-react";
import {
  DEFAULT_BRANCH,
  DEFAULT_FEE_ACADEMIC_YEAR,
  getClassesForCategory,
  type AcademicCategory,
  type BranchFeeStructureItem,
} from "@/lib/fees/installment-fees";
import { Select } from "@/components/ui/Select";
import { fromPaise, toPaise } from "@/lib/finance";
import { useI18n } from "@/components/providers/I18nProvider";
import { useToast } from "@/components/ui/ToastProvider";
import { formatCurrencyINR } from "@/lib/utils";
import { SortableHeader, cycleSortState, type SortState } from "@/components/ui/SortableHeader";
import { sortRows } from "@/lib/table-sort";
import { Badge, Button, Card, Input, PageHeader } from "@/components/ui/primitives";

export function AdminFeeStructuresView({
  branchFees: initialFees = [],
}: {
  branchFees?: BranchFeeStructureItem[];
}) {
  const { t, locale } = useI18n();
  const { notify } = useToast();

  const [items, setItems] = useState<BranchFeeStructureItem[]>(initialFees);
  const [categoryFilter, setCategoryFilter] = useState<"ALL" | AcademicCategory>("ALL");
  const [saving, setSaving] = useState(false);
  type FeeStructSortKey =
    | "academicCategory"
    | "classLabel"
    | "firstInstallmentAmount"
    | "secondInstallmentAmount"
    | "totalAmount"
    | "fullPaymentAmount"
    | "isActive";
  const DEFAULT_FS_SORT: SortState<FeeStructSortKey> = { key: "classLabel", dir: "asc" };
  const [sort, setSort] = useState<SortState<FeeStructSortKey> | null>(null);

  const [form, setForm] = useState({
    branch: DEFAULT_BRANCH,
    academicYear: DEFAULT_FEE_ACADEMIC_YEAR,
    academicCategory: "STANDARD" as AcademicCategory,
    classLabel: "Sr. KG",
    firstInstallmentAmount: "2200",
    secondInstallmentAmount: "1400",
    fullPaymentAmount: "3400",
    isActive: true,
  });

  const classOptions = getClassesForCategory(form.academicCategory);

  const computed = useMemo(() => {
    const firstP = Math.max(0, toPaise(form.firstInstallmentAmount || 0));
    const secondP = Math.max(0, toPaise(form.secondInstallmentAmount || 0));
    const totalP = firstP + secondP;
    const fullP = Math.max(0, toPaise(form.fullPaymentAmount || 0));
    const savingsP = Math.max(0, totalP - fullP);
    return {
      total: fromPaise(totalP),
      savings: fromPaise(savingsP),
      invalidFull: fullP <= 0 || (totalP > 0 && fullP > totalP),
      invalidTotal: totalP <= 0,
    };
  }, [form.firstInstallmentAmount, form.secondInstallmentAmount, form.fullPaymentAmount]);

  async function refresh(branch = form.branch, academicYear = form.academicYear) {
    const sp = new URLSearchParams({
      branch,
      academicYear,
      includeInactive: "true",
    });
    const res = await fetch(`/api/admin/fee-catalog?${sp.toString()}`);
    if (res.ok) {
      const data = await res.json();
      setItems(Array.isArray(data.items) ? data.items : []);
    }
  }

  function loadIntoForm(row: BranchFeeStructureItem) {
    setForm({
      branch: row.branch,
      academicYear: row.academicYear,
      academicCategory: row.academicCategory,
      classLabel: row.classLabel,
      firstInstallmentAmount: String(row.firstInstallmentAmount),
      secondInstallmentAmount: String(row.secondInstallmentAmount),
      fullPaymentAmount: String(row.fullPaymentAmount),
      isActive: row.isActive,
    });
    window.scrollTo({ top: 0, behavior: "smooth" });
  }

  async function handleSave(e: React.FormEvent) {
    e.preventDefault();
    if (computed.invalidTotal) {
      notify("Installment total must be greater than ₹0.", "error");
      return;
    }
    if (computed.invalidFull) {
      notify("Discounted full payment must be between ₹1 and the installment total.", "error");
      return;
    }

    setSaving(true);
    try {
      const res = await fetch("/api/admin/fee-catalog", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          branch: form.branch,
          academicYear: form.academicYear,
          academicCategory: form.academicCategory,
          classLabel: form.classLabel,
          firstInstallmentAmount: Number(form.firstInstallmentAmount),
          secondInstallmentAmount: Number(form.secondInstallmentAmount),
          fullPaymentAmount: Number(form.fullPaymentAmount),
          isActive: form.isActive,
        }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        notify(
          data.error === "invalidFullPaymentAmount"
            ? "Discounted full payment cannot exceed the installment total."
            : t.p2.actionFailed,
          "error"
        );
        return;
      }
      notify(t.phase5c.adminFees.saved, "success");
      await refresh(form.branch, form.academicYear);
    } finally {
      setSaving(false);
    }
  }

  const filteredItems = useMemo(() => {
    const list = items.filter((row) =>
      categoryFilter === "ALL" ? true : row.academicCategory === categoryFilter
    );
    return sortRows(list, sort, {
      academicCategory: { type: "text", get: (r) => r.academicCategory },
      classLabel: { type: "number", get: (r) => r.sortOrder },
      firstInstallmentAmount: { type: "number", get: (r) => r.firstInstallmentAmount },
      secondInstallmentAmount: { type: "number", get: (r) => r.secondInstallmentAmount },
      totalAmount: { type: "number", get: (r) => r.totalAmount },
      fullPaymentAmount: { type: "number", get: (r) => r.fullPaymentAmount },
      isActive: { type: "number", get: (r) => (r.isActive ? 1 : 0) },
    });
  }, [items, categoryFilter, sort]);

  const handleSort = (key: FeeStructSortKey) =>
    setSort((prev) => cycleSortState(prev, key, DEFAULT_FS_SORT));

  return (
    <div className="space-y-6">
      <PageHeader
        title={t.phase5c.adminFees.title}
        subtitle={t.phase5c.adminFees.subtitle}
        badge={
          <Badge variant="gold">
            {form.branch} • {form.academicYear}
          </Badge>
        }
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

      {/* Official Installment & Discounted Full-Payment Editor */}
      <Card accent="gold" className="p-5 sm:p-6 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <Sparkles className="h-4 w-4 text-[#D97706]" aria-hidden="true" />
            <h2 className="text-sm font-extrabold text-[#0B1B5B]">
              Add / Edit Installment Fee Plan
            </h2>
          </div>
          <span className="inline-flex items-center gap-1.5 text-[11px] font-medium text-[#64748B]">
            <ShieldCheck className="h-3.5 w-3.5 text-[#059669]" aria-hidden="true" />
            Changes apply to new students only; existing fee snapshots stay locked.
          </span>
        </div>

        <form onSubmit={handleSave} className="space-y-4">
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-4">
            <div>
              <label className="mb-1 block text-xs font-semibold text-[#334155]">
                {t.installmentFees.branch}
              </label>
              <Input
                value={form.branch}
                onChange={(e) => setForm({ ...form, branch: e.target.value.toUpperCase() })}
                required
              />
            </div>
            <div>
              <label className="mb-1 block text-xs font-semibold text-[#334155]">
                {t.installmentFees.academicYear}
              </label>
              <Input
                value={form.academicYear}
                onChange={(e) => setForm({ ...form, academicYear: e.target.value })}
                placeholder="2026-27"
                required
              />
            </div>
            <div>
              <label className="mb-1.5 block text-xs font-semibold text-[#334155]">
                {t.installmentFees.academicCategory}
              </label>
              <Select
                  value={form.academicCategory}
                  onChange={(e) => {
                    const cat = e.target.value as AcademicCategory;
                    const nextClasses = getClassesForCategory(cat);
                    setForm({
                      ...form,
                      academicCategory: cat,
                      classLabel: nextClasses[0],
                    });
                  }}
                  className="h-[44px] w-full appearance-none rounded-xl border border-[#CBD5E1] bg-white pl-3.5 pr-9 text-sm font-semibold text-[#0F172A] transition-colors hover:border-[#0B1B5B]/40 svc-focus"
                >
                  <option value="STANDARD">{t.installmentFees.standardCategory}</option>
                  <option value="COLLEGE">{t.installmentFees.collegeCategory}</option>
                </Select>
            </div>
            <div>
              <label className="mb-1.5 block text-xs font-semibold text-[#334155]">
                {t.installmentFees.classLabel}
              </label>
              <Select
                  value={form.classLabel}
                  onChange={(e) => {
                    const nextClass = e.target.value;
                    const existing = items.find(
                      (i) =>
                        i.branch === form.branch &&
                        i.academicYear === form.academicYear &&
                        i.academicCategory === form.academicCategory &&
                        i.classLabel === nextClass
                    );
                    if (existing) {
                      loadIntoForm(existing);
                    } else {
                      setForm({ ...form, classLabel: nextClass });
                    }
                  }}
                  className="h-[44px] w-full appearance-none rounded-xl border border-[#CBD5E1] bg-white pl-3.5 pr-9 text-sm font-semibold text-[#0F172A] transition-colors hover:border-[#0B1B5B]/40 svc-focus"
                >
                  {classOptions.map((cls) => (
                    <option key={cls} value={cls}>
                      {cls}
                    </option>
                  ))}
                </Select>
            </div>
          </div>

          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-5 lg:items-end">
            <div>
              <label className="mb-1.5 block text-xs font-semibold text-[#334155] whitespace-nowrap">
                {t.installmentFees.firstInstallment} (₹)
              </label>
              <Input
                type="number"
                min={0}
                step="0.01"
                required
                className="h-[44px] tabular-nums"
                value={form.firstInstallmentAmount}
                onChange={(e) => setForm({ ...form, firstInstallmentAmount: e.target.value })}
              />
            </div>
            <div>
              <label className="mb-1.5 block text-xs font-semibold text-[#334155] whitespace-nowrap">
                {t.installmentFees.secondInstallment} (₹)
              </label>
              <Input
                type="number"
                min={0}
                step="0.01"
                required
                className="h-[44px] tabular-nums"
                value={form.secondInstallmentAmount}
                onChange={(e) => setForm({ ...form, secondInstallmentAmount: e.target.value })}
              />
            </div>
            <div>
              <label className="mb-1.5 block text-xs font-semibold text-[#334155] whitespace-nowrap">
                {t.installmentFees.normalTotal} (Auto)
              </label>
              <div className="flex h-[44px] items-center rounded-xl border border-[#C7D2FE] bg-[#E0E7FF]/40 px-3.5 text-sm font-extrabold text-[#0B1B5B] tabular-nums">
                {formatCurrencyINR(computed.total, locale)}
              </div>
            </div>
            <div>
              <div className="mb-1.5 flex items-center justify-between gap-2">
                <label className="text-xs font-semibold text-[#065F46] whitespace-nowrap">
                  Full Payment (₹)
                </label>
                {!computed.invalidFull && computed.savings > 0 && (
                  <span className="shrink-0 whitespace-nowrap rounded-full bg-[#DCFCE7] px-2 py-0.5 text-[10px] font-bold text-[#166534] tabular-nums">
                    {t.installmentFees.saveDiscount} {formatCurrencyINR(computed.savings, locale)}
                  </span>
                )}
              </div>
              <Input
                type="number"
                min={1}
                step="0.01"
                required
                className="h-[44px] border-[#86EFAC] bg-[#F0FDF4]/40 tabular-nums focus:border-[#059669] focus:ring-[#DCFCE7]"
                value={form.fullPaymentAmount}
                onChange={(e) => setForm({ ...form, fullPaymentAmount: e.target.value })}
              />
            </div>
            <Button type="submit" variant="gold" disabled={saving} className="h-[44px] w-full">
              <Save className="h-4 w-4" aria-hidden="true" />
              <span>{t.phase5c.adminFees.savePlan}</span>
            </Button>
          </div>
        </form>
      </Card>

      {/* Filter Pills */}
      <div className="flex flex-wrap items-center gap-2">
        {(["ALL", "STANDARD", "COLLEGE"] as const).map((cat) => (
          <button
            key={cat}
            type="button"
            onClick={() => setCategoryFilter(cat)}
            className={`min-h-[36px] rounded-full border px-4 text-xs font-bold transition-colors cursor-pointer svc-focus ${
              categoryFilter === cat
                ? "border-[#0B1B5B] bg-[#0B1B5B] text-white"
                : "border-[#E2E8F0] bg-white text-[#475569] hover:border-[#0B1B5B]/35"
            }`}
          >
            {cat === "ALL"
              ? `${t.installmentFees.allCategories} (${items.length})`
              : cat === "STANDARD"
              ? `STANDARD (${items.filter((i) => i.academicCategory === "STANDARD").length})`
              : `COLLEGE (${items.filter((i) => i.academicCategory === "COLLEGE").length})`}
          </button>
        ))}
      </div>

      {/* Live Official Installment Fee Table */}
      <Card className="p-0 overflow-hidden border-[#0B1B5B]/15">
        <div className="flex flex-wrap items-center justify-between gap-2 bg-gradient-to-r from-[#0B1B5B] via-[#132A7A] to-[#0B1B5B] px-5 py-3.5 text-white">
          <div className="flex items-center gap-2 text-sm font-bold">
            <Sparkles className="h-4 w-4 text-[#F4B400]" aria-hidden="true" />
            <span>Official Installment Fee Structure</span>
          </div>
          {items.length > 0 && (
            <Badge variant="gold">
              {items[0].branch} • {items[0].academicYear}
            </Badge>
          )}
        </div>
        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead className="border-b border-[#E2E8F0] bg-[#F8FAFC] text-[11px] font-bold uppercase tracking-wider text-[#475569]">
              <tr>
                <SortableHeader label={t.installmentFees.academicCategory} sortKey="academicCategory" sort={sort} onSort={handleSort} className="px-4 py-3" />
                <SortableHeader label={t.installmentFees.classLabel} sortKey="classLabel" sort={sort} onSort={handleSort} className="px-4 py-3" />
                <SortableHeader label={t.installmentFees.firstInstallment} sortKey="firstInstallmentAmount" sort={sort} onSort={handleSort} align="right" className="px-4 py-3" />
                <SortableHeader label={t.installmentFees.secondInstallment} sortKey="secondInstallmentAmount" sort={sort} onSort={handleSort} align="right" className="px-4 py-3" />
                <SortableHeader label={t.installmentFees.normalTotal} sortKey="totalAmount" sort={sort} onSort={handleSort} align="right" className="px-4 py-3" />
                <SortableHeader label={t.installmentFees.discountedFullFee} sortKey="fullPaymentAmount" sort={sort} onSort={handleSort} align="right" className="px-4 py-3 text-[#065F46]" />
                <SortableHeader label={t.common.status} sortKey="isActive" sort={sort} onSort={handleSort} className="px-4 py-3" />
                <th scope="col" className="px-4 py-3 text-right">{t.common.actions}</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#E2E8F0]">
              {filteredItems.length === 0 ? (
                <tr>
                  <td colSpan={8} className="px-4 py-8 text-center text-xs text-[#64748B]">
                    No installment fee plans found. Use the form above to add one.
                  </td>
                </tr>
              ) : (
                filteredItems.map((f) => {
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
                      <td className="px-4 py-2.5 whitespace-nowrap">
                        <Badge variant={f.isActive ? "success" : "neutral"}>
                          {f.isActive ? t.common.active : t.common.inactive}
                        </Badge>
                      </td>
                      <td className="px-4 py-2.5 text-right whitespace-nowrap">
                        <Button size="sm" variant="outline" onClick={() => loadIntoForm(f)}>
                          <Edit3 className="h-3.5 w-3.5" aria-hidden="true" />
                          <span>{t.p2.edit}</span>
                        </Button>
                      </td>
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>
      </Card>
    </div>
  );
}
