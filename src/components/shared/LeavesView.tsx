"use client";

import React, { useState } from "react";
import { CalendarDays, Check, Plus, X } from "lucide-react";
import type { UserRole } from "@/lib/types";
import { useI18n } from "@/components/providers/I18nProvider";
import { useToast } from "@/components/ui/ToastProvider";
import { formatDate } from "@/lib/utils";
import { Badge, Button, Card, EmptyState, Input, PageHeader } from "@/components/ui/primitives";
import { Modal } from "@/components/ui/Modal";

interface LeaveRow {
  id: string;
  student_name: string;
  student_code: string;
  start_date: string;
  end_date: string;
  reason: string;
  status: string;
  review_comment?: string | null;
  reviewed_by_name?: string | null;
}

interface ChildOpt {
  studentUserId: string;
  fullName: string;
  studentCode: string;
}

export function LeavesView({
  role,
  initialItems,
  childrenOptions = [],
}: {
  role: UserRole;
  initialItems: LeaveRow[];
  childrenOptions?: ChildOpt[];
}) {
  const { t, locale } = useI18n();
  const { notify } = useToast();
  const [items, setItems] = useState<LeaveRow[]>(initialItems);
  const [open, setOpen] = useState(false);
  const [saving, setSaving] = useState(false);

  const canSubmit = role === "STUDENT" || role === "PARENT";
  const canReview = role === "OWNER" || role === "ADMIN" || role === "TEACHER";

  const today = new Date().toISOString().slice(0, 10);
  const [form, setForm] = useState({
    studentUserId: childrenOptions[0]?.studentUserId ?? "",
    startDate: today,
    endDate: today,
    reason: "",
  });

  async function refresh() {
    const res = await fetch("/api/leaves");
    if (res.ok) {
      const data = await res.json();
      setItems(data.items ?? []);
    }
  }

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setSaving(true);
    try {
      const res = await fetch("/api/leaves", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(form),
      });
      const data = await res.json();
      if (!res.ok) {
        notify(data.error || t.p2.actionFailed, "error");
        return;
      }
      notify(t.stage3.leaves.submitted, "success");
      setOpen(false);
      setForm({ ...form, reason: "" });
      await refresh();
    } catch {
      notify(t.p2.actionFailed, "error");
    } finally {
      setSaving(false);
    }
  }

  async function handleStatus(id: string, status: "APPROVED" | "REJECTED" | "CANCELLED") {
    try {
      const res = await fetch(`/api/leaves/${id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ status }),
      });
      const data = await res.json();
      if (!res.ok) {
        notify(data.error || t.p2.actionFailed, "error");
        return;
      }
      notify(t.stage3.leaves.updated, "success");
      await refresh();
    } catch {
      notify(t.p2.actionFailed, "error");
    }
  }

  const badge = (status: string) => {
    if (status === "APPROVED") return <Badge variant="success">{status}</Badge>;
    if (status === "REJECTED") return <Badge variant="danger">{status}</Badge>;
    if (status === "CANCELLED") return <Badge variant="neutral">{status}</Badge>;
    return <Badge variant="warning">{status}</Badge>;
  };

  return (
    <div className="space-y-6">
      <PageHeader
        title={t.stage3.leaves.title}
        subtitle={t.stage3.leaves.subtitle}
        action={
          canSubmit && (role === "STUDENT" || childrenOptions.length > 0) ? (
            <Button variant="gold" onClick={() => setOpen(true)}>
              <Plus className="h-4 w-4" aria-hidden="true" />
              <span>{t.stage3.leaves.newRequest}</span>
            </Button>
          ) : undefined
        }
      />

      {items.length === 0 ? (
        <Card className="p-6">
          <EmptyState
            icon={<CalendarDays className="h-6 w-6" />}
            title={t.stage3.leaves.title}
            description={t.stage3.leaves.noLeaves}
          />
        </Card>
      ) : (
        <div className="space-y-3">
          {items.map((lr) => (
            <Card key={lr.id} className="p-5 flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
              <div className="space-y-1">
                <div className="flex flex-wrap items-center gap-2">
                  <span className="text-sm font-bold text-[#0B1B5B]">{lr.student_name}</span>
                  <span className="font-mono text-xs text-[#64748B]">{lr.student_code}</span>
                  {badge(lr.status)}
                </div>
                <p className="text-xs font-medium text-[#334155]">
                  {formatDate(lr.start_date, locale)} → {formatDate(lr.end_date, locale)}
                </p>
                <p className="text-xs text-[#475569]">{lr.reason}</p>
                {lr.reviewed_by_name && (
                  <p className="text-[11px] text-[#64748B]">Reviewed by {lr.reviewed_by_name}</p>
                )}
              </div>
              <div className="flex flex-wrap gap-2">
                {canReview && lr.status === "PENDING" && (
                  <>
                    <Button size="sm" variant="primary" onClick={() => handleStatus(lr.id, "APPROVED")}>
                      <Check className="h-3.5 w-3.5" aria-hidden="true" />
                      <span>{t.stage3.leaves.approve}</span>
                    </Button>
                    <Button size="sm" variant="danger" onClick={() => handleStatus(lr.id, "REJECTED")}>
                      <X className="h-3.5 w-3.5" aria-hidden="true" />
                      <span>{t.stage3.leaves.reject}</span>
                    </Button>
                  </>
                )}
                {canSubmit && lr.status === "PENDING" && (
                  <Button size="sm" variant="outline" onClick={() => handleStatus(lr.id, "CANCELLED")}>
                    {t.stage3.leaves.cancel}
                  </Button>
                )}
              </div>
            </Card>
          ))}
        </div>
      )}

      <Modal open={open} onClose={() => setOpen(false)} title={t.stage3.leaves.newRequest}>
        <form onSubmit={handleSubmit} className="space-y-3">
          {role === "PARENT" && (
            <div>
              <label className="mb-1 block text-xs font-semibold text-[#334155]">{t.stage3.childrenNav}</label>
              <select
                value={form.studentUserId}
                onChange={(e) => setForm({ ...form, studentUserId: e.target.value })}
                className="min-h-[44px] w-full rounded-xl border border-[#CBD5E1] bg-white px-3 text-sm font-medium text-[#0F172A] svc-focus"
              >
                {childrenOptions.map((c) => (
                  <option key={c.studentUserId} value={c.studentUserId}>
                    {c.fullName} ({c.studentCode})
                  </option>
                ))}
              </select>
            </div>
          )}
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="mb-1 block text-xs font-semibold text-[#334155]">{t.stage3.leaves.startDate}</label>
              <Input type="date" required value={form.startDate} onChange={(e) => setForm({ ...form, startDate: e.target.value })} />
            </div>
            <div>
              <label className="mb-1 block text-xs font-semibold text-[#334155]">{t.stage3.leaves.endDate}</label>
              <Input type="date" required value={form.endDate} onChange={(e) => setForm({ ...form, endDate: e.target.value })} />
            </div>
          </div>
          <div>
            <label className="mb-1 block text-xs font-semibold text-[#334155]">{t.stage3.leaves.reason}</label>
            <textarea
              required
              rows={3}
              value={form.reason}
              onChange={(e) => setForm({ ...form, reason: e.target.value })}
              className="w-full rounded-xl border border-[#CBD5E1] bg-white p-3 text-sm text-[#0F172A] svc-focus"
            />
          </div>
          <div className="flex justify-end gap-2">
            <Button variant="outline" type="button" onClick={() => setOpen(false)}>{t.common.cancel}</Button>
            <Button variant="gold" type="submit" disabled={saving}>{saving ? t.common.saving : t.common.save}</Button>
          </div>
        </form>
      </Modal>
    </div>
  );
}
