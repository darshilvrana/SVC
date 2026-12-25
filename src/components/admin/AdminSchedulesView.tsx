"use client";

import React, { useCallback, useEffect, useState } from "react";
import { Plus, Trash2, CalendarDays } from "lucide-react";
import { useI18n } from "@/components/providers/I18nProvider";
import { useToast } from "@/components/ui/ToastProvider";
import { formatDate } from "@/lib/utils";
import { Badge, Button, Card, EmptyState, Input, PageHeader } from "@/components/ui/primitives";
import { Modal } from "@/components/ui/Modal";
import { Select } from "@/components/ui/Select";

interface ScheduleRow {
  id: string;
  title_en: string;
  title_gu: string;
  title_hi: string;
  event_type: "EXAM" | "TEST" | "HOLIDAY" | "SPECIAL_CLASS" | "REVISION" | "EVENT";
  event_date: string;
  start_time: string | null;
  target_scope: string;
  is_published: number;
}

export function AdminSchedulesView() {
  const { t, locale } = useI18n();
  const { notify } = useToast();

  const [items, setItems] = useState<ScheduleRow[]>([]);
  const [open, setOpen] = useState(false);
  const [form, setForm] = useState({
    titleEn: "",
    titleGu: "",
    titleHi: "",
    eventType: "EXAM" as ScheduleRow["event_type"],
    eventDate: new Date().toISOString().slice(0, 10),
    startTime: "",
    descriptionEn: "",
    targetScope: "ALL" as const,
    isPublished: true,
    isPublic: false,
  });

  const load = useCallback(async () => {
    const res = await fetch("/api/admin/schedules");
    if (res.ok) {
      const d = await res.json();
      setItems(d.items ?? []);
    }
  }, []);

  useEffect(() => {
    void load();
  }, [load]);

  async function handleCreate(e: React.FormEvent) {
    e.preventDefault();
    const res = await fetch("/api/admin/schedules", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(form),
    });
    if (res.ok) {
      setOpen(false);
      setForm({ ...form, titleEn: "", titleGu: "", titleHi: "", descriptionEn: "" });
      notify(t.p2.createdSuccess, "success");
      void load();
    } else {
      notify(t.p2.actionFailed, "error");
    }
  }

  async function handleDelete(id: string) {
    if (!window.confirm(t.p2.confirmDeleteBody)) return;
    await fetch(`/api/admin/schedules/${id}`, { method: "DELETE" });
    notify(t.p2.deletedSuccess, "success");
    void load();
  }

  return (
    <div>
      <PageHeader
        title={t.admin.schedulesTitle}
        subtitle={t.admin.schedulesSubtitle}
        action={
          <Button variant="gold" onClick={() => setOpen(true)}>
            <Plus className="h-4 w-4" />
            <span>{t.p2.schedules.addEvent}</span>
          </Button>
        }
      />

      <Card className="p-0 overflow-hidden">
        <div className="divide-y divide-[#E2E8F0]">
          {items.map((ev) => (
            <div key={ev.id} className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2 p-4">
              <div className="space-y-1">
                <div className="flex flex-wrap items-center gap-2">
                  <Badge variant="purple">{t.p2.schedules.types[ev.event_type]}</Badge>
                  <Badge variant={ev.is_published === 1 ? "success" : "neutral"}>
                    {ev.is_published === 1 ? t.p2.published : t.p2.draft}
                  </Badge>
                </div>
                <p className="text-sm font-bold text-[#0B1B5B]">
                  {locale === "gu" ? ev.title_gu || ev.title_en : locale === "hi" ? ev.title_hi || ev.title_en : ev.title_en}
                </p>
                <p className="text-xs text-[#64748B]">
                  {formatDate(ev.event_date, locale)} {ev.start_time ? `• ${ev.start_time}` : ""} • {ev.target_scope}
                </p>
              </div>
              <Button variant="ghost" size="sm" onClick={() => void handleDelete(ev.id)}>
                <Trash2 className="h-4 w-4 text-[#DC2626]" />
              </Button>
            </div>
          ))}
        </div>
        {items.length === 0 && (
          <div className="p-6">
            <EmptyState
              icon={<CalendarDays className="h-5 w-5" />}
              title={t.student.noSchedulesTitle}
              description={t.p2.noRecords}
            />
          </div>
        )}
      </Card>

      <Modal open={open} onClose={() => setOpen(false)} title={t.p2.schedules.addEvent} size="sm">
        <form onSubmit={handleCreate} className="space-y-3">
          <Input required placeholder={t.p2.announcements.titleEn} value={form.titleEn} onChange={(e) => setForm({ ...form, titleEn: e.target.value })} />
          <Input placeholder={t.p2.announcements.titleGu} value={form.titleGu} onChange={(e) => setForm({ ...form, titleGu: e.target.value })} />
          <Input placeholder={t.p2.announcements.titleHi} value={form.titleHi} onChange={(e) => setForm({ ...form, titleHi: e.target.value })} />
          <div className="grid grid-cols-2 gap-2">
            <Select
              value={form.eventType}
              onChange={(e) => setForm({ ...form, eventType: e.target.value as ScheduleRow["event_type"] })}
              className="min-h-[44px] rounded-xl border border-[#CBD5E1] bg-white px-3 text-xs"
            >
              {(["EXAM", "TEST", "HOLIDAY", "SPECIAL_CLASS", "REVISION", "EVENT"] as const).map((ty) => (
                <option key={ty} value={ty}>{t.p2.schedules.types[ty]}</option>
              ))}
            </Select>
            <Input type="date" required value={form.eventDate} onChange={(e) => setForm({ ...form, eventDate: e.target.value })} />
          </div>
          <Input type="time" value={form.startTime} onChange={(e) => setForm({ ...form, startTime: e.target.value })} />
          <Input placeholder={t.common.description} value={form.descriptionEn} onChange={(e) => setForm({ ...form, descriptionEn: e.target.value })} />
          <label className="flex items-center gap-2 text-xs font-semibold text-[#0B1B5B]">
            <input
              type="checkbox"
              checked={form.isPublic}
              onChange={(e) => setForm({ ...form, isPublic: e.target.checked })}
              className="h-4 w-4 accent-[#F4B400]"
            />
            <span>{t.pub.adminCms.publicToggle}</span>
          </label>
          <div className="flex justify-end gap-2">
            <Button type="button" variant="outline" onClick={() => setOpen(false)}>{t.p2.cancel}</Button>
            <Button type="submit" variant="gold">{t.p2.create}</Button>
          </div>
        </form>
      </Modal>
    </div>
  );
}
