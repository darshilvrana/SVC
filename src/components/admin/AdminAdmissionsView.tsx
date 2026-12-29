"use client";

import React, { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import {
  ClipboardList,
  Search,
  CheckCircle2,
  XCircle,
  UserPlus,
  Eye,
  Trash2,
  AlertTriangle,
  Copy,
  Check,
  ExternalLink,
} from "lucide-react";
import type { AdmissionApplication, AdmissionStatus } from "@/lib/admissions";
import { useI18n } from "@/components/providers/I18nProvider";
import { useToast } from "@/components/ui/ToastProvider";
import { formatDate, cn } from "@/lib/utils";
import { Badge, Button, Card, EmptyState, Input, PageHeader } from "@/components/ui/primitives";
import { Modal } from "@/components/ui/Modal";

export function AdminAdmissionsView() {
  const { t, locale } = useI18n();
  const { notify } = useToast();

  const [items, setItems] = useState<AdmissionApplication[]>([]);
  const [migrationPending, setMigrationPending] = useState(false);
  const [statusFilter, setStatusFilter] = useState<"" | AdmissionStatus>("");
  const [q, setQ] = useState("");
  const [loading, setLoading] = useState(true);

  const [selected, setSelected] = useState<AdmissionApplication | null>(null);
  const [reviewNotes, setReviewNotes] = useState("");
  const [busy, setBusy] = useState(false);
  const [creds, setCreds] = useState<{
    studentCode: string;
    username: string;
    temporaryPassword: string;
    fullName: string;
    studentId: string;
  } | null>(null);
  const [copied, setCopied] = useState(false);

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const sp = new URLSearchParams();
      if (statusFilter) sp.set("status", statusFilter);
      if (q.trim()) sp.set("q", q.trim());
      const res = await fetch(`/api/admin/admissions?${sp.toString()}`);
      if (!res.ok) throw new Error();
      const d = await res.json();
      setItems(d.items ?? []);
      setMigrationPending(Boolean(d.migrationPending));
    } catch {
      notify(t.p2.actionFailed, "error");
    } finally {
      setLoading(false);
    }
  }, [statusFilter, q, notify, t.p2.actionFailed]);

  useEffect(() => {
    const id = window.setTimeout(() => void load(), 180);
    return () => window.clearTimeout(id);
  }, [load]);

  function openDetail(app: AdmissionApplication) {
    setSelected(app);
    setReviewNotes(app.reviewNotes ?? "");
  }

  async function updateStatus(id: string, status: "APPROVED" | "REJECTED" | "PENDING") {
    setBusy(true);
    try {
      const res = await fetch(`/api/admin/admissions/${id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ status, reviewNotes }),
      });
      if (!res.ok) {
        notify(t.p2.actionFailed, "error");
        return;
      }
      notify(t.p2.updatedSuccess, "success");
      setSelected(null);
      void load();
    } finally {
      setBusy(false);
    }
  }

  async function convertToStudent(app: AdmissionApplication) {
    if (!window.confirm(`Convert "${app.studentFullName}" (${app.applicationNo}) into a registered SVC student with automatic fee assignment?`)) {
      return;
    }
    setBusy(true);
    try {
      const res = await fetch(`/api/admin/admissions/${app.id}/convert`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({}),
      });
      const d = await res.json().catch(() => ({}));
      if (!res.ok || !d.ok) {
        notify(
          d.error === "alreadyConverted"
            ? "This application was already converted to a student."
            : d.error === "mustApproveFirst"
            ? "Approve the application before converting."
            : t.p2.actionFailed,
          "error"
        );
        return;
      }
      setSelected(null);
      setCreds({
        ...d.credentials,
        fullName: d.student.fullName,
        studentId: d.student.id,
      });
      notify("Student account created and fee assigned!", "success");
      void load();
    } finally {
      setBusy(false);
    }
  }

  async function handleDelete(id: string) {
    if (!window.confirm(t.p2.confirmDeleteBody)) return;
    const res = await fetch(`/api/admin/admissions/${id}`, { method: "DELETE" });
    if (res.ok) {
      notify(t.p2.deletedSuccess, "success");
      setSelected(null);
      void load();
    }
  }

  const statusBadge = (s: AdmissionStatus) => {
    if (s === "APPROVED") return <Badge variant="success">{t.admission.statusApproved}</Badge>;
    if (s === "REJECTED") return <Badge variant="danger">{t.admission.statusRejected}</Badge>;
    if (s === "CONVERTED") return <Badge variant="indigo">{t.admission.statusConverted}</Badge>;
    return <Badge variant="warning">{t.admission.statusPending}</Badge>;
  };

  const tabs: { id: "" | AdmissionStatus; label: string }[] = [
    { id: "", label: t.common.all },
    { id: "PENDING", label: t.admission.statusPending },
    { id: "APPROVED", label: t.admission.statusApproved },
    { id: "REJECTED", label: t.admission.statusRejected },
    { id: "CONVERTED", label: t.admission.statusConverted },
  ];

  return (
    <div className="space-y-5">
      <PageHeader
        title={t.admission.adminTitle}
        subtitle={t.admission.adminSubtitle}
        action={
          <Link
            href="/admission"
            target="_blank"
            className="inline-flex min-h-[42px] items-center gap-2 rounded-xl border border-[#CBD5E1] bg-white px-4 py-2 text-xs font-bold text-[#0B1B5B] shadow-xs hover:bg-[#F8FAFC]"
          >
            <span>Open Public Form</span>
            <ExternalLink className="h-3.5 w-3.5 text-[#64748B]" aria-hidden="true" />
          </Link>
        }
      />

      {migrationPending && (
        <div className="flex items-start gap-3 rounded-2xl border border-[#FDE68A] bg-[#FFFBEB] p-4 text-xs text-[#78350F]">
          <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0 text-[#D97706]" aria-hidden="true" />
          <div>
            <p className="font-bold text-[#92400E]">Migration 0012 Pending</p>
            <p className="mt-0.5">
              Run <code>supabase/migrations/0012_admission_management.sql</code> in Supabase SQL Editor to enable admission applications.
            </p>
          </div>
        </div>
      )}

      {/* Filters */}
      <Card className="space-y-3">
        <div className="flex flex-wrap items-center justify-center gap-2">
          {tabs.map((tab) => (
            <button
              key={tab.id || "ALL"}
              type="button"
              onClick={() => setStatusFilter(tab.id)}
              className={cn(
                "min-h-[36px] rounded-full border px-4 text-xs font-bold transition-all cursor-pointer svc-focus",
                statusFilter === tab.id
                  ? "border-[#0B1B5B] bg-[#0B1B5B] text-white"
                  : "border-[#E2E8F0] bg-[#F8FAFC] text-[#475569] hover:border-[#0B1B5B]/30"
              )}
            >
              {tab.label}
            </button>
          ))}
        </div>
        <div className="relative mx-auto max-w-md">
          <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-[#64748B]" aria-hidden="true" />
          <Input
            value={q}
            onChange={(e) => setQ(e.target.value)}
            placeholder="Search by student, parent, school, or application no..."
            className="pl-9"
          />
        </div>
      </Card>

      {/* Results */}
      {loading ? (
        <Card className="p-8 text-center text-xs text-[#64748B]">{t.common.loading}</Card>
      ) : items.length === 0 ? (
        <EmptyState
          icon={<ClipboardList className="h-6 w-6" />}
          title={t.admission.emptyTitle}
          description={t.admission.emptyBody}
        />
      ) : (
        <div className="grid grid-cols-1 gap-3.5 md:grid-cols-2">
          {items.map((app) => (
            <Card key={app.id} hoverable className="space-y-3">
              <div className="flex flex-wrap items-start justify-between gap-2">
                <div>
                  <p className="font-mono text-[11px] font-bold text-[#64748B]">
                    {app.applicationNo}
                  </p>
                  <h3 className="text-base font-extrabold text-[#0B1B5B]">
                    {app.studentFullName}
                  </h3>
                  <p className="text-xs text-[#475569]">
                    Parent: {app.parentFullName}
                  </p>
                </div>
                {statusBadge(app.status)}
              </div>

              <div className="grid grid-cols-2 gap-2 rounded-xl border border-[#E2E8F0] bg-[#F8FAFC] p-3 text-xs">
                <div>
                  <span className="block text-[10px] font-semibold text-[#64748B]">Standard</span>
                  <span className="font-bold text-[#0F172A]">{app.standardLabel}</span>
                </div>
                <div>
                  <span className="block text-[10px] font-semibold text-[#64748B]">Last Exam %</span>
                  <span className="font-bold text-[#0B1B5B] tabular-nums">
                    {app.lastExamPercentage}%
                  </span>
                </div>
                <div>
                  <span className="block text-[10px] font-semibold text-[#64748B]">School</span>
                  <span className="font-medium text-[#0F172A] truncate block">{app.schoolName}</span>
                </div>
                <div>
                  <span className="block text-[10px] font-semibold text-[#64748B]">Submitted</span>
                  <span className="font-medium text-[#475569]">{formatDate(app.createdAt, locale)}</span>
                </div>
              </div>

              <div className="flex flex-wrap items-center justify-end gap-2 pt-1">
                <Button size="sm" variant="outline" onClick={() => openDetail(app)}>
                  <Eye className="h-3.5 w-3.5" aria-hidden="true" />
                  <span>{t.common.view}</span>
                </Button>
                {app.status === "APPROVED" && (
                  <Button
                    size="sm"
                    variant="gold"
                    loading={busy}
                    onClick={() => void convertToStudent(app)}
                  >
                    <UserPlus className="h-3.5 w-3.5" aria-hidden="true" />
                    <span>{t.admission.convertToStudent}</span>
                  </Button>
                )}
                {app.convertedStudentUserId && (
                  <Link
                    href={`/admin/students/${app.convertedStudentUserId}`}
                    className="inline-flex min-h-[36px] items-center gap-1 rounded-lg bg-[#E0E7FF] px-3 text-xs font-bold text-[#0B1B5B]"
                  >
                    <span>View Student</span>
                  </Link>
                )}
              </div>
            </Card>
          ))}
        </div>
      )}

      {/* Detail & Review Modal */}
      <Modal
        open={Boolean(selected)}
        onClose={() => setSelected(null)}
        title={selected?.studentFullName ?? ""}
        subtitle={selected?.applicationNo}
        size="lg"
      >
        {selected && (
          <div className="space-y-4">
            <div className="flex items-center justify-between">
              {statusBadge(selected.status)}
              <span className="text-xs text-[#64748B]">{formatDate(selected.createdAt, locale)}</span>
            </div>
            <dl className="grid grid-cols-1 gap-3 sm:grid-cols-2 text-xs">
              <div className="rounded-xl bg-[#F8FAFC] p-3 border border-[#E2E8F0]">
                <dt className="text-[#64748B] font-semibold">{t.admission.studentFullName}</dt>
                <dd className="mt-0.5 font-bold text-[#0F172A]">{selected.studentFullName}</dd>
              </div>
              <div className="rounded-xl bg-[#F8FAFC] p-3 border border-[#E2E8F0]">
                <dt className="text-[#64748B] font-semibold">{t.admission.parentFullName}</dt>
                <dd className="mt-0.5 font-bold text-[#0F172A]">{selected.parentFullName}</dd>
              </div>
              <div className="sm:col-span-2 rounded-xl bg-[#F8FAFC] p-3 border border-[#E2E8F0]">
                <dt className="text-[#64748B] font-semibold">{t.admission.address}</dt>
                <dd className="mt-0.5 font-bold text-[#0F172A]">{selected.address}</dd>
              </div>
              <div className="rounded-xl bg-[#F8FAFC] p-3 border border-[#E2E8F0]">
                <dt className="text-[#64748B] font-semibold">{t.admission.schoolName}</dt>
                <dd className="mt-0.5 font-bold text-[#0F172A]">{selected.schoolName}</dd>
              </div>
              <div className="rounded-xl bg-[#F8FAFC] p-3 border border-[#E2E8F0]">
                <dt className="text-[#64748B] font-semibold">{t.admission.schoolTime}</dt>
                <dd className="mt-0.5 font-bold text-[#0F172A]">{selected.schoolTime}</dd>
              </div>
              <div className="rounded-xl bg-[#F8FAFC] p-3 border border-[#E2E8F0]">
                <dt className="text-[#64748B] font-semibold">{t.admission.standardRequired}</dt>
                <dd className="mt-0.5 font-bold text-[#0B1B5B]">{selected.standardLabel}</dd>
              </div>
              <div className="rounded-xl bg-[#F8FAFC] p-3 border border-[#E2E8F0]">
                <dt className="text-[#64748B] font-semibold">{t.admission.lastExamPercentage}</dt>
                <dd className="mt-0.5 font-bold text-[#0B1B5B] tabular-nums">{selected.lastExamPercentage}%</dd>
              </div>
              <div className="sm:col-span-2 rounded-xl bg-[#F8FAFC] p-3 border border-[#E2E8F0]">
                <dt className="text-[#64748B] font-semibold">{t.admission.parentOccupation}</dt>
                <dd className="mt-0.5 font-bold text-[#0F172A]">{selected.parentOccupation}</dd>
              </div>
            </dl>

            {selected.status !== "CONVERTED" && (
              <>
                <div>
                  <label className="mb-1 block text-xs font-semibold text-[#0F172A]">
                    {t.admission.reviewNotes}
                  </label>
                  <Input
                    value={reviewNotes}
                    onChange={(e) => setReviewNotes(e.target.value)}
                    placeholder="Optional admin notes..."
                  />
                </div>
                <div className="flex flex-wrap items-center justify-between gap-2 border-t border-[#E2E8F0] pt-3">
                  <Button
                    size="sm"
                    variant="ghost"
                    onClick={() => void handleDelete(selected.id)}
                  >
                    <Trash2 className="h-4 w-4 text-[#DC2626]" aria-hidden="true" />
                    <span className="text-[#DC2626]">{t.p2.delete}</span>
                  </Button>
                  <div className="flex flex-wrap items-center gap-2">
                    <Button
                      size="sm"
                      variant="danger"
                      loading={busy}
                      onClick={() => void updateStatus(selected.id, "REJECTED")}
                    >
                      <XCircle className="h-4 w-4" aria-hidden="true" />
                      <span>{t.admission.reject}</span>
                    </Button>
                    <Button
                      size="sm"
                      variant="primary"
                      loading={busy}
                      onClick={() => void updateStatus(selected.id, "APPROVED")}
                    >
                      <CheckCircle2 className="h-4 w-4" aria-hidden="true" />
                      <span>{t.admission.approve}</span>
                    </Button>
                    {selected.status === "APPROVED" && (
                      <Button
                        size="sm"
                        variant="gold"
                        loading={busy}
                        onClick={() => void convertToStudent(selected)}
                      >
                        <UserPlus className="h-4 w-4" aria-hidden="true" />
                        <span>{t.admission.convertToStudent}</span>
                      </Button>
                    )}
                  </div>
                </div>
              </>
            )}
          </div>
        )}
      </Modal>

      {/* One-time Credentials Reveal Modal */}
      <Modal
        open={Boolean(creds)}
        onClose={() => setCreds(null)}
        title={t.p2.students.credentialsTitle}
        subtitle={t.p2.students.credentialsWarning}
        size="sm"
      >
        {creds && (
          <div className="space-y-4">
            <div className="rounded-xl border border-[#FDE68A] bg-[#FFFBEB] p-4 space-y-2 text-xs">
              <p><strong>{t.student.fullName}:</strong> {creds.fullName}</p>
              <p className="font-mono"><strong>{t.student.studentId}:</strong> {creds.studentCode}</p>
              <p className="font-mono"><strong>{t.p2.students.username}:</strong> {creds.username}</p>
              <p className="font-mono"><strong>{t.p2.students.tempPassword}:</strong> {creds.temporaryPassword}</p>
            </div>
            <div className="flex justify-end gap-2">
              <Button
                variant="outline"
                onClick={() => {
                  const txt = `Student ID: ${creds.studentCode}\nUsername: ${creds.username}\nPassword: ${creds.temporaryPassword}`;
                  navigator.clipboard?.writeText(txt).catch(() => {});
                  setCopied(true);
                  window.setTimeout(() => setCopied(false), 2000);
                }}
              >
                {copied ? <Check className="h-4 w-4" /> : <Copy className="h-4 w-4" />}
                <span>{copied ? t.common.copied : t.common.copy}</span>
              </Button>
              <Link
                href={`/admin/students/${creds.studentId}`}
                className="inline-flex min-h-[44px] items-center rounded-xl bg-[#0B1B5B] px-4 text-sm font-bold text-white"
              >
                View Student
              </Link>
            </div>
          </div>
        )}
      </Modal>
    </div>
  );
}
