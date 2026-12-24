"use client";

import React, { useCallback, useEffect, useState } from "react";
import { Upload, Trash2, Download, FolderOpen } from "lucide-react";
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
    <div>
      <PageHeader
        title={t.admin.materialsTitle}
        subtitle={t.admin.materialsSubtitle}
        action={
          <Button variant="gold" onClick={() => setOpen(true)}>
            <Upload className="h-4 w-4" />
            <span>{t.p2.materials.uploadMaterial}</span>
          </Button>
        }
      />

      <Card className="p-0 overflow-hidden">
        <div className="divide-y divide-[#E2E8F0]">
          {items.map((m) => (
            <div key={m.id} className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2 p-4">
              <div>
                <p className="text-sm font-bold text-[#0B1B5B]">{m.title_en}</p>
                <p className="text-xs text-[#64748B]">
                  {m.file_name} • {(m.file_size / 1024).toFixed(1)} KB
                </p>
              </div>
              <div className="flex items-center gap-2">
                <Badge variant={m.is_published === 1 ? "success" : "neutral"}>
                  {m.is_published === 1 ? t.p2.published : t.p2.draft}
                </Badge>
                <a
                  href={`/api/materials/${m.id}`}
                  className="inline-flex h-9 items-center gap-1 rounded-lg border border-[#CBD5E1] px-3 text-xs font-semibold text-[#0B1B5B] hover:bg-[#E0E7FF]/50"
                >
                  <Download className="h-3.5 w-3.5" />
                  <span>{t.p2.download}</span>
                </a>
                <Button variant="ghost" size="sm" onClick={() => void handleDelete(m.id)}>
                  <Trash2 className="h-4 w-4 text-[#DC2626]" />
                </Button>
              </div>
            </div>
          ))}
        </div>
        {items.length === 0 && (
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
