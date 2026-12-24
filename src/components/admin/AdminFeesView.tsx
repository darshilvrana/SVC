"use client";

import React, { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import { Plus, Search, Wallet, Edit3, ShieldCheck } from "lucide-react";
import type { FeeSummary, PaymentMethod, PaymentStatus } from "@/lib/types";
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
  academicYear: string;
  summary: FeeSummary;
}

interface PaymentRow {
  id: string;
  amount: number;
  description: string;
  payment_method: PaymentMethod;
  reference_no: string | null;
  status: PaymentStatus;
  paid_at: string;
  edit_reason: string | null;
  student_name: string;
  student_code: string | null;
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
  const [filter, setFilter] = useState("ALL");
  const [q, setQ] = useState("");
  const [loading, setLoading] = useState(true);

  const [payModal, setPayModal] = useState<AccountRow | null>(null);
  const [payForm, setPayForm] = useState({
    amount: "",
    description: "",
    paymentMethod: "CASH" as PaymentMethod,
    referenceNo: "",
    status: "CONFIRMED" as PaymentStatus,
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
      const res = await fetch(`/api/admin/fees?${sp.toString()}`);
      if (!res.ok) throw new Error();
      const data = await res.json();
      setTotals(data.totals);
      setAccounts(data.accounts ?? []);
      setPayments(data.payments ?? []);
    } catch {
      notify(t.p2.actionFailed, "error");
    } finally {
      setLoading(false);
    }
  }, [q, filter, notify, t.p2.actionFailed]);

  useEffect(() => {
    const id = window.setTimeout(() => void load(), 150);
    return () => window.clearTimeout(id);
  }, [load]);

  async function submitPayment(e: React.FormEvent) {
    e.preventDefault();
    if (!payModal) return;
    const res = await fetch("/api/admin/fees/payments", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        studentUserId: payModal.studentUserId,
        academicYear: payModal.academicYear,
        amount: Number(payForm.amount),
        description: payForm.description,
        paymentMethod: payForm.paymentMethod,
        referenceNo: payForm.referenceNo,
        status: payForm.status,
      }),
    });
    if (res.ok) {
      setPayModal(null);
      setPayForm({ amount: "", description: "", paymentMethod: "CASH", referenceNo: "", status: "CONFIRMED" });
      notify(t.p2.createdSuccess, "success");
      void load();
    } else {
      notify(t.p2.actionFailed, "error");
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
    if (res.ok) {
      setEditPay(null);
      notify(t.p2.updatedSuccess, "success");
      void load();
    } else {
      notify(t.p2.actionFailed, "error");
    }
  }

  const tabs = [
    { key: "ALL", label: t.admin.filterAll },
    { key: "PAID", label: t.admin.filterPaid },
    { key: "PARTIAL", label: t.admin.filterPartial },
    { key: "UNPAID", label: t.admin.filterUnpaid },
    { key: "OVERPAID", label: t.p2.fees.overpaid },
  ];

  return (
    <div className="space-y-6">
      <PageHeader title={t.admin.feesTitle} subtitle={t.admin.feesSubtitle} />

      <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
        <Card>
          <p className="text-xs font-medium text-[#64748B]">{t.admin.stats.expectedFees}</p>
          <p className="mt-1.5 text-2xl font-bold text-[#0B1B5B]">
            {formatCurrencyINR(totals.expected, locale)}
          </p>
        </Card>
        <Card className="border-[#A7F3D0] bg-[#ECFDF5]/60">
          <p className="text-xs font-medium text-[#065F46]">{t.admin.stats.collectedFees}</p>
          <p className="mt-1.5 text-2xl font-bold text-[#047857]">
            {formatCurrencyINR(totals.collected, locale)}
          </p>
        </Card>
        <Card className="border-[#FDE68A] bg-[#FFFBEB]/70">
          <p className="text-xs font-medium text-[#92400E]">{t.admin.stats.outstandingFees}</p>
          <p className="mt-1.5 text-2xl font-bold text-[#B45309]">
            {formatCurrencyINR(totals.outstanding, locale)}
          </p>
        </Card>
      </div>

      {/* Filters */}
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div className="flex flex-wrap gap-2">
          {tabs.map((tab) => (
            <button
              key={tab.key}
              type="button"
              onClick={() => setFilter(tab.key)}
              className={cn(
                "min-h-[38px] rounded-full border px-3.5 text-xs font-semibold transition-all cursor-pointer svc-focus",
                filter === tab.key
                  ? "border-[#0B1B5B] bg-[#0B1B5B] text-white"
                  : "border-[#E2E8F0] bg-white text-[#475569] hover:border-[#0B1B5B]/40"
              )}
            >
              {tab.label}
            </button>
          ))}
        </div>
        <div className="relative w-full sm:w-64">
          <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-[#64748B]" />
          <Input
            value={q}
            onChange={(e) => setQ(e.target.value)}
            placeholder={t.admin.studentSearchPlaceholder}
            className="pl-9"
          />
        </div>
      </div>

      {/* Student Fee Accounts Table */}
      <Card className="p-0 overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead className="border-b border-[#E2E8F0] bg-[#F8FAFC] text-[#475569]">
              <tr>
                <th className="px-4 py-3 font-semibold">{t.p2.fees.studentColumn}</th>
                <th className="px-4 py-3 font-semibold">{t.student.totalFees}</th>
                <th className="px-4 py-3 font-semibold">{t.student.paidFees}</th>
                <th className="px-4 py-3 font-semibold">{t.student.remainingFees}</th>
                <th className="px-4 py-3 font-semibold">{t.common.status}</th>
                <th className="px-4 py-3 font-semibold text-right">{t.common.actions}</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#E2E8F0]">
              {!loading &&
                accounts.map((a) => (
                  <tr key={a.studentUserId} className="hover:bg-[#F8FAFC]">
                    <td className="px-4 py-3">
                      <Link href={`/admin/students/${a.studentUserId}`} className="font-bold text-[#0B1B5B] hover:underline">
                        {a.fullName}
                      </Link>
                      <p className="text-[11px] text-[#64748B]">
                        {a.studentCode} • {a.courseName || t.common.notAssigned}
                      </p>
                    </td>
                    <td className="px-4 py-3 font-semibold whitespace-nowrap">
                      {formatCurrencyINR(a.summary.totalFees, locale)}
                    </td>
                    <td className="px-4 py-3 font-semibold text-[#047857] whitespace-nowrap">
                      {formatCurrencyINR(a.summary.paidFees, locale)}
                    </td>
                    <td className="px-4 py-3 font-semibold text-[#B45309] whitespace-nowrap">
                      {formatCurrencyINR(a.summary.remainingFees, locale)}
                    </td>
                    <td className="px-4 py-3 whitespace-nowrap">
                      <Badge
                        variant={
                          a.summary.status === "PAID"
                            ? "success"
                            : a.summary.status === "OVERPAID"
                            ? "purple"
                            : a.summary.status === "PARTIAL"
                            ? "warning"
                            : a.summary.status === "UNPAID"
                            ? "danger"
                            : "neutral"
                        }
                      >
                        {a.summary.status === "PAID"
                          ? t.student.feeStatusPaid
                          : a.summary.status === "OVERPAID"
                          ? t.p2.fees.overpaid
                          : a.summary.status === "PARTIAL"
                          ? t.student.feeStatusPartial
                          : a.summary.status === "UNPAID"
                          ? t.student.feeStatusUnpaid
                          : t.student.feeStatusNotSet}
                      </Badge>
                    </td>
                    <td className="px-4 py-3 text-right whitespace-nowrap">
                      <Button size="sm" variant="gold" onClick={() => setPayModal(a)}>
                        <Plus className="h-3.5 w-3.5" />
                        <span>{t.p2.fees.recordPayment}</span>
                      </Button>
                    </td>
                  </tr>
                ))}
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

      {/* Recent Payment Records with Audit Edit */}
      <Card className="p-0 overflow-hidden">
        <div className="flex items-center gap-2 border-b border-[#E2E8F0] px-4 py-3.5">
          <ShieldCheck className="h-4 w-4 text-[#0B1B5B]" />
          <h2 className="text-sm font-bold text-[#0B1B5B]">{t.p2.fees.recentPayments}</h2>
        </div>
        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead className="border-b border-[#E2E8F0] bg-[#F8FAFC] text-[#475569]">
              <tr>
                <th className="px-4 py-2.5 font-semibold">{t.p2.fees.dateColumn}</th>
                <th className="px-4 py-2.5 font-semibold">{t.p2.fees.studentColumn}</th>
                <th className="px-4 py-2.5 font-semibold">{t.common.description}</th>
                <th className="px-4 py-2.5 font-semibold">{t.p2.fees.method}</th>
                <th className="px-4 py-2.5 font-semibold">{t.common.status}</th>
                <th className="px-4 py-2.5 font-semibold text-right">{t.p2.fees.amount}</th>
                <th className="px-4 py-2.5 font-semibold text-right">{t.common.actions}</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#E2E8F0]">
              {payments.map((p) => (
                <tr key={p.id}>
                  <td className="px-4 py-2.5 whitespace-nowrap">{formatDate(p.paid_at, locale)}</td>
                  <td className="px-4 py-2.5 font-semibold whitespace-nowrap">{p.student_name}</td>
                  <td className="px-4 py-2.5">
                    {p.description}
                    {p.edit_reason && (
                      <p className="text-[10px] text-[#64748B]">↳ {p.edit_reason}</p>
                    )}
                  </td>
                  <td className="px-4 py-2.5 whitespace-nowrap">{t.p2.fees.methods[p.payment_method]}</td>
                  <td className="px-4 py-2.5 whitespace-nowrap">
                    <Badge variant={p.status === "CONFIRMED" ? "success" : "neutral"}>
                      {t.p2.fees.statuses[p.status]}
                    </Badge>
                  </td>
                  <td className="px-4 py-2.5 text-right font-bold text-[#0B1B5B] whitespace-nowrap">
                    {formatCurrencyINR(p.amount, locale)}
                  </td>
                  <td className="px-4 py-2.5 text-right whitespace-nowrap">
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
                  </td>
                </tr>
              ))}
              {payments.length === 0 && (
                <tr>
                  <td colSpan={7} className="px-4 py-6 text-center text-[#64748B]">
                    {t.student.noPaymentsTitle}
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      </Card>

      {/* Record Payment Modal */}
      <Modal
        open={Boolean(payModal)}
        onClose={() => setPayModal(null)}
        title={t.p2.fees.recordPayment}
        subtitle={payModal ? `${payModal.fullName} (${payModal.studentCode})` : undefined}
        size="sm"
      >
        <form onSubmit={submitPayment} className="space-y-3.5">
          <div>
            <label className="mb-1 block text-xs font-semibold">{t.p2.fees.amount} *</label>
            <Input type="number" min={1} required value={payForm.amount} onChange={(e) => setPayForm({ ...payForm, amount: e.target.value })} />
          </div>
          <div>
            <label className="mb-1 block text-xs font-semibold">{t.common.description} *</label>
            <Input required value={payForm.description} onChange={(e) => setPayForm({ ...payForm, description: e.target.value })} />
          </div>
          <div className="grid grid-cols-2 gap-2">
            <div>
              <label className="mb-1 block text-xs font-semibold">{t.p2.fees.method}</label>
              <select
                value={payForm.paymentMethod}
                onChange={(e) => setPayForm({ ...payForm, paymentMethod: e.target.value as PaymentMethod })}
                className="min-h-[44px] w-full rounded-xl border border-[#CBD5E1] bg-white px-3 text-xs"
              >
                {(["CASH", "UPI", "BANK_TRANSFER", "CHEQUE", "OTHER"] as const).map((m) => (
                  <option key={m} value={m}>{t.p2.fees.methods[m]}</option>
                ))}
              </select>
            </div>
            <div>
              <label className="mb-1 block text-xs font-semibold">{t.common.status}</label>
              <select
                value={payForm.status}
                onChange={(e) => setPayForm({ ...payForm, status: e.target.value as PaymentStatus })}
                className="min-h-[44px] w-full rounded-xl border border-[#CBD5E1] bg-white px-3 text-xs"
              >
                {(["CONFIRMED", "PENDING", "REJECTED"] as const).map((s) => (
                  <option key={s} value={s}>{t.p2.fees.statuses[s]}</option>
                ))}
              </select>
            </div>
          </div>
          <div>
            <label className="mb-1 block text-xs font-semibold">{t.p2.fees.referenceNo}</label>
            <Input value={payForm.referenceNo} onChange={(e) => setPayForm({ ...payForm, referenceNo: e.target.value })} />
          </div>
          <div className="flex justify-end gap-2 pt-2">
            <Button type="button" variant="outline" onClick={() => setPayModal(null)}>{t.p2.cancel}</Button>
            <Button type="submit" variant="gold">{t.p2.create}</Button>
          </div>
        </form>
      </Modal>

      {/* Edit Payment Modal (Audit reason required) */}
      <Modal
        open={Boolean(editPay)}
        onClose={() => setEditPay(null)}
        title={t.p2.fees.editPayment}
        subtitle={t.p2.fees.auditTrail}
        size="sm"
      >
        <form onSubmit={submitEditPayment} className="space-y-3.5">
          <div>
            <label className="mb-1 block text-xs font-semibold">{t.p2.fees.amount} *</label>
            <Input type="number" min={1} required value={editForm.amount} onChange={(e) => setEditForm({ ...editForm, amount: e.target.value })} />
          </div>
          <div>
            <label className="mb-1 block text-xs font-semibold">{t.common.description} *</label>
            <Input required value={editForm.description} onChange={(e) => setEditForm({ ...editForm, description: e.target.value })} />
          </div>
          <div>
            <label className="mb-1 block text-xs font-semibold">{t.common.status}</label>
            <select
              value={editForm.status}
              onChange={(e) => setEditForm({ ...editForm, status: e.target.value as PaymentStatus })}
              className="min-h-[44px] w-full rounded-xl border border-[#CBD5E1] bg-white px-3 text-xs"
            >
              {(["CONFIRMED", "PENDING", "REJECTED", "REFUNDED", "VOIDED"] as const).map((s) => (
                <option key={s} value={s}>{t.p2.fees.statuses[s]}</option>
              ))}
            </select>
          </div>
          <div>
            <label className="mb-1 block text-xs font-semibold">{t.p2.fees.reason} *</label>
            <Input required value={editForm.editReason} onChange={(e) => setEditForm({ ...editForm, editReason: e.target.value })} />
          </div>
          <div className="flex justify-end gap-2 pt-2">
            <Button type="button" variant="outline" onClick={() => setEditPay(null)}>{t.p2.cancel}</Button>
            <Button type="submit" variant="primary">{t.p2.save}</Button>
          </div>
        </form>
      </Modal>
    </div>
  );
}
