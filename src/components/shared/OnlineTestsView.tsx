"use client";

import React, { useState } from "react";
import { Clock, Play, Send } from "lucide-react";
import type { UserRole } from "@/lib/types";
import { useI18n } from "@/components/providers/I18nProvider";
import { useToast } from "@/components/ui/ToastProvider";
import { Badge, Button, Card, EmptyState, PageHeader } from "@/components/ui/primitives";

interface TestRow {
  id: string;
  title: string;
  description?: string | null;
  course_name: string;
  duration_minutes: number;
  max_attempts: number;
  status: string;
  question_count?: number;
  attempt_count?: number;
  my_attempts?: number;
}

interface ActiveQuestion {
  id: string;
  questionType: string;
  prompt: string;
  options: string[] | null;
  marks: number;
}

export function OnlineTestsView({
  role,
  initialItems,
}: {
  role: UserRole;
  initialItems: TestRow[];
}) {
  const { t } = useI18n();
  const { notify } = useToast();
  const [items] = useState<TestRow[]>(initialItems);
  const [active, setActive] = useState<{
    testId: string;
    attemptId: string;
    expiresAt: string;
    questions: ActiveQuestion[];
  } | null>(null);
  const [answers, setAnswers] = useState<Record<string, string>>({});
  const [submitting, setSubmitting] = useState(false);

  async function startTest(testId: string) {
    try {
      const res = await fetch(`/api/tests/${testId}/attempt`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({}),
      });
      const data = await res.json();
      if (!res.ok) {
        notify(data.error || t.p2.actionFailed, "error");
        return;
      }
      setActive({ testId, attemptId: data.attemptId, expiresAt: data.expiresAt, questions: data.questions });
      setAnswers({});
    } catch {
      notify(t.p2.actionFailed, "error");
    }
  }

  async function submitTest() {
    if (!active) return;
    setSubmitting(true);
    try {
      const res = await fetch(`/api/tests/${active.testId}/attempt`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          attemptId: active.attemptId,
          answers: active.questions.map((q) => ({ questionId: q.id, answerText: answers[q.id] ?? "" })),
          finalize: true,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        notify(data.error || t.p2.actionFailed, "error");
        return;
      }
      notify(t.phase5b.tests.submitted, "success");
      setActive(null);
    } catch {
      notify(t.p2.actionFailed, "error");
    } finally {
      setSubmitting(false);
    }
  }

  if (active) {
    return (
      <div className="space-y-6">
        <PageHeader
          title={t.phase5b.tests.title}
          subtitle={`${t.phase5b.tests.timeLeft}: ${new Date(active.expiresAt).toLocaleTimeString()}`}
        />
        <div className="space-y-4">
          {active.questions.map((q, idx) => (
            <Card key={q.id} className="p-5 space-y-3">
              <div className="flex items-center justify-between">
                <Badge variant="indigo">Q{idx + 1} • {q.questionType}</Badge>
                <Badge variant="gold">{q.marks}m</Badge>
              </div>
              <p className="text-sm font-semibold text-[#0F172A]">{q.prompt}</p>
              {q.questionType === "MCQ" && Array.isArray(q.options) ? (
                <div className="space-y-2">
                  {q.options.map((opt) => (
                    <label key={opt} className="flex min-h-[44px] items-center gap-2.5 rounded-xl border border-[#E2E8F0] px-3 text-sm cursor-pointer hover:bg-[#F8FAFC]">
                      <input
                        type="radio"
                        name={q.id}
                        checked={answers[q.id] === opt}
                        onChange={() => setAnswers((a) => ({ ...a, [q.id]: opt }))}
                      />
                      <span>{opt}</span>
                    </label>
                  ))}
                </div>
              ) : (
                <textarea
                  rows={3}
                  value={answers[q.id] ?? ""}
                  onChange={(e) => setAnswers((a) => ({ ...a, [q.id]: e.target.value }))}
                  className="w-full rounded-xl border border-[#CBD5E1] bg-white p-3 text-sm text-[#0F172A]"
                />
              )}
            </Card>
          ))}
        </div>
        <div className="flex justify-end">
          <Button variant="gold" disabled={submitting} onClick={submitTest}>
            <Send className="h-4 w-4" aria-hidden="true" />
            <span>{submitting ? t.common.saving : t.phase5b.tests.submitTest}</span>
          </Button>
        </div>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <PageHeader title={t.phase5b.tests.title} subtitle={t.phase5b.tests.subtitle} />

      {items.length === 0 ? (
        <Card className="p-6">
          <EmptyState
            icon={<Clock className="h-6 w-6" />}
            title={t.phase5b.tests.title}
            description={t.phase5b.tests.noTests}
          />
        </Card>
      ) : (
        <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
          {items.map((ot) => (
            <Card key={ot.id} className="p-5 flex flex-col justify-between gap-3">
              <div className="space-y-1.5">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <Badge variant="indigo">{ot.course_name}</Badge>
                  <Badge variant={ot.status === "PUBLISHED" ? "success" : "neutral"}>{ot.status}</Badge>
                </div>
                <h2 className="text-base font-bold text-[#0B1B5B]">{ot.title}</h2>
                <p className="text-xs text-[#64748B]">
                  {ot.duration_minutes} min • {ot.question_count ?? 0} questions
                  {role === "STUDENT" && ` • ${ot.my_attempts ?? 0}/${ot.max_attempts} attempts`}
                </p>
              </div>
              {role === "STUDENT" && ot.status === "PUBLISHED" && (ot.my_attempts ?? 0) < ot.max_attempts && (
                <Button variant="gold" size="sm" onClick={() => startTest(ot.id)}>
                  <Play className="h-3.5 w-3.5" aria-hidden="true" />
                  <span>{t.phase5b.tests.startTest}</span>
                </Button>
              )}
            </Card>
          ))}
        </div>
      )}
    </div>
  );
}
