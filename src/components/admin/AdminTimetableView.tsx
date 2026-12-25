"use client";

import React, { useCallback, useEffect, useState } from "react";
import { Plus, Trash2, Clock } from "lucide-react";
import type { EducationCategoryItem } from "@/lib/types";
import { useI18n } from "@/components/providers/I18nProvider";
import { useToast } from "@/components/ui/ToastProvider";
import { Badge, Button, Card, EmptyState, Input, PageHeader } from "@/components/ui/primitives";
import { Modal } from "@/components/ui/Modal";
import { Select } from "@/components/ui/Select";

interface TimetableRow {
  id: string;
  weekday: number;
  start_time: string;
  end_time: string;
  teacher_name: string | null;
  room: string | null;
  is_published: number;
  subject_en: string;
  course_en: string;
  batch_name: string | null;
}

export function AdminTimetableView() {
  const { t, locale } = useI18n();
  const { notify } = useToast();

  const [items, setItems] = useState<TimetableRow[]>([]);
  const [categories, setCategories] = useState<EducationCategoryItem[]>([]);
  const [subjects, setSubjects] = useState<{ id: string; course_id: string; name_en: string }[]>([]);
  const [batches, setBatches] = useState<{ id: string; course_id: string; name: string }[]>([]);
  const [open, setOpen] = useState(false);

  const [form, setForm] = useState({
    courseId: "",
    batchId: "",
    subjectId: "",
    weekday: 1,
    startTime: "09:00",
    endTime: "10:00",
    teacherName: "",
    room: "",
    isPublished: true,
  });

  const load = useCallback(async () => {
    const [ttRes, catRes] = await Promise.all([
      fetch("/api/admin/timetable"),
      fetch("/api/admin/catalog"),
    ]);
    if (ttRes.ok) {
      const d = await ttRes.json();
      setItems(d.items ?? []);
    }
    if (catRes.ok) {
      const c = await catRes.json();
      setCategories(c.categories ?? []);
      setSubjects(c.subjects ?? []);
      setBatches(c.batches ?? []);
    }
  }, []);

  useEffect(() => {
    void load();
  }, [load]);

  const allCourses = categories.flatMap((c) => c.courses);
  const days = [
    t.student.days.mon,
    t.student.days.tue,
    t.student.days.wed,
    t.student.days.thu,
    t.student.days.fri,
    t.student.days.sat,
  ];

  async function handleCreate(e: React.FormEvent) {
    e.preventDefault();
    const res = await fetch("/api/admin/timetable", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(form),
    });
    const d = await res.json().catch(() => ({}));
    if (res.status === 409 && d.error === "timeConflict") {
      notify(t.p2.timetable.conflictError, "error");
      return;
    }
    if (!res.ok) {
      notify(t.p2.actionFailed, "error");
      return;
    }
    setOpen(false);
    notify(t.p2.createdSuccess, "success");
    void load();
  }

  async function togglePublish(row: TimetableRow) {
    await fetch(`/api/admin/timetable/${row.id}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ isPublished: row.is_published !== 1 }),
    });
    void load();
  }

  async function handleDelete(id: string) {
    if (!window.confirm(t.p2.confirmDeleteBody)) return;
    await fetch(`/api/admin/timetable/${id}`, { method: "DELETE" });
    notify(t.p2.deletedSuccess, "success");
    void load();
  }

  return (
    <div>
      <PageHeader
        title={t.admin.timetableTitle}
        subtitle={t.admin.timetableSubtitle}
        action={
          <Button variant="gold" onClick={() => setOpen(true)}>
            <Plus className="h-4 w-4" />
            <span>{t.p2.timetable.addEntry}</span>
          </Button>
        }
      />

      <Card className="p-0 overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead className="border-b border-[#E2E8F0] bg-[#F8FAFC] text-[#475569]">
              <tr>
                <th className="px-4 py-3 font-semibold">{t.p2.timetable.weekday}</th>
                <th className="px-4 py-3 font-semibold">{t.common.time}</th>
                <th className="px-4 py-3 font-semibold">{t.p2.timetable.subject}</th>
                <th className="px-4 py-3 font-semibold">{t.common.course}</th>
                <th className="px-4 py-3 font-semibold">{t.p2.timetable.teacher}</th>
                <th className="px-4 py-3 font-semibold">{t.common.status}</th>
                <th className="px-4 py-3 font-semibold text-right">{t.common.actions}</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#E2E8F0]">
              {items.map((r) => (
                <tr key={r.id}>
                  <td className="px-4 py-3 font-semibold">{days[(r.weekday - 1) % 6]}</td>
                  <td className="px-4 py-3 whitespace-nowrap">{r.start_time} – {r.end_time}</td>
                  <td className="px-4 py-3 font-bold text-[#0B1B5B]">{r.subject_en}</td>
                  <td className="px-4 py-3">{r.course_en}{r.batch_name ? ` • ${r.batch_name}` : ""}</td>
                  <td className="px-4 py-3 text-[#64748B]">{r.teacher_name || "—"}{r.room ? ` (${r.room})` : ""}</td>
                  <td className="px-4 py-3">
                    <button
                      type="button"
                      onClick={() => void togglePublish(r)}
                      className="cursor-pointer"
                    >
                      <Badge variant={r.is_published === 1 ? "success" : "neutral"}>
                        {r.is_published === 1 ? t.p2.published : t.p2.draft}
                      </Badge>
                    </button>
                  </td>
                  <td className="px-4 py-3 text-right">
                    <Button variant="ghost" size="sm" onClick={() => void handleDelete(r.id)}>
                      <Trash2 className="h-4 w-4 text-[#DC2626]" />
                    </Button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
        {items.length === 0 && (
          <div className="p-6">
            <EmptyState
              icon={<Clock className="h-5 w-5" />}
              title={t.student.noTimetableTitle}
              description={t.p2.noRecords}
            />
          </div>
        )}
      </Card>

      <Modal open={open} onClose={() => setOpen(false)} title={t.p2.timetable.addEntry} size="sm">
        <form onSubmit={handleCreate} className="space-y-3">
          <Select
            required
            value={form.courseId}
            onChange={(e) => setForm({ ...form, courseId: e.target.value, subjectId: "", batchId: "" })}
            className="min-h-[44px] w-full rounded-xl border border-[#CBD5E1] bg-white px-3 text-xs"
          >
            <option value="">{t.common.course}...</option>
            {allCourses.map((c) => (
              <option key={c.id} value={c.id}>{c.name[locale] || c.name.en}</option>
            ))}
          </Select>
          <Select
            required
            value={form.subjectId}
            onChange={(e) => setForm({ ...form, subjectId: e.target.value })}
            className="min-h-[44px] w-full rounded-xl border border-[#CBD5E1] bg-white px-3 text-xs"
          >
            <option value="">{t.p2.timetable.subject}...</option>
            {subjects
              .filter((s) => !form.courseId || s.course_id === form.courseId)
              .map((s) => (
                <option key={s.id} value={s.id}>{s.name_en}</option>
              ))}
          </Select>
          <Select
            value={form.batchId}
            onChange={(e) => setForm({ ...form, batchId: e.target.value })}
            className="min-h-[44px] w-full rounded-xl border border-[#CBD5E1] bg-white px-3 text-xs"
          >
            <option value="">{t.p2.allStudents} ({t.common.batch})</option>
            {batches
              .filter((b) => !form.courseId || b.course_id === form.courseId)
              .map((b) => (
                <option key={b.id} value={b.id}>{b.name}</option>
              ))}
          </Select>
          <Select
            value={form.weekday}
            onChange={(e) => setForm({ ...form, weekday: Number(e.target.value) })}
            className="min-h-[44px] w-full rounded-xl border border-[#CBD5E1] bg-white px-3 text-xs"
          >
            {days.map((d, i) => (
              <option key={d} value={i + 1}>{d}</option>
            ))}
          </Select>
          <div className="grid grid-cols-2 gap-2">
            <Input type="time" required value={form.startTime} onChange={(e) => setForm({ ...form, startTime: e.target.value })} />
            <Input type="time" required value={form.endTime} onChange={(e) => setForm({ ...form, endTime: e.target.value })} />
          </div>
          <Input placeholder={t.p2.timetable.teacher} value={form.teacherName} onChange={(e) => setForm({ ...form, teacherName: e.target.value })} />
          <Input placeholder={t.p2.timetable.room} value={form.room} onChange={(e) => setForm({ ...form, room: e.target.value })} />
          <div className="flex justify-end gap-2">
            <Button type="button" variant="outline" onClick={() => setOpen(false)}>{t.p2.cancel}</Button>
            <Button type="submit" variant="gold">{t.p2.create}</Button>
          </div>
        </form>
      </Modal>
    </div>
  );
}
