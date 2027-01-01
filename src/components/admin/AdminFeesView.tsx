"use client";

import React, { useCallback, useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { SortableHeader, cycleSortState, type SortState } from "@/components/ui/SortableHeader";
import { sortRows } from "@/lib/table-sort";
import {
  Plus,
  Search,
  Wallet,
  Edit3,
  ShieldCheck,
  Download,
  Printer,
  CheckCircle2,
  AlertCircle,
} from "lucide-react";
import { Select } from "@/components/ui/Select";
import type { FeeSummary, PaymentMethod, PaymentStatus } from "@/lib/types";
import type { FeePlanMode, InstallmentNumber } from "@/lib/fees/installment-fees";
import { useI18n } from "@/components/providers/I18nProvider";
import { useToast } from "@/components/ui/ToastProvider";
import { cn, formatCurrencyINR, formatDate } from "@/lib/utils";
import { Badge, Button, Card, EmptyState, Input, PageHeader } from "@/components/ui/primitives";
import { Modal } from "@/components/ui/Modal";

interface AccountRow {
  studentUserId: string;
  studentCode: string;
  fullName: string;
  courseName: string | null;
  batchName: string | null;
  branch: string | null;
  academicCategory: "STANDARD" | "COLLEGE" | null;
  classLabel: string | null;
  academicYear: string;
  feeSnapshotLocked: boolean;
  summary: FeeSummary;
}

interface PaymentRow {
  id: string;
  amount: number;
  reversed_amount?: number;
  description: string;
  payment_method: PaymentMethod;
  reference_no: string | null;
  status: PaymentStatus;
  paid_at: string;
  edit_reason: string | null;
  student_name: string;
  student_code: string | null;
  payment_plan_type?: FeePlanMode | null;
  installment_number?: number | null;
}

export function AdminFeesView({
  totalExpected = 0,
  totalCollected = 0,
  outstanding = 0,
}: {
  totalExpected?: number;
  totalCollected?: number;
  outstanding?: number;
}) {
  const { t, locale } = useI18n();
  const { notify } = useToast();

  const [totals, setTotals] = useState({
    expected: totalExpected,
    collected: totalCollected,
    outstanding,
  });
  const [accounts, setAccounts] = useState<AccountRow[]>([]);
  const [payments, setPayments] = useState<PaymentRow[]>([]);
  type AccountSortKey = "student" | "classLabel" | "totalFees" | "paidFees" | "remainingFees" | "status";
  type PaymentSortKey = "paid_at" | "student_name" | "description" | "payment_method" | "status" | "amount";
  const DEFAULT_ACC_SORT: SortState<AccountSortKey> = { key: "student", dir: "asc" };
  const DEFAULT_PAY_SORT: SortState<PaymentSortKey> = { key: "paid_at", dir: "desc" };
  const [accSort, setAccSort] = useState<SortState<AccountSortKey>>(DEFAULT_ACC_SORT);
  const [paySort, setPaySort] = useState<SortState<PaymentSortKey>>(DEFAULT_PAY_SORT);

  const sortedAccounts = useMemo(
    () =>
      sortRows(accounts, accSort, {
        student: { type: "natural", get: (a) => a.studentCode },
        classLabel: { type: "natural", get: (a) => a.classLabel ?? a.courseName },
        totalFees: { type: "number", get: (a) => a.summary.totalFees },
        paidFees: { type: "number", get: (a) => a.summary.paidFees },
        remainingFees: { type: "number", get: (a) => a.summary.remainingFees },
        status: { type: "text", get: (a) => a.summary.status },
      }),
    [accounts, accSort]
  );

  const sortedPayments = useMemo(
    () =>
      sortRows(payments, paySort, {
        paid_at: { type: "date", get: (p) => p.paid_at },
        student_name: { type: "text", get: (p) => p.student_name },
        description: { type: "text", get: (p) => p.description },
        payment_method: { type: "text", get: (p) => p.payment_method },
        status: { type: "text", get: (p) => p.status },
        amount: { type: "number", get: (p) => p.amount },
      }),
    [payments, paySort]
  );

  const handleAccSort = (key: AccountSortKey) =>
    setAccSort((prev) => cycleSortState(prev, key, DEFAULT_ACC_SORT));
  const handlePaySort = (key: PaymentSortKey) =>
    setPaySort((prev) => cycleSortState(prev, key, DEFAULT_PAY_SORT));
  const [filterOptions, setFilterOptions] = useState<{
    academicYears: string[];
    classLabels: string[];
  }>({ academicYears: [], classLabels: [] });

  const [filter, setFilter] = useState("ALL");
  const [categoryFilter, setCategoryFilter] = useState("ALL");
  const [classFilter, setClassFilter] = useState("ALL");
  const [yearFilter, setYearFilter] = useState("ALL");
  const [q, setQ] = useState("");
  const [loading, setLoading] = useState(true);

  const [payModal, setPayModal] = useState<AccountRow | null>(null);
  const [confirmStep, setConfirmStep] = useState(false);
  const [submittingPay, setSubmittingPay] = useState(false);
  const [payError, setPayError] = useState<string | null>(null);
  const [payForm, setPayForm] = useState<{
    paymentPlanType: FeePlanMode;
    installmentNumber: InstallmentNumber;
    amount: string;
    description: string;
    paymentMethod: PaymentMethod;
    referenceNo: string;
    status: PaymentStatus;
  }>({
    paymentPlanType: "INSTALLMENT",
    installmentNumber: 1,
    amount: "",
    description: "",
    paymentMethod: "CASH",
    referenceNo: "",
    status: "CONFIRMED",
  });

  const [editPay, setEditPay] = useState<PaymentRow | null>(null);
  const [editForm, setEditForm] = useState({
    amount: "",
    description: "",
    status: "CONFIRMED" as PaymentStatus,
    editReason: "",
  });

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const sp = new URLSearchParams();
      if (q.trim()) sp.set("q", q.trim());
      if (filter !== "ALL") sp.set("status", filter);
      if (categoryFilter !== "ALL") sp.set("academicCategory", categoryFilter);
      if (classFilter !== "ALL") sp.set("classLabel", classFilter);
      if (yearFilter !== "ALL") sp.set("academicYear", yearFilter);
      const res = await fetch(`/api/admin/fees?${sp.toString()}`);
      if (!res.ok) throw new Error();
      const data = await res.json();
      setTotals(data.totals);
      setAccounts(data.accounts ?? []);
      setPayments(data.payments ?? []);
      if (data.filterOptions) {
        setFilterOptions(data.filterOptions);
      }
    } catch {
      notify(t.p2.actionFailed, "error");
    } finally {
      setLoading(false);
    }
  }, [q, filter, categoryFilter, classFilter, yearFilter, notify, t.p2.actionFailed]);

  useEffect(() => {
    const id = window.setTimeout(() => void load(), 150);
    return () => window.clearTimeout(id);
  }, [load]);

  function openPaymentModal(acc: AccountRow) {
    setPayModal(acc);
    setConfirmStep(false);
    setPayError(null);

    const inst = acc.summary.installmentState;
    if (inst) {
      const plan: FeePlanMode =
        inst.effectivePlanMode === "FULL_PAYMENT" ? "FULL_PAYMENT" : "INSTALLMENT";
      const instNum: InstallmentNumber =
        inst.firstInstallmentRemaining > 0 ? 1 : 2;
      const suggestedAmount =
        plan === "FULL_PAYMENT"
          ? inst.fullPaymentRemaining
          : instNum === 1
          ? inst.firstInstallmentRemaining
          : inst.secondInstallmentRemaining;
      const desc =
        plan === "FULL_PAYMENT"
          ? `Full Payment (Discounted) - Class ${inst.classLabel ?? ""}`.trim()
          : `${instNum === 1 ? "1st" : "2nd"} Installment - Class ${inst.classLabel ?? ""}`.trim();

      setPayForm({
        paymentPlanType: plan,
        installmentNumber: instNum,
        amount: suggestedAmount > 0 ? String(suggestedAmount) : "",
        description: desc,
        paymentMethod: "CASH",
        referenceNo: "",
        status: "CONFIRMED",
      });
    } else {
      setPayForm({
        paymentPlanType: "INSTALLMENT",
        installmentNumber: 1,
        amount: acc.summary.remainingFees > 0 ? String(acc.summary.remainingFees) : "",
        description: "",
        paymentMethod: "CASH",
        referenceNo: "",
        status: "CONFIRMED",
      });
    }
  }

  function switchPlan(plan: FeePlanMode, instNum: InstallmentNumber = payForm.installmentNumber) {
    if (!payModal) return;
    const inst = payModal.summary.installmentState;
    setPayError(null);
    if (!inst) return;
    const suggested =
      plan === "FULL_PAYMENT"
        ? inst.fullPaymentRemaining
        : instNum === 1
        ? inst.firstInstallmentRemaining
        : inst.secondInstallmentRemaining;
    const desc =
      plan === "FULL_PAYMENT"
        ? `Full Payment (Discounted) - Class ${inst.classLabel ?? ""}`.trim()
        : `${instNum === 1 ? "1st" : "2nd"} Installment - Class ${inst.classLabel ?? ""}`.trim();
    setPayForm((prev) => ({
      ...prev,
      paymentPlanType: plan,
      installmentNumber: instNum,
      amount: suggested > 0 ? String(suggested) : "",
      description: desc,
    }));
  }

  function mapPaymentError(code?: string, maxAllowed?: number): string {
    switch (code) {
      case "conflictingPaymentPlan":
        return t.installmentFees.errorPlanConflict;
      case "exceedsInstallmentBalance":
      case "exceedsFullPaymentBalance":
      case "exceedsTotalBalance":
        return `${t.installmentFees.errorExceedsBalance}${
          typeof maxAllowed === "number" ? ` (Max: ${formatCurrencyINR(maxAllowed, locale)})` : ""
        }`;
      case "totalFeesNotSet":
        return "Set total fees before recording payments.";
      case "accountAlreadyPaid":
        return t.installmentFees.errorAlreadyPaid;
      case "duplicatePaymentOrReference":
        return "Duplicate payment reference or idempotency key.";
      default:
        return t.p2.actionFailed;
    }
  }

  async function submitPayment() {
    if (!payModal) return;
    setSubmittingPay(true);
    setPayError(null);
    const hasInst = Boolean(payModal.summary.installmentState);
    try {
      const res = await fetch("/api/admin/fees/payments", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          "Idempotency-Key": `${payModal.studentUserId}-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`,
        },
        body: JSON.stringify({
          studentUserId: payModal.studentUserId,
          academicYear: payModal.academicYear,
          amount: Number(payForm.amount),
          description: payForm.description,
          paymentMethod: payForm.paymentMethod,
          referenceNo: payForm.referenceNo,
          status: payForm.status,
          ...(hasInst
            ? {
                paymentPlanType: payForm.paymentPlanType,
                installmentNumber:
                  payForm.paymentPlanType === "INSTALLMENT"
                    ? payForm.installmentNumber
                    : null,
              }
            : {}),
        }),
      });
      const data = await res.json().catch(() => ({}));
      if (res.ok) {
        setPayModal(null);
        setConfirmStep(false);
        notify(t.p2.createdSuccess, "success");
        void load();
      } else {
        const msg = mapPaymentError(data.error, data.maxAllowed);
        setPayError(msg);
        setConfirmStep(false);
        notify(msg, "error");
      }
    } finally {
      setSubmittingPay(false);
    }
  }

  async function submitEditPayment(e: React.FormEvent) {
    e.preventDefault();
    if (!editPay) return;
    if (editForm.editReason.trim().length < 2) {
      notify(t.p2.fees.editReasonRequired, "error");
      return;
    }
    const res = await fetch(`/api/admin/fees/payments/${editPay.id}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        amount: Number(editForm.amount),
        description: editForm.description,
        status: editForm.status,
        editReason: editForm.editReason.trim(),
      }),
    });
    const data = await res.json().catch(() => ({}));
    if (res.ok) {
      setEditPay(null);
      notify(t.p2.updatedSuccess, "success");
      void load();
    } else if (data.error === "useReversalForConfirmedPayment") {
      notify(t.installmentFees.confirmedPaymentsLocked, "error");
    } else {
      notify(t.p2.actionFailed, "error");
    }
  }

  const renderStatusBadge = (status: FeeSummary["status"]) => {
    switch (status) {
      case "PAID":
        return <Badge variant="success">{t.installmentFees.statusPaid}</Badge>;
      case "FIRST_INSTALLMENT_PAID":
        return <Badge variant="indigo">{t.installmentFees.statusFirstPaid}</Badge>;
      case "SECOND_INSTALLMENT_PAID":
        return <Badge variant="indigo">{t.installmentFees.statusSecondPaid}</Badge>;
      case "OVERPAID":
        return <Badge variant="purple">{t.p2.fees.overpaid}</Badge>;
      case "PARTIAL":
      case "PARTIALLY_PAID":
        return <Badge variant="warning">{t.installmentFees.statusPartiallyPaid}</Badge>;
      case "UNPAID":
        return <Badge variant="danger">{t.installmentFees.statusUnpaid}</Badge>;
      default:
        return <Badge variant="neutral">{t.student.feeStatusNotSet}</Badge>;
    }
  };

  const tabs = [
    { key: "ALL", label: t.admin.filterAll },
    { key: "PAID", label: t.admin.filterPaid },
    { key: "FIRST_INSTALLMENT_PAID", label: t.installmentFees.statusFirstPaid },
    { key: "PARTIALLY_PAID", label: t.admin.filterPartial },
    { key: "UNPAID", label: t.admin.filterUnpaid },
    { key: "OVERPAID", label: t.p2.fees.overpaid },
  ];

  const activeInst = payModal?.summary.installmentState ?? null;
  const maxAllowedForSelection = activeInst
    ? payForm.paymentPlanType === "FULL_PAYMENT"
      ? activeInst.fullPaymentRemaining
      : payForm.installmentNumber === 1
      ? activeInst.firstInstallmentRemaining
      : activeInst.secondInstallmentRemaining
    : payModal
    ? payModal.summary.remainingFees
    : null;

  return (
    <div className="space-y-6">
      <PageHeader
        title={t.admin.feesTitle}
        subtitle={t.admin.feesSubtitle}
        action={
          <a
            href="/api/admin/fees/export"
            className="inline-flex min-h-[44px] items-center justify-center gap-2 rounded-xl border border-[#CBD5E1] bg-white px-4 py-2 text-sm font-semibold text-[#0B1B5B] shadow-xs transition-colors hover:bg-[#E0E7FF]/40 svc-focus"
          >
            <Download className="h-4 w-4" aria-hidden="true" />
            <span>{t.installmentFees.exportCsv}</span>
          </a>
        }
      />

      <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 sm:gap-4">
        <Card accent="indigo" className="p-4 sm:p-5">
          <p className="text-[11px] font-medium text-[#64748B] sm:text-xs">{t.admin.stats.expectedFees}</p>
          <p className="mt-1 text-lg font-extrabold text-[#0B1B5B] tabular-nums sm:mt-1.5 sm:text-2xl">
            {formatCurrencyINR(totals.expected, locale)}
          </p>
        </Card>
        <Card className="border-[#A7F3D0] bg-[#ECFDF5]/60 p-4 sm:p-5">
          <p className="text-[11px] font-medium text-[#065F46] sm:text-xs">{t.admin.stats.collectedFees}</p>
          <p className="mt-1 text-lg font-extrabold text-[#047857] tabular-nums sm:mt-1.5 sm:text-2xl">
            {formatCurrencyINR(totals.collected, locale)}
          </p>
        </Card>
        <Card accent="gold" className="col-span-2 border-[#FDE68A] bg-[#FFFBEB]/70 p-4 sm:col-span-1 sm:p-5">
          <p className="text-[11px] font-medium text-[#92400E] sm:text-xs">{t.admin.stats.outstandingFees}</p>
          <p className="mt-1 text-lg font-extrabold text-[#B45309] tabular-nums sm:mt-1.5 sm:text-2xl">
            {formatCurrencyINR(totals.outstanding, locale)}
          </p>
        </Card>
      </div>

      {/* Filters — Premium Unified Toolbar Card */}
      <Card className="p-3.5 sm:p-4 space-y-3">
        <div className="flex flex-nowrap items-center gap-2 overflow-x-auto pb-1 sm:flex-wrap sm:overflow-visible sm:pb-0">
          {tabs.map((tab) => (
            <button
              key={tab.key}
              type="button"
              onClick={() => setFilter(tab.key)}
              className={cn(
                "min-h-[36px] shrink-0 whitespace-nowrap rounded-full border px-3.5 text-xs font-bold transition-all cursor-pointer svc-focus",
                filter === tab.key
                  ? "border-[#0B1B5B] bg-[#0B1B5B] text-white shadow-xs"
                  : "border-[#E2E8F0] bg-[#F8FAFC] text-[#475569] hover:border-[#0B1B5B]/40 hover:bg-white"
              )}
            >
              {tab.label}
            </button>
          ))}
        </div>

        <div className="flex flex-col gap-2.5 border-t border-[#E2E8F0]/80 pt-3 xl:flex-row xl:items-center">
          <div className="relative flex-1 min-w-0">
            <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-[#64748B]" />
            <Input
              value={q}
              onChange={(e) => setQ(e.target.value)}
              placeholder={t.admin.studentSearchPlaceholder}
              className="pl-9"
            />
          </div>
          <div className="grid grid-cols-2 gap-2 sm:grid-cols-3 xl:flex xl:items-center xl:shrink-0">
            <div className="xl:w-[165px]">
              <Select
                value={categoryFilter}
                onChange={(e) => setCategoryFilter(e.target.value)}
                className="text-xs"
              >
                <option value="ALL">{t.installmentFees.allCategories}</option>
                <option value="STANDARD">STANDARD</option>
                <option value="COLLEGE">COLLEGE</option>
              </Select>
            </div>
            <div className="xl:w-[155px]">
              <Select
                value={classFilter}
                onChange={(e) => setClassFilter(e.target.value)}
                className="text-xs"
              >
                <option value="ALL">{t.installmentFees.allClasses}</option>
                {filterOptions.classLabels.map((cls) => (
                  <option key={cls} value={cls}>
                    {cls}
                  </option>
                ))}
              </Select>
            </div>
            <div className="col-span-2 sm:col-span-1 xl:w-[140px]">
              <Select
                value={yearFilter}
                onChange={(e) => setYearFilter(e.target.value)}
                className="text-xs"
              >
                <option value="ALL">{t.installmentFees.allYears}</option>
                {filterOptions.academicYears.map((yr) => (
                  <option key={yr} value={yr}>
                    {yr}
                  </option>
                ))}
              </Select>
            </div>
          </div>
        </div>
      </Card>

      {/* Student Fee Accounts — Zero-Scroll Mobile Cards + Desktop Table */}
      <div className="space-y-3 md:hidden">
        {!loading &&
          accounts.map((a) => {
            const inst = a.summary.installmentState;
            const disabled = inst
              ? inst.status === "PAID" && inst.remainingBalance <= 0
              : a.summary.totalFees <= 0 || a.summary.remainingFees <= 0;
            return (
              <Card key={a.studentUserId} className="p-4 space-y-3">
                <div className="flex items-start justify-between gap-2.5">
                  <div className="min-w-0">
                    <Link
                      href={`/admin/students/${a.studentUserId}`}
                      className="block truncate text-sm font-extrabold text-[#0B1B5B] hover:underline"
                    >
                      {a.fullName}
                    </Link>
                    <p className="mt-0.5 text-[11px] font-medium text-[#64748B]">
                      <span className="font-mono">{a.studentCode}</span> • {a.academicYear}
                    </p>
                  </div>
                  <div className="shrink-0">{renderStatusBadge(a.summary.status)}</div>
                </div>

                <div className="flex flex-wrap items-center gap-1.5">
                  {a.classLabel ? (
                    <Badge variant={a.academicCategory === "COLLEGE" ? "purple" : "indigo"}>
                      {a.academicCategory} • {a.classLabel}
                    </Badge>
                  ) : (
                    <Badge variant="neutral">{a.courseName || t.common.notAssigned}</Badge>
                  )}
                  {a.branch && (
                    <span className="rounded-full border border-[#E2E8F0] bg-[#F8FAFC] px-2.5 py-0.5 text-[10px] font-semibold text-[#475569]">
                      {a.branch}
                    </span>
                  )}
                  {!inst && (
                    <span className="rounded-full border border-[#E2E8F0] bg-[#F8FAFC] px-2.5 py-0.5 text-[10px] font-semibold text-[#64748B]">
                      Legacy
                    </span>
                  )}
                  {inst?.effectivePlanMode === "FULL_PAYMENT" && (
                    <span className="rounded-full bg-[#ECFDF5] px-2.5 py-0.5 text-[10px] font-bold text-[#047857]">
                      {t.installmentFees.fullPaymentMode}
                    </span>
                  )}
                </div>

                <div className="grid grid-cols-3 gap-2 text-center">
                  <div className="rounded-xl border border-[#E2E8F0] bg-[#F8FAFC] px-2 py-2">
                    <p className="text-[10px] font-semibold uppercase tracking-wide text-[#64748B]">
                      {t.student.totalFees}
                    </p>
                    <p className="mt-0.5 text-xs font-extrabold text-[#0B1B5B] tabular-nums">
                      {formatCurrencyINR(a.summary.totalFees, locale)}
                    </p>
                  </div>
                  <div className="rounded-xl border border-[#A7F3D0] bg-[#ECFDF5]/70 px-2 py-2">
                    <p className="text-[10px] font-semibold uppercase tracking-wide text-[#065F46]">
                      {t.student.paidFees}
                    </p>
                    <p className="mt-0.5 text-xs font-extrabold text-[#047857] tabular-nums">
                      {formatCurrencyINR(a.summary.paidFees, locale)}
                    </p>
                  </div>
                  <div className="rounded-xl border border-[#FDE68A] bg-[#FFFBEB]/80 px-2 py-2">
                    <p className="text-[10px] font-semibold uppercase tracking-wide text-[#92400E]">
                      {t.student.remainingFees}
                    </p>
                    <p className="mt-0.5 text-xs font-extrabold text-[#B45309] tabular-nums">
                      {formatCurrencyINR(a.summary.remainingFees, locale)}
                    </p>
                  </div>
                </div>

                {inst && (
                  <div className="grid grid-cols-2 gap-2 rounded-xl border border-[#E2E8F0]/80 bg-[#F8FAFC]/80 px-3 py-2 text-[11px]">
                    <p className="text-[#334155] tabular-nums">
                      <span className="font-semibold text-[#64748B]">1st:</span>{" "}
                      {formatCurrencyINR(inst.firstInstallmentPaid, locale)} /{" "}
                      {formatCurrencyINR(inst.firstInstallmentAmount, locale)}
                    </p>
                    <p className="text-[#334155] tabular-nums">
                      <span className="font-semibold text-[#64748B]">2nd:</span>{" "}
                      {formatCurrencyINR(inst.secondInstallmentPaid, locale)} /{" "}
                      {formatCurrencyINR(inst.secondInstallmentAmount, locale)}
                    </p>
                  </div>
                )}

                <Button
                  size="sm"
                  variant="gold"
                  disabled={disabled}
                  onClick={() => openPaymentModal(a)}
                  className="w-full min-h-[42px] justify-center font-bold"
                >
                  <Plus className="h-4 w-4" aria-hidden="true" />
                  <span>{t.p2.fees.recordPayment}</span>
                </Button>
              </Card>
            );
          })}
        {!loading && accounts.length === 0 && (
          <Card className="p-6">
            <EmptyState
              icon={<Wallet className="h-5 w-5" />}
              title={t.p2.noRecords}
              description={t.student.noPaymentsBody}
            />
          </Card>
        )}
      </div>

      {/* Student Fee Accounts Table (Desktop) */}
      <Card className="hidden md:block p-0 overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead className="border-b border-[#E2E8F0] bg-[#F8FAFC] text-[#475569]">
              <tr>
                <SortableHeader label={t.p2.fees.studentColumn} sortKey="student" sort={accSort} onSort={handleAccSort} className="px-4 py-3" />
                <SortableHeader label={t.installmentFees.classLabel} sortKey="classLabel" sort={accSort} onSort={handleAccSort} className="px-4 py-3" />
                <th scope="col" className="px-4 py-3 font-semibold">{t.installmentFees.installmentBreakdown}</th>
                <SortableHeader label={t.student.totalFees} sortKey="totalFees" sort={accSort} onSort={handleAccSort} className="px-4 py-3" />
                <SortableHeader label={t.student.paidFees} sortKey="paidFees" sort={accSort} onSort={handleAccSort} className="px-4 py-3" />
                <SortableHeader label={t.student.remainingFees} sortKey="remainingFees" sort={accSort} onSort={handleAccSort} className="px-4 py-3" />
                <SortableHeader label={t.common.status} sortKey="status" sort={accSort} onSort={handleAccSort} className="px-4 py-3" />
                <th scope="col" className="px-4 py-3 font-semibold text-right">{t.common.actions}</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#E2E8F0]">
              {!loading &&
                sortedAccounts.map((a) => {
                  const inst = a.summary.installmentState;
                  return (
                    <tr key={a.studentUserId} className="hover:bg-[#F8FAFC]">
                      <td className="px-4 py-3">
                        <Link
                          href={`/admin/students/${a.studentUserId}`}
                          className="font-bold text-[#0B1B5B] hover:underline"
                        >
                          {a.fullName}
                        </Link>
                        <p className="text-[11px] text-[#64748B]">
                          {a.studentCode} • {a.academicYear}
                        </p>
                      </td>
                      <td className="px-4 py-3 whitespace-nowrap">
                        {a.classLabel ? (
                          <div>
                            <Badge variant={a.academicCategory === "COLLEGE" ? "purple" : "indigo"}>
                              {a.academicCategory} • {a.classLabel}
                            </Badge>
                            {a.branch && (
                              <p className="mt-0.5 text-[10px] text-[#64748B]">{a.branch}</p>
                            )}
                          </div>
                        ) : (
                          <span className="text-[#64748B]">{a.courseName || t.common.notAssigned}</span>
                        )}
                      </td>
                      <td className="px-4 py-3 whitespace-nowrap">
                        {inst ? (
                          <div className="space-y-0.5 text-[11px]">
                            <p className="text-[#334155]">
                              1st: {formatCurrencyINR(inst.firstInstallmentPaid, locale)} /{" "}
                              {formatCurrencyINR(inst.firstInstallmentAmount, locale)}
                            </p>
                            <p className="text-[#334155]">
                              2nd: {formatCurrencyINR(inst.secondInstallmentPaid, locale)} /{" "}
                              {formatCurrencyINR(inst.secondInstallmentAmount, locale)}
                            </p>
                            <p className="font-semibold text-[#0B1B5B]">
                              Full: {formatCurrencyINR(inst.fullPaymentDiscountAmount, locale)}
                            </p>
                          </div>
                        ) : (
                          <span className="text-[11px] text-[#94A3B8]">Legacy</span>
                        )}
                      </td>
                      <td className="px-4 py-3 font-semibold whitespace-nowrap tabular-nums">
                        {formatCurrencyINR(a.summary.totalFees, locale)}
                        {inst?.effectivePlanMode === "FULL_PAYMENT" && (
                          <p className="text-[10px] font-semibold text-[#059669]">
                            {t.installmentFees.fullPaymentMode}
                          </p>
                        )}
                      </td>
                      <td className="px-4 py-3 font-semibold text-[#047857] whitespace-nowrap tabular-nums">
                        {formatCurrencyINR(a.summary.paidFees, locale)}
                      </td>
                      <td className="px-4 py-3 font-semibold text-[#B45309] whitespace-nowrap tabular-nums">
                        {formatCurrencyINR(a.summary.remainingFees, locale)}
                      </td>
                      <td className="px-4 py-3 whitespace-nowrap">
                        {renderStatusBadge(a.summary.status)}
                      </td>
                      <td className="px-4 py-3 text-right whitespace-nowrap">
                        <Button
                          size="sm"
                          variant="gold"
                          disabled={
                            inst
                              ? inst.status === "PAID" && inst.remainingBalance <= 0
                              : a.summary.totalFees <= 0 || a.summary.remainingFees <= 0
                          }
                          onClick={() => openPaymentModal(a)}
                        >
                          <Plus className="h-3.5 w-3.5" />
                          <span>{t.p2.fees.recordPayment}</span>
                        </Button>
                      </td>
                    </tr>
                  );
                })}
            </tbody>
          </table>
        </div>
        {!loading && accounts.length === 0 && (
          <div className="p-6">
            <EmptyState
              icon={<Wallet className="h-5 w-5" />}
              title={t.p2.noRecords}
              description={t.student.noPaymentsBody}
            />
          </div>
        )}
      </Card>

      {/* Recent Payment Records — Zero-Scroll Mobile Cards + Desktop Table */}
      <Card className="p-0 overflow-hidden">
        <div className="flex items-center justify-between gap-2 border-b border-[#E2E8F0] px-4 py-3.5">
          <div className="flex items-center gap-2">
            <ShieldCheck className="h-4 w-4 text-[#0B1B5B]" />
            <h2 className="text-sm font-bold text-[#0B1B5B]">{t.p2.fees.recentPayments}</h2>
          </div>
          <span className="rounded-full bg-[#F1F5F9] px-2.5 py-0.5 text-[11px] font-bold text-[#475569] tabular-nums">
            {payments.length}
          </span>
        </div>

        {/* Mobile Cards */}
        <div className="divide-y divide-[#E2E8F0] md:hidden">
          {payments.map((p) => (
            <div key={p.id} className="p-4 space-y-2.5">
              <div className="flex items-start justify-between gap-3">
                <div className="min-w-0">
                  <p className="truncate text-sm font-extrabold text-[#0F172A]">
                    {p.student_name}
                  </p>
                  <p className="mt-0.5 text-[11px] text-[#64748B]">
                    {formatDate(p.paid_at, locale)} • {t.p2.fees.methods[p.payment_method]}
                  </p>
                </div>
                <div className="text-right shrink-0">
                  <p className="text-sm font-extrabold text-[#0B1B5B] tabular-nums">
                    {formatCurrencyINR(p.amount, locale)}
                  </p>
                  <div className="mt-0.5">
                    <Badge variant={p.status === "CONFIRMED" ? "success" : "neutral"}>
                      {t.p2.fees.statuses[p.status]}
                    </Badge>
                  </div>
                </div>
              </div>

              <div className="flex flex-wrap items-center gap-1.5 text-[11px] text-[#475569]">
                {p.payment_plan_type === "FULL_PAYMENT" ? (
                  <Badge variant="success">{t.installmentFees.fullPaymentMode}</Badge>
                ) : p.payment_plan_type === "INSTALLMENT" ? (
                  <Badge variant="indigo">
                    {p.installment_number === 1
                      ? t.installmentFees.firstInstallment
                      : t.installmentFees.secondInstallment}
                  </Badge>
                ) : null}
                <span className="truncate">{p.description}</span>
              </div>

              {(p.reference_no || p.edit_reason) && (
                <div className="rounded-lg bg-[#F8FAFC] px-2.5 py-1.5 text-[10.5px] text-[#64748B] space-y-0.5">
                  {p.reference_no && (
                    <p className="font-mono">Ref: {p.reference_no}</p>
                  )}
                  {p.edit_reason && <p>↳ {p.edit_reason}</p>}
                </div>
              )}

              <div className="flex items-center gap-2 pt-0.5">
                {p.status === "CONFIRMED" && (
                  <Link
                    href={`/receipts/${p.id}`}
                    className="inline-flex min-h-[38px] flex-1 items-center justify-center gap-1.5 rounded-xl border border-[#0B1B5B]/20 bg-[#EEF2FF]/60 px-3 text-xs font-bold text-[#0B1B5B] transition-colors hover:bg-[#E0E7FF]"
                  >
                    <Printer className="h-3.5 w-3.5" aria-hidden="true" />
                    <span>{t.installmentFees.receiptPrefix}</span>
                  </Link>
                )}
                <Button
                  size="sm"
                  variant="outline"
                  className={cn(
                    "min-h-[38px] justify-center",
                    p.status === "CONFIRMED" ? "flex-1" : "w-full"
                  )}
                  onClick={() => {
                    setEditPay(p);
                    setEditForm({
                      amount: String(p.amount),
                      description: p.description,
                      status: p.status,
                      editReason: "",
                    });
                  }}
                >
                  <Edit3 className="h-3.5 w-3.5" />
                  <span>{t.p2.edit}</span>
                </Button>
              </div>
            </div>
          ))}
          {payments.length === 0 && (
            <div className="px-4 py-8 text-center text-xs text-[#64748B]">
              {t.student.noPaymentsTitle}
            </div>
          )}
        </div>

        {/* Desktop Table */}
        <div className="hidden md:block overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead className="border-b border-[#E2E8F0] bg-[#F8FAFC] text-[#475569]">
              <tr>
                <SortableHeader label={t.p2.fees.dateColumn} sortKey="paid_at" sort={paySort} onSort={handlePaySort} className="px-4 py-2.5" />
                <SortableHeader label={t.p2.fees.studentColumn} sortKey="student_name" sort={paySort} onSort={handlePaySort} className="px-4 py-2.5" />
                <SortableHeader label={t.common.description} sortKey="description" sort={paySort} onSort={handlePaySort} className="px-4 py-2.5" />
                <th scope="col" className="px-4 py-2.5 font-semibold">{t.installmentFees.paymentMode}</th>
                <SortableHeader label={t.p2.fees.method} sortKey="payment_method" sort={paySort} onSort={handlePaySort} className="px-4 py-2.5" />
                <SortableHeader label={t.common.status} sortKey="status" sort={paySort} onSort={handlePaySort} className="px-4 py-2.5" />
                <SortableHeader label={t.p2.fees.amount} sortKey="amount" sort={paySort} onSort={handlePaySort} align="right" className="px-4 py-2.5" />
                <th scope="col" className="px-4 py-2.5 font-semibold text-right">{t.common.actions}</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#E2E8F0]">
              {sortedPayments.map((p) => (
                <tr key={p.id}>
                  <td className="px-4 py-2.5 whitespace-nowrap">{formatDate(p.paid_at, locale)}</td>
                  <td className="px-4 py-2.5 font-semibold whitespace-nowrap">{p.student_name}</td>
                  <td className="px-4 py-2.5">
                    {p.description}
                    {p.reference_no && (
                      <p className="font-mono text-[10px] text-[#64748B]">Ref: {p.reference_no}</p>
                    )}
                    {p.edit_reason && (
                      <p className="text-[10px] text-[#64748B]">↳ {p.edit_reason}</p>
                    )}
                  </td>
                  <td className="px-4 py-2.5 whitespace-nowrap">
                    {p.payment_plan_type === "FULL_PAYMENT" ? (
                      <Badge variant="success">{t.installmentFees.fullPaymentMode}</Badge>
                    ) : p.payment_plan_type === "INSTALLMENT" ? (
                      <Badge variant="indigo">
                        {p.installment_number === 1
                          ? t.installmentFees.firstInstallment
                          : t.installmentFees.secondInstallment}
                      </Badge>
                    ) : (
                      <span className="text-[#94A3B8]">—</span>
                    )}
                  </td>
                  <td className="px-4 py-2.5 whitespace-nowrap">
                    {t.p2.fees.methods[p.payment_method]}
                  </td>
                  <td className="px-4 py-2.5 whitespace-nowrap">
                    <Badge variant={p.status === "CONFIRMED" ? "success" : "neutral"}>
                      {t.p2.fees.statuses[p.status]}
                    </Badge>
                  </td>
                  <td className="px-4 py-2.5 text-right font-bold text-[#0B1B5B] whitespace-nowrap tabular-nums">
                    {formatCurrencyINR(p.amount, locale)}
                  </td>
                  <td className="px-4 py-2.5 text-right whitespace-nowrap">
                    <div className="inline-flex items-center gap-1.5">
                      {p.status === "CONFIRMED" && (
                        <Link
                          href={`/receipts/${p.id}`}
                          className="inline-flex min-h-[34px] items-center gap-1 rounded-lg border border-[#CBD5E1] px-2.5 text-[11px] font-bold text-[#0B1B5B] hover:bg-[#E0E7FF]/40"
                        >
                          <Printer className="h-3.5 w-3.5" aria-hidden="true" />
                        </Link>
                      )}
                      <Button
                        size="sm"
                        variant="outline"
                        onClick={() => {
                          setEditPay(p);
                          setEditForm({
                            amount: String(p.amount),
                            description: p.description,
                            status: p.status,
                            editReason: "",
                          });
                        }}
                      >
                        <Edit3 className="h-3.5 w-3.5" />
                        <span>{t.p2.edit}</span>
                      </Button>
                    </div>
                  </td>
                </tr>
              ))}
              {payments.length === 0 && (
                <tr>
                  <td colSpan={8} className="px-4 py-6 text-center text-[#64748B]">
                    {t.student.noPaymentsTitle}
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      </Card>

      {/* Record Payment Modal (Installment / Discounted Full Payment + Confirm Step) */}
      <Modal
        open={Boolean(payModal)}
        onClose={() => {
          setPayModal(null);
          setConfirmStep(false);
          setPayError(null);
        }}
        title={confirmStep ? t.installmentFees.confirmPaymentTitle : t.p2.fees.recordPayment}
        subtitle={
          payModal
            ? `${payModal.fullName} (${payModal.studentCode})${
                payModal.classLabel ? ` • ${payModal.academicCategory} ${payModal.classLabel}` : ""
              }`
            : undefined
        }
        size="md"
      >
        {confirmStep ? (
          <div className="space-y-4">
            <p className="text-xs text-[#475569]">{t.installmentFees.confirmPaymentBody}</p>
            <div className="rounded-xl border border-[#F4B400]/50 bg-[#FFFBEB] p-4 space-y-2 text-xs">
              <div className="flex justify-between">
                <span className="text-[#64748B]">{t.installmentFees.paymentMode}</span>
                <span className="font-bold text-[#0B1B5B]">
                  {activeInst
                    ? payForm.paymentPlanType === "FULL_PAYMENT"
                      ? t.installmentFees.fullPaymentMode
                      : payForm.installmentNumber === 1
                      ? t.installmentFees.firstInstallment
                      : t.installmentFees.secondInstallment
                    : t.p2.fees.methods[payForm.paymentMethod]}
                </span>
              </div>
              <div className="flex justify-between">
                <span className="text-[#64748B]">{t.p2.fees.amount}</span>
                <span className="text-base font-extrabold text-[#0B1B5B] tabular-nums">
                  {formatCurrencyINR(Number(payForm.amount || 0), locale)}
                </span>
              </div>
              <div className="flex justify-between">
                <span className="text-[#64748B]">{t.p2.fees.method}</span>
                <span className="font-semibold text-[#0F172A]">
                  {t.p2.fees.methods[payForm.paymentMethod]}
                </span>
              </div>
              {payForm.referenceNo && (
                <div className="flex justify-between">
                  <span className="text-[#64748B]">{t.p2.fees.referenceNo}</span>
                  <span className="font-mono text-[#0F172A]">{payForm.referenceNo}</span>
                </div>
              )}
              <div className="flex justify-between">
                <span className="text-[#64748B]">{t.common.description}</span>
                <span className="font-semibold text-[#0F172A] text-right">{payForm.description}</span>
              </div>
            </div>
            <div className="flex justify-end gap-2 pt-2">
              <Button
                type="button"
                variant="outline"
                onClick={() => setConfirmStep(false)}
                disabled={submittingPay}
              >
                {t.installmentFees.backToEdit}
              </Button>
              <Button
                type="button"
                variant="gold"
                loading={submittingPay}
                onClick={() => void submitPayment()}
              >
                <CheckCircle2 className="h-4 w-4" />
                <span>{t.installmentFees.confirmAndRecord}</span>
              </Button>
            </div>
          </div>
        ) : (
          <form
            onSubmit={(e) => {
              e.preventDefault();
              setPayError(null);
              const amt = Number(payForm.amount);
              if (!Number.isFinite(amt) || amt <= 0) {
                setPayError("Enter a valid positive amount.");
                return;
              }
              if (maxAllowedForSelection !== null && payForm.status === "CONFIRMED" && amt > maxAllowedForSelection) {
                setPayError(
                  `${t.installmentFees.errorExceedsBalance} (Max: ${formatCurrencyINR(maxAllowedForSelection, locale)})`
                );
                return;
              }
              setConfirmStep(true);
            }}
            className="space-y-4"
          >
            {activeInst && (
              <div className="space-y-3">
                <label className="block text-xs font-bold text-[#0B1B5B]">
                  {t.installmentFees.paymentMode}
                </label>
                <div className="grid grid-cols-2 gap-2">
                  <button
                    type="button"
                    disabled={activeInst.fullPaymentPaid > 0}
                    onClick={() => switchPlan("INSTALLMENT", payForm.installmentNumber)}
                    className={cn(
                      "rounded-xl border p-3 text-left text-xs transition-all cursor-pointer disabled:opacity-45 disabled:cursor-not-allowed",
                      payForm.paymentPlanType === "INSTALLMENT"
                        ? "border-[#0B1B5B] bg-[#E0E7FF]/50 text-[#0B1B5B] font-bold"
                        : "border-[#CBD5E1] bg-white text-[#475569]"
                    )}
                  >
                    <p>{t.installmentFees.installmentMode}</p>
                    <p className="mt-0.5 text-[11px] font-semibold tabular-nums">
                      {formatCurrencyINR(activeInst.installmentTotalAmount, locale)}
                    </p>
                  </button>
                  <button
                    type="button"
                    disabled={activeInst.installmentPaidTotal > 0}
                    onClick={() => switchPlan("FULL_PAYMENT")}
                    className={cn(
                      "rounded-xl border p-3 text-left text-xs transition-all cursor-pointer disabled:opacity-45 disabled:cursor-not-allowed",
                      payForm.paymentPlanType === "FULL_PAYMENT"
                        ? "border-[#059669] bg-[#ECFDF5] text-[#065F46] font-bold"
                        : "border-[#CBD5E1] bg-white text-[#475569]"
                    )}
                  >
                    <p>{t.installmentFees.fullPaymentMode}</p>
                    <p className="mt-0.5 text-[11px] font-semibold tabular-nums">
                      {formatCurrencyINR(activeInst.fullPaymentDiscountAmount, locale)} (
                      {t.installmentFees.saveDiscount}{" "}
                      {formatCurrencyINR(activeInst.discountSavings, locale)})
                    </p>
                  </button>
                </div>

                {payForm.paymentPlanType === "INSTALLMENT" && (
                  <div className="grid grid-cols-2 gap-2">
                    {([1, 2] as const).map((num) => {
                      const due =
                        num === 1
                          ? activeInst.firstInstallmentAmount
                          : activeInst.secondInstallmentAmount;
                      const rem =
                        num === 1
                          ? activeInst.firstInstallmentRemaining
                          : activeInst.secondInstallmentRemaining;
                      const done = rem <= 0;
                      return (
                        <button
                          key={num}
                          type="button"
                          disabled={done}
                          onClick={() => switchPlan("INSTALLMENT", num)}
                          className={cn(
                            "rounded-xl border px-3 py-2.5 text-left text-xs transition-all cursor-pointer disabled:opacity-50 disabled:cursor-not-allowed",
                            payForm.installmentNumber === num && !done
                              ? "border-[#F4B400] bg-[#FFFBEB] font-bold text-[#0B1B5B]"
                              : "border-[#E2E8F0] bg-[#F8FAFC] text-[#334155]"
                          )}
                        >
                          <p>
                            {num === 1
                              ? t.installmentFees.firstInstallment
                              : t.installmentFees.secondInstallment}
                          </p>
                          <p className="text-[11px] tabular-nums text-[#64748B]">
                            {t.installmentFees.remainingLabel}: {formatCurrencyINR(rem, locale)} /{" "}
                            {formatCurrencyINR(due, locale)}
                          </p>
                        </button>
                      );
                    })}
                  </div>
                )}

                {maxAllowedForSelection !== null && (
                  <p className="text-[11px] font-semibold text-[#0B1B5B]">
                    {payForm.paymentPlanType === "FULL_PAYMENT"
                      ? t.installmentFees.fullPaymentBalance
                      : t.installmentFees.installmentBalance}
                    : <span className="tabular-nums">{formatCurrencyINR(maxAllowedForSelection, locale)}</span>
                  </p>
                )}
              </div>
            )}

            {payError && (
              <div className="flex items-start gap-2 rounded-xl border border-[#DC2626]/30 bg-[#FEF2F2] p-3 text-xs text-[#991B1B]">
                <AlertCircle className="h-4 w-4 shrink-0 mt-0.5" />
                <span>{payError}</span>
              </div>
            )}

            <div>
              <label className="mb-1 block text-xs font-semibold">{t.p2.fees.amount} *</label>
              <Input
                type="number"
                min={1}
                step="0.01"
                max={maxAllowedForSelection ?? undefined}
                required
                value={payForm.amount}
                onChange={(e) => setPayForm({ ...payForm, amount: e.target.value })}
              />
            </div>
            <div>
              <label className="mb-1 block text-xs font-semibold">{t.common.description} *</label>
              <Input
                required
                value={payForm.description}
                onChange={(e) => setPayForm({ ...payForm, description: e.target.value })}
              />
            </div>
            <div className="grid grid-cols-2 gap-2">
              <div>
                <label className="mb-1 block text-xs font-semibold">{t.p2.fees.method}</label>
                <Select
                  value={payForm.paymentMethod}
                  onChange={(e) =>
                    setPayForm({ ...payForm, paymentMethod: e.target.value as PaymentMethod })
                  }
                  className="min-h-[44px] w-full rounded-xl border border-[#CBD5E1] bg-white px-3 text-xs"
                >
                  {(["CASH", "UPI", "BANK_TRANSFER", "CHEQUE", "OTHER"] as const).map((m) => (
                    <option key={m} value={m}>
                      {t.p2.fees.methods[m]}
                    </option>
                  ))}
                </Select>
              </div>
              <div>
                <label className="mb-1 block text-xs font-semibold">{t.common.status}</label>
                <Select
                  value={payForm.status}
                  onChange={(e) =>
                    setPayForm({ ...payForm, status: e.target.value as PaymentStatus })
                  }
                  className="min-h-[44px] w-full rounded-xl border border-[#CBD5E1] bg-white px-3 text-xs"
                >
                  {(["CONFIRMED", "PENDING", "REJECTED"] as const).map((s) => (
                    <option key={s} value={s}>
                      {t.p2.fees.statuses[s]}
                    </option>
                  ))}
                </Select>
              </div>
            </div>
            <div>
              <label className="mb-1 block text-xs font-semibold">{t.p2.fees.referenceNo}</label>
              <Input
                value={payForm.referenceNo}
                onChange={(e) => setPayForm({ ...payForm, referenceNo: e.target.value })}
              />
            </div>
            <div className="flex justify-end gap-2 pt-2">
              <Button type="button" variant="outline" onClick={() => setPayModal(null)}>
                {t.p2.cancel}
              </Button>
              <Button type="submit" variant="gold">
                {t.p2.create}
              </Button>
            </div>
          </form>
        )}
      </Modal>

      {/* Edit Payment Modal (Audit reason required; confirmed amount/status locked) */}
      <Modal
        open={Boolean(editPay)}
        onClose={() => setEditPay(null)}
        title={t.p2.fees.editPayment}
        subtitle={t.p2.fees.auditTrail}
        size="sm"
      >
        <form onSubmit={submitEditPayment} className="space-y-3.5">
          {editPay?.status === "CONFIRMED" && (
            <div className="rounded-xl border border-[#F4B400]/40 bg-[#FFFBEB] p-3 text-xs text-[#92400E]">
              {t.installmentFees.confirmedPaymentsLocked}
            </div>
          )}
          <div>
            <label className="mb-1 block text-xs font-semibold">{t.p2.fees.amount} *</label>
            <Input
              type="number"
              min={1}
              required
              disabled={editPay?.status === "CONFIRMED"}
              value={editForm.amount}
              onChange={(e) => setEditForm({ ...editForm, amount: e.target.value })}
            />
          </div>
          <div>
            <label className="mb-1 block text-xs font-semibold">{t.common.description} *</label>
            <Input
              required
              value={editForm.description}
              onChange={(e) => setEditForm({ ...editForm, description: e.target.value })}
            />
          </div>
          <div>
            <label className="mb-1 block text-xs font-semibold">{t.common.status}</label>
            <Select
              disabled={editPay?.status === "CONFIRMED"}
              value={editForm.status}
              onChange={(e) => setEditForm({ ...editForm, status: e.target.value as PaymentStatus })}
              className="min-h-[44px] w-full rounded-xl border border-[#CBD5E1] bg-white px-3 text-xs disabled:opacity-60"
            >
              {(["CONFIRMED", "PENDING", "REJECTED", "REFUNDED", "VOIDED"] as const).map((s) => (
                <option key={s} value={s}>
                  {t.p2.fees.statuses[s]}
                </option>
              ))}
            </Select>
          </div>
          <div>
            <label className="mb-1 block text-xs font-semibold">{t.p2.fees.reason} *</label>
            <Input
              required
              value={editForm.editReason}
              onChange={(e) => setEditForm({ ...editForm, editReason: e.target.value })}
            />
          </div>
          <div className="flex justify-end gap-2 pt-2">
            <Button type="button" variant="outline" onClick={() => setEditPay(null)}>
              {t.p2.cancel}
            </Button>
            <Button type="submit" variant="primary">
              {t.p2.save}
            </Button>
          </div>
        </form>
      </Modal>
    </div>
  );
}
