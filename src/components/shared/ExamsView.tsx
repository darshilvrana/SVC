"use client";

import React, { useState } from "react";
import { Download, GraduationCap, Plus } from "lucide-react";
import type { UserRole } from "@/lib/types";
import { useI18n } from "@/components/providers/I18nProvider";
import { useToast } from "@/components/ui/ToastProvider";
import { formatDate } from "@/lib/utils";
import { Badge, Button, Card, EmptyState, Input, PageHeader } from "@/components/ui/primitives";
import { Modal } from "@/components/ui/Modal";

interface ExamRow {
  id: string;
  name: string;
  exam_type: string;
  course_name: string;
  batch_name?: string | null;
  total_marks: number;
  passing_marks: number;
  exam_date?: string | null;
  status: string;
  subject_count?: number;
}

export function ExamsView({
  role,
  initialItems,
  courses = [],
}: {
  role: UserRole;
  initialItems: ExamRow[];
  courses?: { id: string; name_en: string }[];
}) {
  const { t, locale } = useI18n();
  const { notify } = useToast();
  const [items, setItems] = useState<ExamRow[]>(initialItems);
  const [open, setOpen] = useState(false);
  const [saving, setSaving] = useState(false);

  const canCreate = role === "OWNER" || role === "ADMIN";
  const canExport = role === "OWNER" || role === "ADMIN" || role === "TEACHER";

  const [form, setForm] = useState({
    name: "",
    examType: "UNIT_TEST",
    courseId: courses[0]?.id ?? "",
    totalMarks: "100",
    passingMarks: "35",
    examDate: new Date().toISOString().slice(0, 10),
    status: "SCHEDULED",
  });

  async function refresh() {
    const res = await fetch("/api/exams");
    if (res.ok) {
      const data = await res.json();
      setItems(data.items ?? []);
    }
  }

  async function handleCreate(e: React.FormEvent) {
    e.preventDefault();
    setSaving(true);
    try {
      const res = await fetch("/api/exams", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          ...form,
          totalMarks: Number(form.totalMarks),
          passingMarks: Number(form.passingMarks),
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        notify(data.error || t.p2.actionFailed, "error");
        return;
      }
      notify(t.phase5b.exams.saved, "success");
      setOpen(false);
      setForm({ ...form, name: "" });
      await refresh();
    } catch {
      notify(t.p2.actionFailed, "error");
    } finally {
      setSaving(false);
    }
  }

  return (
    <div className="space-y-6">
      <PageHeader
        title={t.phase5b.exams.title}
        subtitle={t.phase5b.exams.subtitle}
        action={
          canCreate && courses.length > 0 ? (
            <Button variant="gold" onClick={() => setOpen(true)}>
              <Plus className="h-4 w-4" aria-hidden="true" />
              <span>{t.phase5b.exams.newExam}</span>
            </Button>
          ) : undefined
        }
      />

      {items.length === 0 ? (
        <Card className="p-6">
          <EmptyState
            icon={<GraduationCap className="h-6 w-6" />}
            title={t.phase5b.exams.title}
            description={t.phase5b.exams.noExams}
          />
        </Card>
      ) : (
        <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
          {items.map((ex) => (
            <Card key={ex.id} className="p-5 flex flex-col justify-between gap-3">
              <div className="space-y-1.5">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <Badge variant="indigo">{ex.exam_type}</Badge>
                  <Badge variant={ex.status === "PUBLISHED" ? "success" : "gold"}>{ex.status}</Badge>
                </div>
                <h2 className="text-base font-bold text-[#0B1B5B]">{ex.name}</h2>
                <p className="text-xs text-[#475569]">
                  {ex.course_name}
                  {ex.batch_name ? ` • ${ex.batch_name}` : ""}
                </p>
                <p className="text-xs text-[#64748B]">
                  {t.phase5b.exams.totalMarks}: <strong>{ex.total_marks}</strong> • {t.phase5b.exams.passingMarks}: <strong>{ex.passing_marks}</strong>
                  {ex.exam_date ? ` • ${formatDate(ex.exam_date, locale)}` : ""}
                </p>
              </div>
              {canExport && (
                <a
                  href={`/api/exams/${ex.id}/export`}
                  className="inline-flex min-h-[38px] items-center justify-center gap-1.5 rounded-xl border border-[#CBD5E1] bg-white px-3 text-xs font-semibold text-[#0B1B5B] hover:bg-[#E0E7FF]/40"
                >
                  <Download className="h-3.5 w-3.5" aria-hidden="true" />
                  <span>{t.phase5b.exams.exportResults}</span>
                </a>
              )}
            </Card>
          ))}
        </div>
      )}

      <Modal open={open} onClose={() => setOpen(false)} title={t.phase5b.exams.newExam}>
        <form onSubmit={handleCreate} className="space-y-3">
          <div>
            <label className="mb-1 block text-xs font-semibold text-[#334155]">Exam Name *</label>
            <Input required value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} />
          </div>
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            <div>
              <label className="mb-1 block text-xs font-semibold text-[#334155]">{t.common.course}</label>
              <select
                value={form.courseId}
                onChange={(e) => setForm({ ...form, courseId: e.target.value })}
                className="min-h-[44px] w-full rounded-xl border border-[#CBD5E1] bg-white px-3 text-sm font-medium text-[#0F172A] svc-focus"
              >
                {courses.map((c) => (
                  <option key={c.id} value={c.id}>{c.name_en}</option>
                ))}
              </select>
            </div>
            <div>
              <label className="mb-1 block text-xs font-semibold text-[#334155]">Type</label>
              <select
                value={form.examType}
                onChange={(e) => setForm({ ...form, examType: e.target.value })}
                className="min-h-[44px] w-full rounded-xl border border-[#CBD5E1] bg-white px-3 text-sm font-medium text-[#0F172A] svc-focus"
              >
                <option value="UNIT_TEST">UNIT_TEST</option>
                <option value="WEEKLY_TEST">WEEKLY_TEST</option>
                <option value="MONTHLY_TEST">MONTHLY_TEST</option>
                <option value="MIDTERM">MIDTERM</option>
                <option value="FINAL">FINAL</option>
                <option value="CUSTOM">CUSTOM</option>
              </select>
            </div>
            <div>
              <label className="mb-1 block text-xs font-semibold text-[#334155]">{t.phase5b.exams.totalMarks}</label>
              <Input type="number" min={1} required value={form.totalMarks} onChange={(e) => setForm({ ...form, totalMarks: e.target.value })} />
            </div>
            <div>
              <label className="mb-1 block text-xs font-semibold text-[#334155]">{t.phase5b.exams.passingMarks}</label>
              <Input type="number" min={0} required value={form.passingMarks} onChange={(e) => setForm({ ...form, passingMarks: e.target.value })} />
            </div>
          </div>
          <div>
            <label className="mb-1 block text-xs font-semibold text-[#334155]">{t.phase5b.exams.examDate}</label>
            <Input type="date" value={form.examDate} onChange={(e) => setForm({ ...form, examDate: e.target.value })} />
          </div>
          <div className="flex justify-end gap-2 pt-2">
            <Button variant="outline" type="button" onClick={() => setOpen(false)}>{t.common.cancel}</Button>
            <Button variant="gold" type="submit" disabled={saving}>{saving ? t.common.saving : t.common.save}</Button>
          </div>
        </form>
      </Modal>
    </div>
  );
}
