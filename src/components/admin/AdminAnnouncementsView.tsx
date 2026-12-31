"use client";

import React, { useCallback, useEffect, useState } from "react";
import { Plus, Trash2, Megaphone, Calendar } from "lucide-react";
import { useI18n } from "@/components/providers/I18nProvider";
import { useToast } from "@/components/ui/ToastProvider";
import { formatDate } from "@/lib/utils";
import { Badge, Button, Card, EmptyState, Input, PageHeader } from "@/components/ui/primitives";
import { Modal } from "@/components/ui/Modal";

interface AnnouncementRow {
  id: string;
  title_en: string;
  title_gu: string;
  title_hi: string;
  body_en: string;
  body_gu: string;
  body_hi: string;
  is_important: number;
  is_published: number;
  published_at: string;
}

export function AdminAnnouncementsView() {
  const { t, locale } = useI18n();
  const { notify } = useToast();

  const [items, setItems] = useState<AnnouncementRow[]>([]);
  const [open, setOpen] = useState(false);
  const [form, setForm] = useState({
    titleEn: "",
    titleGu: "",
    titleHi: "",
    bodyEn: "",
    bodyGu: "",
    bodyHi: "",
    isImportant: false,
    isPublic: false,
    expiresAt: "",
  });

  const load = useCallback(async () => {
    const res = await fetch("/api/admin/announcements");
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
    const res = await fetch("/api/admin/announcements", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ ...form, targetScope: "ALL", isPublished: true }),
    });
    if (res.ok) {
      setOpen(false);
      setForm({ titleEn: "", titleGu: "", titleHi: "", bodyEn: "", bodyGu: "", bodyHi: "", isImportant: false, isPublic: false, expiresAt: "" });
      notify(t.p2.createdSuccess, "success");
      void load();
    } else {
      notify(t.p2.actionFailed, "error");
    }
  }

  async function handleDelete(id: string) {
    if (!window.confirm(t.p2.confirmDeleteBody)) return;
    await fetch(`/api/admin/announcements/${id}`, { method: "DELETE" });
    notify(t.p2.deletedSuccess, "success");
    void load();
  }

  return (
    <div>
      <PageHeader
        title={t.admin.announcementsTitle}
        subtitle={t.admin.announcementsSubtitle}
        action={
          <Button variant="gold" onClick={() => setOpen(true)}>
            <Plus className="h-4 w-4" />
            <span>{t.p2.announcements.addAnnouncement}</span>
          </Button>
        }
      />

      <div className="space-y-3">
        {items.map((a) => {
          const important = a.is_important === 1;
          return (
            <Card
              key={a.id}
              className={`flex items-start justify-between gap-4 border-l-4 ${
                important
                  ? "border-l-[#F4B400] bg-gradient-to-r from-[#FFFBEB]/55 via-white to-white"
                  : "border-l-[#0B1B5B]/75"
              }`}
            >
              <div className="space-y-1.5 min-w-0">
                <div className="flex flex-wrap items-center gap-2">
                  {important && <Badge variant="gold">{t.p2.important}</Badge>}
                  <span className="inline-flex items-center gap-1 rounded-full border border-[#E2E8F0] bg-[#F8FAFC] px-2.5 py-0.5 text-[11px] font-medium text-[#64748B]">
                    <Calendar className="h-3 w-3" aria-hidden="true" />
                    {formatDate(a.published_at, locale)}
                  </span>
                </div>
                <h3 className="text-sm font-extrabold text-[#0B1B5B]">
                  {locale === "gu" ? a.title_gu || a.title_en : locale === "hi" ? a.title_hi || a.title_en : a.title_en}
                </h3>
                <p className="text-xs leading-relaxed text-[#334155] whitespace-pre-line">
                  {locale === "gu" ? a.body_gu || a.body_en : locale === "hi" ? a.body_hi || a.body_en : a.body_en}
                </p>
              </div>
              <Button
                variant="ghost"
                size="sm"
                aria-label={t.p2.confirmDeleteBody}
                onClick={() => void handleDelete(a.id)}
              >
                <Trash2 className="h-4 w-4 text-[#DC2626]" aria-hidden="true" />
              </Button>
            </Card>
          );
        })}
        {items.length === 0 && (
          <EmptyState
            icon={<Megaphone className="h-6 w-6" />}
            title={t.student.noAnnouncementsTitle}
            description={t.p2.noRecords}
          />
        )}
      </div>

      <Modal open={open} onClose={() => setOpen(false)} title={t.p2.announcements.addAnnouncement} size="md">
        <form onSubmit={handleCreate} className="space-y-3">
          <Input required placeholder={t.p2.announcements.titleEn} value={form.titleEn} onChange={(e) => setForm({ ...form, titleEn: e.target.value })} />
          <textarea
            required
            rows={3}
            placeholder={t.p2.announcements.bodyEn}
            value={form.bodyEn}
            onChange={(e) => setForm({ ...form, bodyEn: e.target.value })}
            className="w-full rounded-xl border border-[#CBD5E1] bg-white p-3 text-sm outline-none focus:border-[#0B1B5B]"
          />
          <Input placeholder={t.p2.announcements.titleGu} value={form.titleGu} onChange={(e) => setForm({ ...form, titleGu: e.target.value })} />
          <Input placeholder={t.p2.announcements.titleHi} value={form.titleHi} onChange={(e) => setForm({ ...form, titleHi: e.target.value })} />
          <label className="flex items-center gap-2 text-xs font-semibold text-[#0F172A]">
            <input
              type="checkbox"
              checked={form.isImportant}
              onChange={(e) => setForm({ ...form, isImportant: e.target.checked })}
              className="h-4 w-4 accent-[#0B1B5B]"
            />
            <span>{t.p2.announcements.markImportant}</span>
          </label>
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
