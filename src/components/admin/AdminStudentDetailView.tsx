"use client";

import React, { useCallback, useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { SortableHeader, cycleSortState, type SortState } from "@/components/ui/SortableHeader";
import { sortRows } from "@/lib/table-sort";
import { KeyRound, ShieldAlert, Wallet, Plus, Copy, Check, Phone, Mail, ClipboardCheck, Edit3, RotateCcw, Printer } from "lucide-react";
import type { EducationCategoryItem, FeePaymentItem, FeeSummary } from "@/lib/types";
import { useI18n } from "@/components/providers/I18nProvider";
import { useToast } from "@/components/ui/ToastProvider";
import { formatCurrencyINR, formatDate, getInitials, sanitizePercentageInput, sanitizePhoneDigits } from "@/lib/utils";
import { BackPill, Badge, Button, Card, Input, ProgressBar } from "@/components/ui/primitives";
import { Modal } from "@/components/ui/Modal";
import { cn } from "@/lib/utils";
import { Select } from "@/components/ui/Select";

interface StudentDetailPayload {
  student: {
    id: string;
    username: string;
    fullName: string;
    status: "ACTIVE" | "INACTIVE" | "ARCHIVED";
    phone: string | null;
    email: string | null;
    lastLoginAt: string | null;
    studentCode: string;
    categoryId: string | null;
    courseId: string | null;
    batchId: string | null;
    academicYear: string;
    joinedAt: string;
    address: string | null;
    guardianName: string | null;
    guardianPhone: string | null;
    schoolName: string | null;
    schoolTime: string | null;
    lastExamPercentage: number | null;
    parentOccupation: string | null;
    notes: string | null;
    categoryName: string | null;
    courseName: string | null;
    batchName: string | null;
  };
  fees: {
    summary: FeeSummary;
    academicYear: string;
    payments: FeePaymentItem[];
  };
  attendance: {
    present: number;
    absent: number;
    total: number;
    percentage: number;
  };
  attendanceHistory: {
    id: string;
    attendance_date: string;
    session_label: string;
    status: "PRESENT" | "ABSENT";
    note: string | null;
  }[];
}

export function AdminStudentDetailView({
  studentId,
  categories,
  batches,
}: {
  studentId: string;
  categories: EducationCategoryItem[];
  batches: { id: string; course_id: string; name: string; academic_year: string }[];
}) {
  const { t, locale } = useI18n();
  const { notify } = useToast();

  const [data, setData] = useState<StudentDetailPayload | null>(null);
  const [loading, setLoading] = useState(true);
  const [tab, setTab] = useState<"overview" | "fees" | "attendance" | "account">("overview");
  const [saving, setSaving] = useState(false);
  type DetailPaySortKey = "paidAt" | "description" | "paymentMethod" | "status" | "amount";
  const DEFAULT_DETAIL_PAY_SORT: SortState<DetailPaySortKey> = { key: "paidAt", dir: "desc" };
  const [paySort, setPaySort] = useState<SortState<DetailPaySortKey>>(DEFAULT_DETAIL_PAY_SORT);
  const sortedStudentPayments = useMemo(
    () =>
      sortRows(data?.fees.payments ?? [], paySort, {
        paidAt: { type: "date", get: (p) => p.paidAt },
        description: { type: "text", get: (p) => p.description },
        paymentMethod: { type: "text", get: (p) => p.paymentMethod },
        status: { type: "text", get: (p) => p.status },
        amount: { type: "number", get: (p) => p.amount },
      }),
    [data?.fees.payments, paySort]
  );
  const handlePaySort = (key: DetailPaySortKey) =>
    setPaySort((prev) => cycleSortState(prev, key, DEFAULT_DETAIL_PAY_SORT));

  const [editForm, setEditForm] = useState({
    fullName: "",
    phone: "",
    email: "",
    guardianName: "",
    guardianPhone: "",
    address: "",
    schoolName: "",
    schoolTime: "",
    lastExamPercentage: "",
    parentOccupation: "",
    categoryId: "",
    courseId: "",
    batchId: "",
    notes: "",
  });

  const [totalFeesModal, setTotalFeesModal] = useState(false);
  const [totalFeesVal, setTotalFeesVal] = useState("0");
  const [feeReason, setFeeReason] = useState("");

  const [paymentModal, setPaymentModal] = useState(false);
  const [payForm, setPayForm] = useState({
    amount: "",
    description: "",
    paymentMethod: "CASH" as const,
    referenceNo: "",
    status: "CONFIRMED" as const,
  });

  const [resetResult, setResetResult] = useState<string | null>(null);
  const [copied, setCopied] = useState(false);

  const [editPay, setEditPay] = useState<FeePaymentItem | null>(null);
  const [editPayForm, setEditPayForm] = useState({
    amount: "",
    description: "",
    referenceNo: "",
    status: "CONFIRMED" as FeePaymentItem["status"],
    editReason: "",
  });
  const [savingEditPay, setSavingEditPay] = useState(false);

  const [reversePay, setReversePay] = useState<FeePaymentItem | null>(null);
  const [reverseForm, setReverseForm] = useState({
    amount: "",
    reason: "",
  });
  const [savingReverse, setSavingReverse] = useState(false);

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const res = await fetch(`/api/admin/students/${studentId}`);
      if (!res.ok) throw new Error();
      const json = (await res.json()) as StudentDetailPayload;
      setData(json);
      setEditForm({
        fullName: json.student.fullName,
        phone: json.student.phone ?? "",
        email: json.student.email ?? "",
        guardianName: json.student.guardianName ?? "",
        guardianPhone: json.student.guardianPhone ?? "",
        address: json.student.address ?? "",
        schoolName: json.student.schoolName ?? "",
        schoolTime: json.student.schoolTime ?? "",
        lastExamPercentage:
          json.student.lastExamPercentage !== null && json.student.lastExamPercentage !== undefined
            ? String(json.student.lastExamPercentage)
            : "",
        parentOccupation: json.student.parentOccupation ?? "",
        categoryId: json.student.categoryId ?? "",
        courseId: json.student.courseId ?? "",
        batchId: json.student.batchId ?? "",
        notes: json.student.notes ?? "",
      });
      setTotalFeesVal(String(json.fees.summary.totalFees));
    } catch {
      notify(t.p2.actionFailed, "error");
    } finally {
      setLoading(false);
    }
  }, [studentId, notify, t.p2.actionFailed]);

  useEffect(() => {
    void load();
  }, [load]);

  async function saveOverview(e: React.FormEvent) {
    e.preventDefault();
    setSaving(true);
    try {
      const res = await fetch(`/api/admin/students/${studentId}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          ...editForm,
          categoryId: editForm.categoryId || null,
          courseId: editForm.courseId || null,
          batchId: editForm.batchId || null,
        }),
      });
      if (!res.ok) throw new Error();
      notify(t.p2.updatedSuccess, "success");
      void load();
    } catch {
      notify(t.p2.actionFailed, "error");
    } finally {
      setSaving(false);
    }
  }

  async function updateStatus(status: "ACTIVE" | "INACTIVE" | "ARCHIVED") {
    const res = await fetch(`/api/admin/students/${studentId}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ status }),
    });
    if (res.ok) {
      notify(t.p2.updatedSuccess, "success");
      void load();
    } else {
      notify(t.p2.actionFailed, "error");
    }
  }

  async function handleSetTotalFees(e: React.FormEvent) {
    e.preventDefault();
    if (!data) return;
    const nextTotal = Number(totalFeesVal);
    if (!Number.isFinite(nextTotal) || nextTotal < data.fees.summary.paidFees) {
      notify(
        `Total fees cannot be lower than already paid fees (${formatCurrencyINR(data.fees.summary.paidFees, locale)}).`,
        "error"
      );
      return;
    }
    const res = await fetch("/api/admin/fees", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        studentUserId: studentId,
        academicYear: data.student.academicYear,
        totalFees: nextTotal,
        reason: feeReason,
      }),
    });
    const json = await res.json().catch(() => ({}));
    if (res.ok) {
      setTotalFeesModal(false);
      setFeeReason("");
      notify(t.p2.updatedSuccess, "success");
      void load();
    } else if (json.error === "totalBelowPaidAmount") {
      notify(
        `Total fees cannot be lower than already paid fees (${formatCurrencyINR(json.minAllowed ?? data.fees.summary.paidFees, locale)}).`,
        "error"
      );
    } else {
      notify(t.p2.actionFailed, "error");
    }
  }

  async function handleRecordPayment(e: React.FormEvent) {
    e.preventDefault();
    if (!data) return;
    const remaining = data.fees.summary.remainingFees;
    const amountNum = Number(payForm.amount);
    if (payForm.status === "CONFIRMED" || payForm.status === "PENDING") {
      if (data.fees.summary.totalFees <= 0) {
        notify("Set total fees before recording payments.", "error");
        return;
      }
      if (remaining <= 0) {
        notify(t.installmentFees.errorAlreadyPaid, "error");
        return;
      }
      if (!Number.isFinite(amountNum) || amountNum <= 0) {
        notify("Enter a valid positive amount.", "error");
        return;
      }
      if (amountNum > remaining) {
        notify(
          `Payment cannot exceed remaining fees (${formatCurrencyINR(remaining, locale)}).`,
          "error"
        );
        return;
      }
    }
    const res = await fetch("/api/admin/fees/payments", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        studentUserId: studentId,
        academicYear: data.student.academicYear,
        amount: amountNum,
        description: payForm.description,
        paymentMethod: payForm.paymentMethod,
        referenceNo: payForm.referenceNo,
        status: payForm.status,
      }),
    });
    const json = await res.json().catch(() => ({}));
    if (res.ok) {
      setPaymentModal(false);
      setPayForm({ amount: "", description: "", paymentMethod: "CASH", referenceNo: "", status: "CONFIRMED" });
      notify(t.p2.createdSuccess, "success");
      void load();
    } else if (json.error === "exceedsTotalBalance" || json.error === "exceedsInstallmentBalance" || json.error === "exceedsFullPaymentBalance") {
      notify(
        `${t.installmentFees.errorExceedsBalance}${typeof json.maxAllowed === "number" ? ` (Max: ${formatCurrencyINR(json.maxAllowed, locale)})` : ""}`,
        "error"
      );
    } else if (json.error === "accountAlreadyPaid") {
      notify(t.installmentFees.errorAlreadyPaid, "error");
    } else if (json.error === "totalFeesNotSet") {
      notify("Set total fees before recording payments.", "error");
    } else {
      notify(t.p2.actionFailed, "error");
    }
  }

  async function handleResetPassword() {
    if (!window.confirm(t.p2.students.resetConfirm)) return;
    const res = await fetch(`/api/admin/students/${studentId}/reset-password`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({}),
    });
    const json = await res.json().catch(() => ({}));
    if (res.ok && json.temporaryPassword) {
      setResetResult(json.temporaryPassword);
      notify(t.p2.updatedSuccess, "success");
    } else {
      notify(t.p2.actionFailed, "error");
    }
  }

  async function handleEditPaymentSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (!editPay) return;
    if (editPayForm.editReason.trim().length < 2) {
      notify(t.p2.fees.editReasonRequired, "error");
      return;
    }
    setSavingEditPay(true);
    try {
      const res = await fetch(`/api/admin/fees/payments/${editPay.id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          amount: editPay.status === "CONFIRMED" ? undefined : Number(editPayForm.amount),
          description: editPayForm.description.trim(),
          referenceNo: editPayForm.referenceNo.trim(),
          status: editPay.status === "CONFIRMED" ? undefined : editPayForm.status,
          editReason: editPayForm.editReason.trim(),
        }),
      });
      const json = await res.json().catch(() => ({}));
      if (res.ok) {
        setEditPay(null);
        notify(t.p2.updatedSuccess, "success");
        void load();
      } else if (json.error === "useReversalForConfirmedPayment") {
        notify(t.installmentFees.confirmedPaymentsLocked, "error");
      } else if (json.error === "exceedsTotalBalance") {
        notify(
          `${t.installmentFees.errorExceedsBalance}${typeof json.maxAllowed === "number" ? ` (Max: ${formatCurrencyINR(json.maxAllowed, locale)})` : ""}`,
          "error"
        );
      } else {
        notify(t.p2.actionFailed, "error");
      }
    } finally {
      setSavingEditPay(false);
    }
  }

  async function handleReversePaymentSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (!reversePay) return;
    const reversible = Math.max(0, reversePay.amount - (reversePay.reversedAmount ?? 0));
    const amt = Number(reverseForm.amount);
    if (!Number.isFinite(amt) || amt <= 0 || amt > reversible) {
      notify(
        `Reversal amount must be between ₹1 and ${formatCurrencyINR(reversible, locale)}.`,
        "error"
      );
      return;
    }
    if (reverseForm.reason.trim().length < 2) {
      notify("Please enter a reason for reversing this payment.", "error");
      return;
    }
    setSavingReverse(true);
    try {
      const res = await fetch("/api/admin/fees/reversals", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          paymentId: reversePay.id,
          reversalAmount: amt,
          reason: reverseForm.reason.trim(),
        }),
      });
      const json = await res.json().catch(() => ({}));
      if (res.ok) {
        setReversePay(null);
        setReverseForm({ amount: "", reason: "" });
        notify("Payment reversed and balance updated.", "success");
        void load();
      } else if (json.error === "exceedsReversibleAmount") {
        notify(`Amount exceeds reversible balance (${formatCurrencyINR(reversible, locale)}).`, "error");
      } else {
        notify(t.p2.actionFailed, "error");
      }
    } finally {
      setSavingReverse(false);
    }
  }

  if (loading || !data) {
    return <Card className="p-8 text-center text-sm text-[#64748B]">{t.brand.loading}</Card>;
  }

  const { student, fees, attendance, attendanceHistory } = data;
  const allCourses = categories.flatMap((c) => c.courses.map((co) => ({ ...co, categoryId: c.id })));
  const formCourses = editForm.categoryId
    ? allCourses.filter((c) => c.categoryId === editForm.categoryId)
    : allCourses;

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <BackPill href="/admin/students" label={t.common.back} />
        <Badge
          variant={
            student.status === "ACTIVE"
              ? "success"
              : student.status === "ARCHIVED"
              ? "neutral"
              : "danger"
          }
        >
          {student.status}
        </Badge>
      </div>

      {/* Royal Indigo Profile Hero (matching Parents) */}
      <div className="relative overflow-hidden rounded-3xl bg-svc-gradient px-5 py-6 text-white shadow-[0_14px_34px_-12px_rgba(11,27,91,0.4)] sm:px-7">
        <div
          className="svc-dot-pattern pointer-events-none absolute inset-0 opacity-30"
          aria-hidden="true"
        />
        <div className="relative z-10 flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
          <div className="flex items-center gap-4 min-w-0">
            <div className="flex h-14 w-14 shrink-0 items-center justify-center rounded-2xl border border-[#F4B400]/50 bg-white/10 text-lg font-extrabold text-[#F4B400] shadow-inner">
              {getInitials(student.fullName)}
            </div>
            <div className="min-w-0">
              <div className="flex flex-wrap items-center gap-2">
                <h1 className="truncate text-xl font-extrabold sm:text-2xl">{student.fullName}</h1>
                <Badge
                  variant={
                    student.status === "ACTIVE"
                      ? "success"
                      : student.status === "ARCHIVED"
                      ? "neutral"
                      : "danger"
                  }
                >
                  {student.status}
                </Badge>
              </div>
              <p className="mt-1 font-mono text-xs text-[#E0E7FF]">
                {student.studentCode} • {student.courseName || t.common.notAssigned}
                {student.batchName ? ` • ${student.batchName}` : ""}
              </p>
              <div className="mt-2 flex flex-wrap items-center gap-3 text-xs text-[#CBD5E1]">
                {student.phone && (
                  <span className="inline-flex items-center gap-1">
                    <Phone className="h-3.5 w-3.5 text-[#FDE68A]" aria-hidden="true" />
                    {student.phone}
                  </span>
                )}
                {student.email && (
                  <span className="inline-flex items-center gap-1">
                    <Mail className="h-3.5 w-3.5 text-[#FDE68A]" aria-hidden="true" />
                    {student.email}
                  </span>
                )}
              </div>
            </div>
          </div>

          <div className="flex flex-wrap gap-2.5 self-start sm:self-center">
            <div className="inline-flex items-center gap-2 rounded-2xl border border-white/15 bg-white/10 px-4 py-2.5">
              <Wallet className="h-4 w-4 text-[#F4B400]" aria-hidden="true" />
              <div className="leading-tight">
                <p className="text-[10px] font-semibold uppercase tracking-wide text-[#CBD5E1]">
                  {t.student.remainingFees}
                </p>
                <p className="text-base font-extrabold text-white tabular-nums">
                  {formatCurrencyINR(fees.summary.remainingFees, locale)}
                </p>
              </div>
            </div>
            <div className="inline-flex items-center gap-2 rounded-2xl border border-white/15 bg-white/10 px-4 py-2.5">
              <ClipboardCheck className="h-4 w-4 text-[#F4B400]" aria-hidden="true" />
              <div className="leading-tight">
                <p className="text-[10px] font-semibold uppercase tracking-wide text-[#CBD5E1]">
                  {t.student.attendancePercent}
                </p>
                <p className="text-base font-extrabold text-white tabular-nums">
                  {attendance.percentage}%
                </p>
              </div>
            </div>
          </div>
        </div>
      </div>

      {/* Tabs */}
      <div className="flex flex-wrap gap-2">
        {(["overview", "fees", "attendance", "account"] as const).map((k) => (
          <button
            key={k}
            type="button"
            onClick={() => setTab(k)}
            className={cn(
              "min-h-[40px] rounded-full border px-4 text-xs font-semibold transition-all cursor-pointer svc-focus",
              tab === k
                ? "border-[#0B1B5B] bg-[#0B1B5B] text-white"
                : "border-[#E2E8F0] bg-white text-[#475569] hover:border-[#0B1B5B]/40"
            )}
          >
            {t.p2.students.tabs[k]}
          </button>
        ))}
      </div>

      {/* Overview Tab */}
      {tab === "overview" && (
        <Card>
          <form onSubmit={saveOverview} className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <div>
              <label className="mb-1 block text-xs font-semibold">{t.student.fullName}</label>
              <Input
                value={editForm.fullName}
                onChange={(e) => setEditForm({ ...editForm, fullName: e.target.value })}
              />
            </div>
            <div>
              <label className="mb-1 block text-xs font-semibold">{t.student.phone}</label>
              <Input
                type="tel"
                inputMode="numeric"
                pattern="[0-9]*"
                maxLength={10}
                placeholder="10-digit mobile number"
                value={editForm.phone}
                onChange={(e) => setEditForm({ ...editForm, phone: sanitizePhoneDigits(e.target.value) })}
              />
            </div>
            <div>
              <label className="mb-1 block text-xs font-semibold">{t.student.email}</label>
              <Input
                type="email"
                value={editForm.email}
                onChange={(e) => setEditForm({ ...editForm, email: e.target.value })}
              />
            </div>
            <div>
              <label className="mb-1 block text-xs font-semibold">{t.common.category}</label>
              <Select
                value={editForm.categoryId}
                onChange={(e) => setEditForm({ ...editForm, categoryId: e.target.value, courseId: "", batchId: "" })}
                className="min-h-[44px] w-full rounded-xl border border-[#CBD5E1] bg-white px-3 text-sm"
              >
                <option value="">{t.p2.selectOption}</option>
                {categories.map((c) => (
                  <option key={c.id} value={c.id}>{c.name[locale] || c.name.en}</option>
                ))}
              </Select>
            </div>
            <div>
              <label className="mb-1 block text-xs font-semibold">{t.common.course}</label>
              <Select
                value={editForm.courseId}
                onChange={(e) => setEditForm({ ...editForm, courseId: e.target.value })}
                className="min-h-[44px] w-full rounded-xl border border-[#CBD5E1] bg-white px-3 text-sm"
              >
                <option value="">{t.p2.selectOption}</option>
                {formCourses.map((c) => (
                  <option key={c.id} value={c.id}>{c.name[locale] || c.name.en}</option>
                ))}
              </Select>
            </div>
            <div>
              <label className="mb-1 block text-xs font-semibold">{t.common.batch}</label>
              <Select
                value={editForm.batchId}
                onChange={(e) => setEditForm({ ...editForm, batchId: e.target.value })}
                className="min-h-[44px] w-full rounded-xl border border-[#CBD5E1] bg-white px-3 text-sm"
              >
                <option value="">{t.p2.none}</option>
                {batches
                  .filter((b) => !editForm.courseId || b.course_id === editForm.courseId)
                  .map((b) => (
                    <option key={b.id} value={b.id}>{b.name} ({b.academic_year})</option>
                  ))}
              </Select>
            </div>
            <div>
              <label className="mb-1 block text-xs font-semibold">{t.p2.students.guardianName}</label>
              <Input
                value={editForm.guardianName}
                onChange={(e) => setEditForm({ ...editForm, guardianName: e.target.value })}
              />
            </div>
            <div>
              <label className="mb-1 block text-xs font-semibold">{t.p2.students.guardianPhone}</label>
              <Input
                type="tel"
                inputMode="numeric"
                pattern="[0-9]*"
                maxLength={10}
                placeholder="10-digit mobile number"
                value={editForm.guardianPhone}
                onChange={(e) => setEditForm({ ...editForm, guardianPhone: sanitizePhoneDigits(e.target.value) })}
              />
            </div>
            <div className="sm:col-span-2">
              <label className="mb-1 block text-xs font-semibold">{t.p2.students.address}</label>
              <Input
                value={editForm.address}
                onChange={(e) => setEditForm({ ...editForm, address: e.target.value })}
              />
            </div>
            <div className="sm:col-span-2 pt-2 border-t border-[#E2E8F0]">
              <p className="text-xs font-bold text-[#0B1B5B]">
                {t.admission.admissionDetailsSection}
              </p>
            </div>
            <div>
              <label className="mb-1 block text-xs font-semibold">{t.admission.schoolName}</label>
              <Input
                value={editForm.schoolName}
                onChange={(e) => setEditForm({ ...editForm, schoolName: e.target.value })}
              />
            </div>
            <div>
              <label className="mb-1 block text-xs font-semibold">{t.admission.schoolTime}</label>
              <Input
                value={editForm.schoolTime}
                onChange={(e) => setEditForm({ ...editForm, schoolTime: e.target.value })}
              />
            </div>
            <div>
              <label className="mb-1 block text-xs font-semibold">
                {t.admission.lastExamPercentage}
              </label>
              <Input
                type="text"
                inputMode="decimal"
                maxLength={6}
                placeholder="0 – 100 (e.g., 85.50)"
                value={editForm.lastExamPercentage}
                onChange={(e) =>
                  setEditForm({
                    ...editForm,
                    lastExamPercentage: sanitizePercentageInput(e.target.value),
                  })
                }
              />
            </div>
            <div>
              <label className="mb-1 block text-xs font-semibold">
                {t.admission.parentOccupation}
              </label>
              <Input
                value={editForm.parentOccupation}
                onChange={(e) => setEditForm({ ...editForm, parentOccupation: e.target.value })}
              />
            </div>
            <div className="sm:col-span-2 flex justify-end">
              <Button type="submit" variant="primary" loading={saving}>
                {t.p2.save}
              </Button>
            </div>
          </form>
        </Card>
      )}

      {/* Fees Tab */}
      {tab === "fees" && (
        <div className="space-y-4">
          <div className="flex flex-wrap justify-end gap-2">
            <Button variant="outline" onClick={() => setTotalFeesModal(true)}>
              <Wallet className="h-4 w-4" />
              <span>{t.p2.fees.setTotalFees}</span>
            </Button>
            <Button
              variant="gold"
              disabled={fees.summary.totalFees <= 0 || fees.summary.remainingFees <= 0}
              onClick={() => {
                setPayForm((prev) => ({
                  ...prev,
                  amount: fees.summary.remainingFees > 0 ? String(fees.summary.remainingFees) : "",
                }));
                setPaymentModal(true);
              }}
            >
              <Plus className="h-4 w-4" />
              <span>{t.p2.fees.recordPayment}</span>
            </Button>
          </div>
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
            <Card>
              <p className="text-xs text-[#64748B]">{t.student.totalFees}</p>
              <p className="mt-1 text-xl font-bold text-[#0B1B5B]">
                {formatCurrencyINR(fees.summary.totalFees, locale)}
              </p>
            </Card>
            <Card className="bg-[#ECFDF5]/60 border-[#A7F3D0]">
              <p className="text-xs text-[#065F46]">{t.student.paidFees}</p>
              <p className="mt-1 text-xl font-bold text-[#047857]">
                {formatCurrencyINR(fees.summary.paidFees, locale)}
              </p>
            </Card>
            <Card className="bg-[#FFFBEB]/70 border-[#FDE68A]">
              <p className="text-xs text-[#92400E]">{t.student.remainingFees}</p>
              <p className="mt-1 text-xl font-bold text-[#B45309]">
                {formatCurrencyINR(fees.summary.remainingFees, locale)}
              </p>
            </Card>
          </div>
          <Card>
            <ProgressBar value={fees.summary.progressPercent} tone="gold" />
            {fees.summary.overpaidAmount > 0 && (
              <p className="mt-2 text-xs font-semibold text-[#6D28D9]">
                {t.p2.fees.overpaidNote}: {formatCurrencyINR(fees.summary.overpaidAmount, locale)}
              </p>
            )}
          </Card>
          <Card className="p-0 overflow-hidden">
            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs">
                <thead className="border-b border-[#E2E8F0] bg-[#F8FAFC] text-[#475569]">
                  <tr>
                    <SortableHeader label={t.common.date} sortKey="paidAt" sort={paySort} onSort={handlePaySort} className="px-4 py-3" />
                    <SortableHeader label={t.common.description} sortKey="description" sort={paySort} onSort={handlePaySort} className="px-4 py-3" />
                    <SortableHeader label={t.p2.fees.method} sortKey="paymentMethod" sort={paySort} onSort={handlePaySort} className="px-4 py-3" />
                    <SortableHeader label={t.common.status} sortKey="status" sort={paySort} onSort={handlePaySort} className="px-4 py-3" />
                    <SortableHeader label={t.p2.fees.amount} sortKey="amount" sort={paySort} onSort={handlePaySort} align="right" className="px-4 py-3" />
                    <th scope="col" className="px-4 py-3 font-semibold text-right">{t.common.actions}</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#E2E8F0]">
                  {sortedStudentPayments.map((p) => {
                    const reversed = p.reversedAmount ?? 0;
                    const reversible = Math.max(0, p.amount - reversed);
                    const fullyReversed = p.status === "CONFIRMED" && reversible <= 0 && reversed > 0;
                    return (
                      <tr key={p.id} className="hover:bg-[#F8FAFC]">
                        <td className="px-4 py-3 whitespace-nowrap">{formatDate(p.paidAt, locale)}</td>
                        <td className="px-4 py-3 font-medium">
                          <p>{p.description}</p>
                          {p.referenceNo && (
                            <p className="font-mono text-[10px] text-[#64748B]">Ref: {p.referenceNo}</p>
                          )}
                          {p.editReason && (
                            <p className="text-[10px] text-[#64748B]">↳ {p.editReason}</p>
                          )}
                          {reversed > 0 && (
                            <p className="mt-0.5 text-[10px] font-bold text-[#B45309]">
                              Reversed: {formatCurrencyINR(reversed, locale)}
                              {fullyReversed ? " (Full)" : ""}
                            </p>
                          )}
                        </td>
                        <td className="px-4 py-3 whitespace-nowrap">{t.p2.fees.methods[p.paymentMethod]}</td>
                        <td className="px-4 py-3 whitespace-nowrap">
                          <Badge variant={fullyReversed ? "neutral" : p.status === "CONFIRMED" ? "success" : "neutral"}>
                            {fullyReversed ? "Reversed" : t.p2.fees.statuses[p.status]}
                          </Badge>
                        </td>
                        <td className="px-4 py-3 text-right font-bold text-[#0B1B5B] whitespace-nowrap tabular-nums">
                          {formatCurrencyINR(p.amount, locale)}
                        </td>
                        <td className="px-4 py-3 text-right whitespace-nowrap">
                          <div className="inline-flex items-center gap-1.5">
                            {p.status === "CONFIRMED" && (
                              <Link
                                href={`/receipts/${p.id}`}
                                title="Print Receipt"
                                className="inline-flex min-h-[34px] items-center gap-1 rounded-lg border border-[#CBD5E1] bg-white px-2 text-[#0B1B5B] hover:bg-[#E0E7FF]/45"
                              >
                                <Printer className="h-3.5 w-3.5" aria-hidden="true" />
                              </Link>
                            )}
                            <Button
                              size="sm"
                              variant="outline"
                              onClick={() => {
                                setEditPay(p);
                                setEditPayForm({
                                  amount: String(p.amount),
                                  description: p.description,
                                  referenceNo: p.referenceNo ?? "",
                                  status: p.status,
                                  editReason: "",
                                });
                              }}
                            >
                              <Edit3 className="h-3.5 w-3.5" aria-hidden="true" />
                              <span>{t.p2.edit}</span>
                            </Button>
                            {p.status === "CONFIRMED" && reversible > 0 && (
                              <Button
                                size="sm"
                                variant="outline"
                                className="border-[#FECACA] text-[#DC2626] hover:bg-[#FEF2F2]"
                                onClick={() => {
                                  setReversePay(p);
                                  setReverseForm({
                                    amount: String(reversible),
                                    reason: "",
                                  });
                                }}
                              >
                                <RotateCcw className="h-3.5 w-3.5" aria-hidden="true" />
                                <span>Reverse</span>
                              </Button>
                            )}
                          </div>
                        </td>
                      </tr>
                    );
                  })}
                  {fees.payments.length === 0 && (
                    <tr>
                      <td colSpan={6} className="px-4 py-8 text-center text-[#64748B]">
                        {t.student.noPaymentsTitle}
                      </td>
                    </tr>
                  )}
                </tbody>
              </table>
            </div>
          </Card>
        </div>
      )}

      {/* Attendance Tab */}
      {tab === "attendance" && (
        <Card>
          <div className="mb-4 flex flex-wrap gap-3 text-xs">
            <Badge variant="success">{t.student.presentDays}: {attendance.present}</Badge>
            <Badge variant="danger">{t.student.absentDays}: {attendance.absent}</Badge>
            <Badge variant="indigo">{attendance.percentage}%</Badge>
          </div>
          <div className="divide-y divide-[#E2E8F0]">
            {attendanceHistory.map((h) => (
              <div key={h.id} className="flex items-center justify-between py-2.5 text-xs">
                <span>{formatDate(h.attendance_date, locale)} • {h.session_label}</span>
                <Badge variant={h.status === "PRESENT" ? "success" : "danger"}>
                  {h.status === "PRESENT" ? t.p2.attendance.present : t.p2.attendance.absent}
                </Badge>
              </div>
            ))}
            {attendanceHistory.length === 0 && (
              <p className="py-6 text-center text-xs text-[#64748B]">{t.student.noAttendanceTitle}</p>
            )}
          </div>
        </Card>
      )}

      {/* Account Tab */}
      {tab === "account" && (
        <Card className="space-y-5">
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-3 text-xs">
            <div className="rounded-xl border border-[#E2E8F0] p-3">
              <span className="text-[#64748B]">{t.p2.students.username}</span>
              <p className="mt-1 font-mono font-bold text-[#0B1B5B]">{student.username}</p>
            </div>
            <div className="rounded-xl border border-[#E2E8F0] p-3">
              <span className="text-[#64748B]">{t.p2.students.lastLogin}</span>
              <p className="mt-1 font-bold text-[#0F172A]">
                {student.lastLoginAt ? formatDate(student.lastLoginAt, locale) : t.p2.students.never}
              </p>
            </div>
            <div className="rounded-xl border border-[#E2E8F0] p-3">
              <span className="text-[#64748B]">{t.student.joinedDate}</span>
              <p className="mt-1 font-bold text-[#0F172A]">{formatDate(student.joinedAt, locale)}</p>
            </div>
          </div>

          <div className="flex flex-wrap gap-2">
            <Button variant="primary" onClick={handleResetPassword}>
              <KeyRound className="h-4 w-4" />
              <span>{t.p2.students.resetPassword}</span>
            </Button>
            {student.status !== "ACTIVE" && (
              <Button variant="gold" onClick={() => updateStatus("ACTIVE")}>
                {t.p2.students.activate}
              </Button>
            )}
            {student.status === "ACTIVE" && (
              <Button variant="outline" onClick={() => updateStatus("INACTIVE")}>
                <ShieldAlert className="h-4 w-4" />
                <span>{t.p2.students.deactivate}</span>
              </Button>
            )}
            {student.status !== "ARCHIVED" && (
              <Button variant="danger" onClick={() => updateStatus("ARCHIVED")}>
                {t.p2.students.archive}
              </Button>
            )}
          </div>
        </Card>
      )}

      {/* Set Total Fees Modal */}
      <Modal
        open={totalFeesModal}
        onClose={() => setTotalFeesModal(false)}
        title={t.p2.fees.setTotalFees}
        size="sm"
      >
        <form onSubmit={handleSetTotalFees} className="space-y-4">
          <div>
            <label className="mb-1 block text-xs font-semibold">{t.student.totalFees} (INR)</label>
            <Input
              type="number"
              min={Math.max(0, fees.summary.paidFees)}
              required
              value={totalFeesVal}
              onChange={(e) => setTotalFeesVal(e.target.value)}
            />
            {fees.summary.paidFees > 0 && (
              <p className="mt-1 text-[11px] text-[#64748B]">
                Minimum allowed: {formatCurrencyINR(fees.summary.paidFees, locale)} (already paid).
              </p>
            )}
          </div>
          <div>
            <label className="mb-1 block text-xs font-semibold">{t.p2.fees.reason}</label>
            <Input value={feeReason} onChange={(e) => setFeeReason(e.target.value)} />
          </div>
          <div className="flex justify-end gap-2">
            <Button type="button" variant="outline" onClick={() => setTotalFeesModal(false)}>{t.p2.cancel}</Button>
            <Button type="submit" variant="gold">{t.p2.save}</Button>
          </div>
        </form>
      </Modal>

      {/* Record Payment Modal */}
      <Modal
        open={paymentModal}
        onClose={() => setPaymentModal(false)}
        title={t.p2.fees.recordPayment}
        size="sm"
      >
        <form onSubmit={handleRecordPayment} className="space-y-3.5">
          <div>
            <div className="mb-1 flex items-center justify-between gap-2">
              <label className="block text-xs font-semibold">{t.p2.fees.amount} *</label>
              <span className="text-[11px] font-bold text-[#0B1B5B] tabular-nums">
                Max: {formatCurrencyINR(fees.summary.remainingFees, locale)}
              </span>
            </div>
            <Input
              type="number"
              min={1}
              step="0.01"
              max={fees.summary.remainingFees > 0 ? fees.summary.remainingFees : undefined}
              required
              value={payForm.amount}
              onChange={(e) => setPayForm({ ...payForm, amount: e.target.value })}
            />
          </div>
          <div>
            <label className="mb-1 block text-xs font-semibold">{t.common.description} *</label>
            <Input required value={payForm.description} onChange={(e) => setPayForm({ ...payForm, description: e.target.value })} />
          </div>
          <div className="grid grid-cols-2 gap-2">
            <div>
              <label className="mb-1 block text-xs font-semibold">{t.p2.fees.method}</label>
              <Select
                value={payForm.paymentMethod}
                onChange={(e) => setPayForm({ ...payForm, paymentMethod: e.target.value as typeof payForm.paymentMethod })}
                className="min-h-[44px] w-full rounded-xl border border-[#CBD5E1] bg-white px-3 text-xs"
              >
                {(["CASH", "UPI", "BANK_TRANSFER", "CHEQUE", "OTHER"] as const).map((m) => (
                  <option key={m} value={m}>{t.p2.fees.methods[m]}</option>
                ))}
              </Select>
            </div>
            <div>
              <label className="mb-1 block text-xs font-semibold">{t.common.status}</label>
              <Select
                value={payForm.status}
                onChange={(e) => setPayForm({ ...payForm, status: e.target.value as typeof payForm.status })}
                className="min-h-[44px] w-full rounded-xl border border-[#CBD5E1] bg-white px-3 text-xs"
              >
                {(["CONFIRMED", "PENDING", "REJECTED"] as const).map((s) => (
                  <option key={s} value={s}>{t.p2.fees.statuses[s]}</option>
                ))}
              </Select>
            </div>
          </div>
          <div>
            <label className="mb-1 block text-xs font-semibold">{t.p2.fees.referenceNo}</label>
            <Input value={payForm.referenceNo} onChange={(e) => setPayForm({ ...payForm, referenceNo: e.target.value })} />
          </div>
          <div className="flex justify-end gap-2 pt-2">
            <Button type="button" variant="outline" onClick={() => setPaymentModal(false)}>{t.p2.cancel}</Button>
            <Button type="submit" variant="gold">{t.p2.create}</Button>
          </div>
        </form>
      </Modal>

      {/* Edit Payment Modal */}
      <Modal
        open={Boolean(editPay)}
        onClose={() => setEditPay(null)}
        title={t.p2.fees.editPayment}
        subtitle={t.p2.fees.auditTrail}
        size="sm"
      >
        <form onSubmit={handleEditPaymentSubmit} className="space-y-3.5">
          {editPay?.status === "CONFIRMED" && (
            <div className="rounded-xl border border-[#F4B400]/45 bg-[#FFFBEB] p-3 text-xs text-[#92400E]">
              {t.installmentFees.confirmedPaymentsLocked}
            </div>
          )}
          <div>
            <label className="mb-1 block text-xs font-semibold">{t.p2.fees.amount} *</label>
            <Input
              type="number"
              min={1}
              step="0.01"
              required
              disabled={editPay?.status === "CONFIRMED"}
              value={editPayForm.amount}
              onChange={(e) => setEditPayForm({ ...editPayForm, amount: e.target.value })}
            />
          </div>
          <div>
            <label className="mb-1 block text-xs font-semibold">{t.common.description} *</label>
            <Input
              required
              value={editPayForm.description}
              onChange={(e) => setEditPayForm({ ...editPayForm, description: e.target.value })}
            />
          </div>
          <div>
            <label className="mb-1 block text-xs font-semibold">{t.p2.fees.referenceNo}</label>
            <Input
              value={editPayForm.referenceNo}
              onChange={(e) => setEditPayForm({ ...editPayForm, referenceNo: e.target.value })}
            />
          </div>
          <div>
            <label className="mb-1 block text-xs font-semibold">{t.common.status}</label>
            <Select
              disabled={editPay?.status === "CONFIRMED"}
              value={editPayForm.status}
              onChange={(e) =>
                setEditPayForm({
                  ...editPayForm,
                  status: e.target.value as FeePaymentItem["status"],
                })
              }
              className="text-xs"
            >
              {(["CONFIRMED", "PENDING", "REJECTED", "REFUNDED", "VOIDED"] as const).map((s) => (
                <option key={s} value={s}>{t.p2.fees.statuses[s]}</option>
              ))}
            </Select>
          </div>
          <div>
            <label className="mb-1 block text-xs font-semibold">{t.p2.fees.reason} *</label>
            <Input
              required
              placeholder="Reason for this edit"
              value={editPayForm.editReason}
              onChange={(e) => setEditPayForm({ ...editPayForm, editReason: e.target.value })}
            />
          </div>
          <div className="flex justify-end gap-2 pt-2">
            <Button type="button" variant="outline" onClick={() => setEditPay(null)}>
              {t.p2.cancel}
            </Button>
            <Button type="submit" variant="primary" loading={savingEditPay}>
              {t.p2.save}
            </Button>
          </div>
        </form>
      </Modal>

      {/* Reverse / Remove Payment Modal (Audited Compensating Entry) */}
      <Modal
        open={Boolean(reversePay)}
        onClose={() => setReversePay(null)}
        title="Reverse Payment"
        subtitle="Creates an audited reversal entry and restores the student's remaining balance."
        size="sm"
      >
        {reversePay && (
          <form onSubmit={handleReversePaymentSubmit} className="space-y-3.5">
            <div className="rounded-xl border border-[#FECACA] bg-[#FEF2F2] p-3 text-xs text-[#991B1B] space-y-1">
              <p className="font-bold">
                Payment: {formatCurrencyINR(reversePay.amount, locale)} ({reversePay.description})
              </p>
              <p>
                Reversible balance:{" "}
                <strong className="tabular-nums">
                  {formatCurrencyINR(
                    Math.max(0, reversePay.amount - (reversePay.reversedAmount ?? 0)),
                    locale
                  )}
                </strong>
              </p>
            </div>
            <div>
              <label className="mb-1 block text-xs font-semibold">Reversal Amount (INR) *</label>
              <Input
                type="number"
                min={1}
                step="0.01"
                max={Math.max(0, reversePay.amount - (reversePay.reversedAmount ?? 0))}
                required
                value={reverseForm.amount}
                onChange={(e) => setReverseForm({ ...reverseForm, amount: e.target.value })}
              />
              <p className="mt-1 text-[11px] text-[#64748B]">
                Enter the full amount to remove the payment, or a smaller amount for a partial reversal.
              </p>
            </div>
            <div>
              <label className="mb-1 block text-xs font-semibold">Reason *</label>
              <Input
                required
                placeholder="e.g. Duplicate entry / Entered in error"
                value={reverseForm.reason}
                onChange={(e) => setReverseForm({ ...reverseForm, reason: e.target.value })}
              />
            </div>
            <div className="flex justify-end gap-2 pt-2">
              <Button type="button" variant="outline" onClick={() => setReversePay(null)}>
                {t.p2.cancel}
              </Button>
              <Button type="submit" variant="danger" loading={savingReverse}>
                <RotateCcw className="h-3.5 w-3.5" aria-hidden="true" />
                <span>Confirm Reversal</span>
              </Button>
            </div>
          </form>
        )}
      </Modal>

      {/* Password Reset Reveal */}
      <Modal
        open={Boolean(resetResult)}
        onClose={() => setResetResult(null)}
        title={t.p2.students.credentialsTitle}
        subtitle={t.p2.students.credentialsWarning}
        size="sm"
      >
        <div className="space-y-4">
          <div className="rounded-xl border border-[#FDE68A] bg-[#FFFBEB] p-4 font-mono text-sm font-bold text-[#0B1B5B] text-center">
            {resetResult}
          </div>
          <div className="flex justify-end gap-2">
            <Button
              variant="primary"
              onClick={() => {
                if (resetResult) navigator.clipboard?.writeText(resetResult).catch(() => {});
                setCopied(true);
                window.setTimeout(() => setCopied(false), 2000);
              }}
            >
              {copied ? <Check className="h-4 w-4" /> : <Copy className="h-4 w-4" />}
              <span>Copy</span>
            </Button>
            <Button variant="outline" onClick={() => setResetResult(null)}>{t.common.close}</Button>
          </div>
        </div>
      </Modal>
    </div>
  );
}
