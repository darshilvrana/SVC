"use client";

import React, { useState } from "react";
import { BookOpen, Plus, Send } from "lucide-react";
import type { UserRole } from "@/lib/types";
import { useI18n } from "@/components/providers/I18nProvider";
import { useToast } from "@/components/ui/ToastProvider";
import { formatDate } from "@/lib/utils";
import { Badge, Button, Card, EmptyState, Input, PageHeader } from "@/components/ui/primitives";
import { Modal } from "@/components/ui/Modal";
import { Select } from "@/components/ui/Select";

interface AssignmentRow {
  id: string;
  title: string;
  description?: string;
  instructions?: string | null;
  course_name: string;
  subject_name?: string | null;
  batch_name?: string | null;
  issue_date: string;
  due_date: string;
  status: string;
  submission_count?: number;
  submission_status?: string | null;
  submission_answer?: string | null;
  submission_feedback?: string | null;
  submission_score?: string | null;
  student_name?: string | null;
}

interface CourseOpt {
  id: string;
  name_en: string;
}

export function AssignmentsView({
  role,
  initialItems,
  courses = [],
}: {
  role: UserRole;
  initialItems: AssignmentRow[];
  courses?: CourseOpt[];
}) {
  const { t, locale } = useI18n();
  const { notify } = useToast();
  const [items, setItems] = useState<AssignmentRow[]>(initialItems);
  const [createOpen, setCreateOpen] = useState(false);
  const [submitTarget, setSubmitTarget] = useState<AssignmentRow | null>(null);
  const [answerText, setAnswerText] = useState("");
  const [saving, setSaving] = useState(false);

  const canCreate = role === "OWNER" || role === "ADMIN" || role === "TEACHER";
  const canSubmit = role === "STUDENT";

  const today = new Date().toISOString().slice(0, 10);
  const [form, setForm] = useState({
    title: "",
    description: "",
    instructions: "",
    courseId: courses[0]?.id ?? "",
    issueDate: today,
    dueDate: today,
    status: "PUBLISHED",
  });

  async function refresh() {
    const res = await fetch("/api/assignments");
    if (res.ok) {
      const data = await res.json();
      setItems(data.items ?? []);
    }
  }

  async function handleCreate(e: React.FormEvent) {
    e.preventDefault();
    setSaving(true);
    try {
      const res = await fetch("/api/assignments", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(form),
      });
      const data = await res.json();
      if (!res.ok) {
        notify(data.error || t.p2.actionFailed, "error");
        return;
      }
      notify(t.stage3.assignments.saved, "success");
      setCreateOpen(false);
      setForm({ ...form, title: "", description: "", instructions: "" });
      await refresh();
    } catch {
      notify(t.p2.actionFailed, "error");
    } finally {
      setSaving(false);
    }
  }

  async function handleSubmitWork(e: React.FormEvent) {
    e.preventDefault();
    if (!submitTarget) return;
    setSaving(true);
    try {
      const res = await fetch(`/api/assignments/${submitTarget.id}/submit`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ answerText }),
      });
      const data = await res.json();
      if (!res.ok) {
        notify(data.error || t.p2.actionFailed, "error");
        return;
      }
      notify(t.stage3.assignments.submittedDone, "success");
      setSubmitTarget(null);
      setAnswerText("");
      await refresh();
    } catch {
      notify(t.p2.actionFailed, "error");
    } finally {
      setSaving(false);
    }
  }

  const subBadge = (status?: string | null) => {
    if (status === "REVIEWED") return <Badge variant="success">{t.stage3.assignments.reviewed}</Badge>;
    if (status === "LATE") return <Badge variant="warning">{t.stage3.assignments.late}</Badge>;
    if (status === "SUBMITTED") return <Badge variant="indigo">{t.stage3.assignments.submitted}</Badge>;
    return <Badge variant="neutral">{t.stage3.assignments.pending}</Badge>;
  };

  const roleSubtitle =
    role === "STUDENT"
      ? "View assigned homework, submit answers, and track teacher feedback."
      : role === "PARENT"
      ? "Monitor your linked children's homework status, due dates, and feedback."
      : t.stage3.assignments.subtitle;

  return (
    <div className="space-y-6">
      <PageHeader
        title={t.stage3.assignments.title}
        subtitle={roleSubtitle}
        action={
          canCreate && courses.length > 0 ? (
            <Button variant="gold" onClick={() => setCreateOpen(true)}>
              <Plus className="h-4 w-4" aria-hidden="true" />
              <span>{t.stage3.assignments.newAssignment}</span>
            </Button>
          ) : undefined
        }
      />

      {items.length === 0 ? (
        <EmptyState
          icon={<BookOpen className="h-6 w-6" />}
          title={t.stage3.assignments.title}
          description={t.stage3.assignments.noAssignments}
        />
      ) : (
        <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
          {items.map((a, idx) => (
            <Card key={`${a.id}-${a.student_name ?? idx}`} hoverable accent="indigo" className="p-5 flex flex-col justify-between gap-4">
              <div className="space-y-2">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <Badge variant="indigo">{a.course_name}</Badge>
                  {(role === "STUDENT" || role === "PARENT") ? subBadge(a.submission_status) : <Badge variant="gold">{a.status}</Badge>}
                </div>
                <h2 className="text-base font-bold text-[#0B1B5B]">{a.title}</h2>
                {a.student_name && (
                  <p className="text-xs font-semibold text-[#6D28D9]">{a.student_name}</p>
                )}
                {a.description && <p className="text-xs text-[#475569]">{a.description}</p>}
                <p className="text-xs text-[#64748B]">
                  {t.stage3.assignments.dueDate}: <strong>{formatDate(a.due_date, locale)}</strong>
                  {typeof a.submission_count === "number" && ` • ${a.submission_count} submissions`}
                </p>
                {a.submission_feedback && (
                  <div className="rounded-lg bg-[#ECFDF5] p-2.5 text-xs text-[#065F46]">
                    <strong>{t.stage3.assignments.feedback}:</strong> {a.submission_feedback}
                    {a.submission_score ? ` (${a.submission_score})` : ""}
                  </div>
                )}
              </div>
              {canSubmit && (
                <div className="border-t border-[#E2E8F0] pt-3">
                  <Button
                    variant="gold"
                    size="md"
                    className="w-full sm:w-auto"
                    onClick={() => {
                      setSubmitTarget(a);
                      setAnswerText(a.submission_answer ?? "");
                    }}
                  >
                    <Send className="h-3.5 w-3.5" aria-hidden="true" />
                    <span>{t.stage3.assignments.submitWork}</span>
                  </Button>
                </div>
              )}
            </Card>
          ))}
        </div>
      )}

      <Modal open={createOpen} onClose={() => setCreateOpen(false)} title={t.stage3.assignments.newAssignment}>
        <form onSubmit={handleCreate} className="space-y-3">
          <div>
            <label className="mb-1 block text-xs font-semibold text-[#334155]">Title *</label>
            <Input required value={form.title} onChange={(e) => setForm({ ...form, title: e.target.value })} />
          </div>
          <div>
            <label className="mb-1 block text-xs font-semibold text-[#334155]">{t.common.course} *</label>
            <Select
              value={form.courseId}
              onChange={(e) => setForm({ ...form, courseId: e.target.value })}
              className="min-h-[44px] w-full rounded-xl border border-[#CBD5E1] bg-white px-3 text-sm font-medium text-[#0F172A] svc-focus"
            >
              {courses.map((c) => (
                <option key={c.id} value={c.id}>{c.name_en}</option>
              ))}
            </Select>
          </div>
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="mb-1 block text-xs font-semibold text-[#334155]">{t.stage3.assignments.issueDate}</label>
              <Input type="date" value={form.issueDate} onChange={(e) => setForm({ ...form, issueDate: e.target.value })} />
            </div>
            <div>
              <label className="mb-1 block text-xs font-semibold text-[#334155]">{t.stage3.assignments.dueDate}</label>
              <Input type="date" value={form.dueDate} onChange={(e) => setForm({ ...form, dueDate: e.target.value })} />
            </div>
          </div>
          <div>
            <label className="mb-1 block text-xs font-semibold text-[#334155]">{t.common.description}</label>
            <Input value={form.description} onChange={(e) => setForm({ ...form, description: e.target.value })} />
          </div>
          <div className="flex justify-end gap-2 pt-2">
            <Button variant="outline" type="button" onClick={() => setCreateOpen(false)}>{t.common.cancel}</Button>
            <Button variant="gold" type="submit" disabled={saving}>{saving ? t.common.saving : t.common.save}</Button>
          </div>
        </form>
      </Modal>

      <Modal open={Boolean(submitTarget)} onClose={() => setSubmitTarget(null)} title={submitTarget?.title ?? t.stage3.assignments.submitWork}>
        <form onSubmit={handleSubmitWork} className="space-y-3">
          <div>
            <label className="mb-1 block text-xs font-semibold text-[#334155]">{t.stage3.assignments.answerText}</label>
            <textarea
              required
              rows={5}
              value={answerText}
              onChange={(e) => setAnswerText(e.target.value)}
              className="w-full rounded-xl border border-[#CBD5E1] bg-white p-3 text-sm text-[#0F172A] svc-focus"
            />
          </div>
          <div className="flex justify-end gap-2">
            <Button variant="outline" type="button" onClick={() => setSubmitTarget(null)}>{t.common.cancel}</Button>
            <Button variant="gold" type="submit" disabled={saving}>{saving ? t.common.saving : t.stage3.assignments.submitWork}</Button>
          </div>
        </form>
      </Modal>
    </div>
  );
}
