"use client";

import React, { useState } from "react";
import { BookOpen, Plus } from "lucide-react";
import { useI18n } from "@/components/providers/I18nProvider";
import { useToast } from "@/components/ui/ToastProvider";
import { Badge, Button, Card, EmptyState, Input, PageHeader } from "@/components/ui/primitives";
import { Modal } from "@/components/ui/Modal";

interface QuestionRow {
  id: string;
  question_type: string;
  difficulty: string;
  prompt: string;
  marks: number;
  course_name: string;
  subject_name: string;
  status: string;
}

export function QuestionBankView({
  initialItems,
  courses = [],
  subjects = [],
}: {
  initialItems: QuestionRow[];
  courses: { id: string; name_en: string }[];
  subjects: { id: string; course_id: string; name_en: string }[];
}) {
  const { t } = useI18n();
  const { notify } = useToast();
  const [items, setItems] = useState<QuestionRow[]>(initialItems);
  const [open, setOpen] = useState(false);
  const [saving, setSaving] = useState(false);
  const [form, setForm] = useState({
    courseId: courses[0]?.id ?? "",
    subjectId: subjects.find((s) => s.course_id === courses[0]?.id)?.id ?? "",
    questionType: "MCQ",
    difficulty: "MEDIUM",
    prompt: "",
    correctAnswer: "",
    marks: "1",
    optionsText: "",
  });

  const filteredSubjects = subjects.filter((s) => s.course_id === form.courseId);

  async function refresh() {
    const res = await fetch("/api/questions");
    if (res.ok) {
      const data = await res.json();
      setItems(data.items ?? []);
    }
  }

  async function handleCreate(e: React.FormEvent) {
    e.preventDefault();
    setSaving(true);
    try {
      const options =
        form.questionType === "MCQ" && form.optionsText.trim()
          ? form.optionsText.split("\n").map((s) => s.trim()).filter(Boolean)
          : undefined;
      const res = await fetch("/api/questions", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          courseId: form.courseId,
          subjectId: form.subjectId,
          questionType: form.questionType,
          difficulty: form.difficulty,
          prompt: form.prompt,
          correctAnswer: form.correctAnswer,
          marks: Number(form.marks),
          options,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        notify(data.error || t.p2.actionFailed, "error");
        return;
      }
      notify(t.phase5b.questions.saved, "success");
      setOpen(false);
      setForm({ ...form, prompt: "", correctAnswer: "", optionsText: "" });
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
        title={t.phase5b.questions.title}
        subtitle={t.phase5b.questions.subtitle}
        action={
          courses.length > 0 && subjects.length > 0 ? (
            <Button variant="gold" onClick={() => setOpen(true)}>
              <Plus className="h-4 w-4" aria-hidden="true" />
              <span>{t.phase5b.questions.newQuestion}</span>
            </Button>
          ) : undefined
        }
      />

      {items.length === 0 ? (
        <Card className="p-6">
          <EmptyState
            icon={<BookOpen className="h-6 w-6" />}
            title={t.phase5b.questions.title}
            description={t.phase5b.questions.noQuestions}
          />
        </Card>
      ) : (
        <div className="space-y-3">
          {items.map((q) => (
            <Card key={q.id} className="p-4 space-y-2">
              <div className="flex flex-wrap items-center gap-2">
                <Badge variant="indigo">{q.question_type}</Badge>
                <Badge variant="gold">{q.difficulty}</Badge>
                <Badge variant="neutral">{q.marks}m</Badge>
                <span className="text-xs text-[#64748B]">{q.course_name} • {q.subject_name}</span>
              </div>
              <p className="text-sm font-semibold text-[#0F172A]">{q.prompt}</p>
            </Card>
          ))}
        </div>
      )}

      <Modal open={open} onClose={() => setOpen(false)} title={t.phase5b.questions.newQuestion}>
        <form onSubmit={handleCreate} className="space-y-3">
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            <div>
              <label className="mb-1 block text-xs font-semibold text-[#334155]">{t.common.course}</label>
              <select
                value={form.courseId}
                onChange={(e) => {
                  const nextCourse = e.target.value;
                  const firstSub = subjects.find((s) => s.course_id === nextCourse)?.id ?? "";
                  setForm({ ...form, courseId: nextCourse, subjectId: firstSub });
                }}
                className="min-h-[44px] w-full rounded-xl border border-[#CBD5E1] bg-white px-3 text-sm font-medium text-[#0F172A]"
              >
                {courses.map((c) => (
                  <option key={c.id} value={c.id}>{c.name_en}</option>
                ))}
              </select>
            </div>
            <div>
              <label className="mb-1 block text-xs font-semibold text-[#334155]">{t.common.subjects}</label>
              <select
                value={form.subjectId}
                onChange={(e) => setForm({ ...form, subjectId: e.target.value })}
                className="min-h-[44px] w-full rounded-xl border border-[#CBD5E1] bg-white px-3 text-sm font-medium text-[#0F172A]"
              >
                {filteredSubjects.map((s) => (
                  <option key={s.id} value={s.id}>{s.name_en}</option>
                ))}
              </select>
            </div>
            <div>
              <label className="mb-1 block text-xs font-semibold text-[#334155]">Type</label>
              <select
                value={form.questionType}
                onChange={(e) => setForm({ ...form, questionType: e.target.value })}
                className="min-h-[44px] w-full rounded-xl border border-[#CBD5E1] bg-white px-3 text-sm font-medium text-[#0F172A]"
              >
                <option value="MCQ">MCQ</option>
                <option value="TRUE_FALSE">TRUE_FALSE</option>
                <option value="FILL_BLANK">FILL_BLANK</option>
                <option value="SHORT_ANSWER">SHORT_ANSWER</option>
                <option value="DESCRIPTIVE">DESCRIPTIVE</option>
              </select>
            </div>
            <div>
              <label className="mb-1 block text-xs font-semibold text-[#334155]">{t.phase5b.questions.difficulty}</label>
              <select
                value={form.difficulty}
                onChange={(e) => setForm({ ...form, difficulty: e.target.value })}
                className="min-h-[44px] w-full rounded-xl border border-[#CBD5E1] bg-white px-3 text-sm font-medium text-[#0F172A]"
              >
                <option value="EASY">EASY</option>
                <option value="MEDIUM">MEDIUM</option>
                <option value="HARD">HARD</option>
              </select>
            </div>
          </div>
          <div>
            <label className="mb-1 block text-xs font-semibold text-[#334155]">{t.phase5b.questions.prompt} *</label>
            <textarea
              required
              rows={3}
              value={form.prompt}
              onChange={(e) => setForm({ ...form, prompt: e.target.value })}
              className="w-full rounded-xl border border-[#CBD5E1] bg-white p-3 text-sm text-[#0F172A]"
            />
          </div>
          {form.questionType === "MCQ" && (
            <div>
              <label className="mb-1 block text-xs font-semibold text-[#334155]">Options (one per line)</label>
              <textarea
                rows={3}
                value={form.optionsText}
                onChange={(e) => setForm({ ...form, optionsText: e.target.value })}
                className="w-full rounded-xl border border-[#CBD5E1] bg-white p-3 text-xs text-[#0F172A]"
              />
            </div>
          )}
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="mb-1 block text-xs font-semibold text-[#334155]">{t.phase5b.questions.correctAnswer}</label>
              <Input value={form.correctAnswer} onChange={(e) => setForm({ ...form, correctAnswer: e.target.value })} />
            </div>
            <div>
              <label className="mb-1 block text-xs font-semibold text-[#334155]">{t.phase5b.questions.marks}</label>
              <Input type="number" min={1} value={form.marks} onChange={(e) => setForm({ ...form, marks: e.target.value })} />
            </div>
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
