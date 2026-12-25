"use client";

import React, { useState } from "react";
import { Layers, Plus } from "lucide-react";
import type { UserRole } from "@/lib/types";
import { useI18n } from "@/components/providers/I18nProvider";
import { useToast } from "@/components/ui/ToastProvider";
import { Badge, Button, Card, EmptyState, Input, PageHeader } from "@/components/ui/primitives";
import { Modal } from "@/components/ui/Modal";

interface ChapterRow {
  id: string;
  title: string;
  course_name: string;
  subject_name: string;
  progress_status?: string | null;
}

export function ChaptersView({
  role,
  initialItems,
  courses = [],
  subjects = [],
}: {
  role: UserRole;
  initialItems: ChapterRow[];
  courses?: { id: string; name_en: string }[];
  subjects?: { id: string; course_id: string; name_en: string }[];
}) {
  const { t } = useI18n();
  const { notify } = useToast();
  const [items, setItems] = useState<ChapterRow[]>(initialItems);
  const [open, setOpen] = useState(false);
  const [saving, setSaving] = useState(false);
  const canEdit = role === "OWNER" || role === "ADMIN" || role === "TEACHER";

  const [form, setForm] = useState({
    courseId: courses[0]?.id ?? "",
    subjectId: subjects.find((s) => s.course_id === courses[0]?.id)?.id ?? "",
    title: "",
    description: "",
  });

  async function refresh() {
    const res = await fetch("/api/chapters");
    if (res.ok) {
      const data = await res.json();
      setItems(data.items ?? []);
    }
  }

  async function handleCreate(e: React.FormEvent) {
    e.preventDefault();
    setSaving(true);
    try {
      const res = await fetch("/api/chapters", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(form),
      });
      if (!res.ok) {
        notify(t.p2.actionFailed, "error");
        return;
      }
      notify(t.phase5b.chapters.saved, "success");
      setOpen(false);
      setForm({ ...form, title: "", description: "" });
      await refresh();
    } finally {
      setSaving(false);
    }
  }

  async function updateStatus(chapterId: string, status: "NOT_STARTED" | "IN_PROGRESS" | "COMPLETED") {
    const res = await fetch("/api/chapters", {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ chapterId, status }),
    });
    if (res.ok) {
      notify(t.phase5b.chapters.updated, "success");
      await refresh();
    }
  }

  return (
    <div className="space-y-6">
      <PageHeader
        title={t.phase5b.chapters.title}
        subtitle={t.phase5b.chapters.subtitle}
        action={
          canEdit && courses.length > 0 && subjects.length > 0 ? (
            <Button variant="gold" onClick={() => setOpen(true)}>
              <Plus className="h-4 w-4" aria-hidden="true" />
              <span>{t.phase5b.chapters.newChapter}</span>
            </Button>
          ) : undefined
        }
      />

      {items.length === 0 ? (
        <Card className="p-6">
          <EmptyState
            icon={<Layers className="h-6 w-6" />}
            title={t.phase5b.chapters.title}
            description={t.phase5b.chapters.noChapters}
          />
        </Card>
      ) : (
        <div className="space-y-3">
          {items.map((ch) => {
            const st = ch.progress_status ?? "NOT_STARTED";
            return (
              <Card key={ch.id} className="p-4 flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
                <div>
                  <p className="text-sm font-bold text-[#0B1B5B]">{ch.title}</p>
                  <p className="text-xs text-[#64748B]">{ch.course_name} • {ch.subject_name}</p>
                </div>
                <div className="flex flex-wrap items-center gap-2">
                  <Badge variant={st === "COMPLETED" ? "success" : st === "IN_PROGRESS" ? "gold" : "neutral"}>
                    {st}
                  </Badge>
                  {canEdit && (
                    <select
                      value={st}
                      onChange={(e) => updateStatus(ch.id, e.target.value as "NOT_STARTED" | "IN_PROGRESS" | "COMPLETED")}
                      className="min-h-[38px] rounded-lg border border-[#CBD5E1] bg-white px-2 text-xs font-semibold text-[#0F172A]"
                    >
                      <option value="NOT_STARTED">NOT_STARTED</option>
                      <option value="IN_PROGRESS">IN_PROGRESS</option>
                      <option value="COMPLETED">COMPLETED</option>
                    </select>
                  )}
                </div>
              </Card>
            );
          })}
        </div>
      )}

      <Modal open={open} onClose={() => setOpen(false)} title={t.phase5b.chapters.newChapter}>
        <form onSubmit={handleCreate} className="space-y-3">
          <div>
            <label className="mb-1 block text-xs font-semibold text-[#334155]">Title *</label>
            <Input required value={form.title} onChange={(e) => setForm({ ...form, title: e.target.value })} />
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
