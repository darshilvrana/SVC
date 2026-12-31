"use client";

import React, { useCallback, useEffect, useMemo, useState } from "react";
import { Upload, Trash2, Download, FolderOpen, FileText, Search, X } from "lucide-react";
import { useI18n } from "@/components/providers/I18nProvider";
import { useToast } from "@/components/ui/ToastProvider";
import { Badge, Button, Card, EmptyState, Input, PageHeader } from "@/components/ui/primitives";
import { Modal } from "@/components/ui/Modal";

interface MaterialRow {
  id: string;
  title_en: string;
  file_name: string;
  file_size: number;
  is_published: number;
  course_name: string | null;
  subject_name: string | null;
}

export function AdminMaterialsView() {
  const { t } = useI18n();
  const { notify } = useToast();

  const [items, setItems] = useState<MaterialRow[]>([]);
  const [open, setOpen] = useState(false);
  const [titleEn, setTitleEn] = useState("");
  const [descriptionEn, setDescriptionEn] = useState("");
  const [file, setFile] = useState<File | null>(null);
  const [uploading, setUploading] = useState(false);
  const [query, setQuery] = useState("");

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!q) return items;
    return items.filter(
      (m) =>
        m.title_en.toLowerCase().includes(q) ||
        m.file_name.toLowerCase().includes(q) ||
        (m.course_name || "").toLowerCase().includes(q) ||
        (m.subject_name || "").toLowerCase().includes(q)
    );
  }, [items, query]);

  const fileExt = (name: string) => {
    const parts = name.split(".");
    return parts.length > 1 ? parts[parts.length - 1].toUpperCase().slice(0, 5) : "FILE";
  };

  const fmtSize = (bytes: number) =>
    bytes >= 1024 * 1024
      ? `${(bytes / (1024 * 1024)).toFixed(1)} MB`
      : `${Math.max(0.1, bytes / 1024).toFixed(1)} KB`;

  const load = useCallback(async () => {
    const res = await fetch("/api/materials");
    if (res.ok) {
      const d = await res.json();
      setItems(d.items ?? []);
    }
  }, []);

  useEffect(() => {
    void load();
  }, [load]);

  async function handleUpload(e: React.FormEvent) {
    e.preventDefault();
    if (!file) {
      notify(t.p2.materials.fileRequired, "error");
      return;
    }
    setUploading(true);
    try {
      const fd = new FormData();
      fd.set("titleEn", titleEn);
      fd.set("descriptionEn", descriptionEn);
      fd.set("file", file);
      const res = await fetch("/api/materials", { method: "POST", body: fd });
      if (!res.ok) throw new Error();
      setOpen(false);
      setTitleEn("");
      setDescriptionEn("");
      setFile(null);
      notify(t.p2.createdSuccess, "success");
      void load();
    } catch {
      notify(t.p2.actionFailed, "error");
    } finally {
      setUploading(false);
    }
  }

  async function handleDelete(id: string) {
    if (!window.confirm(t.p2.confirmDeleteBody)) return;
    await fetch(`/api/materials/${id}`, { method: "DELETE" });
    notify(t.p2.deletedSuccess, "success");
    void load();
  }

  return (
    <div className="space-y-5 animate-svc-enter">
      <PageHeader
        title={t.admin.materialsTitle}
        subtitle={t.admin.materialsSubtitle}
        badge={
          items.length > 0 ? (
            <Badge variant="gold">
              <span className="svc-num">{filtered.length}</span>
            </Badge>
          ) : undefined
        }
        action={
          <Button variant="gold" onClick={() => setOpen(true)}>
            <Upload className="h-4 w-4" aria-hidden="true" />
            <span>{t.p2.materials.uploadMaterial}</span>
          </Button>
        }
      />

      {items.length > 0 && (
        <Card className="p-4">
          <div className="relative">
            <Search className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-[#64748B]" aria-hidden="true" />
            <Input
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder={t.common.search}
              className="pl-10 pr-10"
              aria-label={t.common.search}
            />
            {query && (
              <button
                type="button"
                onClick={() => setQuery("")}
                aria-label={t.common.close}
                className="absolute right-2 top-1/2 -translate-y-1/2 flex h-8 w-8 items-center justify-center rounded-lg text-[#64748B] hover:bg-[#F1F5F9] hover:text-[#0B1B5B] svc-focus"
              >
                <X className="h-4 w-4" aria-hidden="true" />
              </button>
            )}
          </div>
        </Card>
      )}

      <Card className="p-0 overflow-hidden">
        <div className="divide-y divide-[#E2E8F0]">
          {filtered.map((m) => (
            <div key={m.id} className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3 p-4 hover:bg-[#F8FAFC]/80 transition-colors">
              <div className="flex items-start gap-3 min-w-0">
                <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-[#E0E7FF] text-[#0B1B5B]">
                  <FileText className="h-5 w-5" aria-hidden="true" />
                </span>
                <div className="min-w-0 space-y-1">
                  <div className="flex flex-wrap items-center gap-2">
                    <p className="text-sm font-extrabold text-[#0B1B5B] truncate">{m.title_en}</p>
                    <span className="rounded-md border border-[#E2E8F0] bg-[#F8FAFC] px-1.5 py-0.5 font-mono text-[10px] font-bold text-[#475569]">
                      {fileExt(m.file_name)}
                    </span>
                  </div>
                  <p className="text-xs text-[#64748B] truncate svc-num">
                    {m.file_name} • {fmtSize(m.file_size)}
                  </p>
                </div>
              </div>
              <div className="flex flex-wrap items-center gap-2 shrink-0">
                <Badge variant={m.is_published === 1 ? "success" : "neutral"}>
                  {m.is_published === 1 ? t.p2.published : t.p2.draft}
                </Badge>
                <a
                  href={`/api/materials/${m.id}`}
                  className="inline-flex min-h-[40px] items-center gap-1.5 rounded-xl border border-[#CBD5E1] bg-white px-3.5 text-xs font-bold text-[#0B1B5B] hover:bg-[#E0E7FF]/50 svc-focus"
                >
                  <Download className="h-3.5 w-3.5" aria-hidden="true" />
                  <span>{t.p2.download}</span>
                </a>
                <Button variant="ghost" size="sm" aria-label={t.p2.confirmDeleteBody} onClick={() => void handleDelete(m.id)}>
                  <Trash2 className="h-4 w-4 text-[#DC2626]" aria-hidden="true" />
                </Button>
              </div>
            </div>
          ))}
        </div>
        {filtered.length === 0 && (
          <div className="p-6">
            <EmptyState
              icon={<FolderOpen className="h-5 w-5" />}
              title={t.student.noMaterialsTitle}
              description={t.p2.noRecords}
            />
          </div>
        )}
      </Card>

      <Modal open={open} onClose={() => setOpen(false)} title={t.p2.materials.uploadMaterial} size="sm">
        <form onSubmit={handleUpload} className="space-y-3">
          <Input required placeholder={t.p2.announcements.titleEn} value={titleEn} onChange={(e) => setTitleEn(e.target.value)} />
          <Input placeholder={t.common.description} value={descriptionEn} onChange={(e) => setDescriptionEn(e.target.value)} />
          <div>
            <label className="mb-1 block text-xs font-semibold">{t.p2.materials.file}</label>
            <input
              type="file"
              required
              onChange={(e) => setFile(e.target.files?.[0] ?? null)}
              className="block w-full text-xs text-[#334155] file:mr-3 file:rounded-lg file:border-0 file:bg-[#E0E7FF] file:px-3 file:py-2 file:text-xs file:font-semibold file:text-[#0B1B5B]"
            />
          </div>
          <div className="flex justify-end gap-2 pt-2">
            <Button type="button" variant="outline" onClick={() => setOpen(false)}>{t.p2.cancel}</Button>
            <Button type="submit" variant="gold" loading={uploading}>{t.p2.materials.uploadMaterial}</Button>
          </div>
        </form>
      </Modal>
    </div>
  );
}
