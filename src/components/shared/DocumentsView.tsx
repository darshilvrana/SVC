"use client";

import React, { useState } from "react";
import { Download, FolderOpen, Upload } from "lucide-react";
import type { UserRole } from "@/lib/types";
import { useI18n } from "@/components/providers/I18nProvider";
import { useToast } from "@/components/ui/ToastProvider";
import { formatDate } from "@/lib/utils";
import { Badge, Button, Card, EmptyState, Input, PageHeader } from "@/components/ui/primitives";
import { Modal } from "@/components/ui/Modal";

interface DocRow {
  id: string;
  category: string;
  title: string;
  file_name: string;
  mime_type: string;
  file_size: number;
  student_name?: string | null;
  uploaded_by_name?: string | null;
  created_at: string;
}

interface ChildOpt {
  studentUserId: string;
  fullName: string;
  studentCode: string;
}

export function DocumentsView({
  role,
  initialItems,
  childrenOptions = [],
}: {
  role: UserRole;
  initialItems: DocRow[];
  childrenOptions?: ChildOpt[];
}) {
  const { t, locale } = useI18n();
  const { notify } = useToast();
  const [items, setItems] = useState<DocRow[]>(initialItems);
  const [open, setOpen] = useState(false);
  const [saving, setSaving] = useState(false);
  const [title, setTitle] = useState("");
  const [category, setCategory] = useState(
    role === "PARENT" ? "PARENT_DOC" : role === "STUDENT" ? "STUDENT_DOC" : "ACADEMIC_DOC"
  );
  const [studentUserId, setStudentUserId] = useState(childrenOptions[0]?.studentUserId ?? "");
  const [file, setFile] = useState<File | null>(null);

  async function refresh() {
    const res = await fetch("/api/documents");
    if (res.ok) {
      const data = await res.json();
      setItems(data.items ?? []);
    }
  }

  async function handleUpload(e: React.FormEvent) {
    e.preventDefault();
    if (!file) return;
    setSaving(true);
    try {
      const fd = new FormData();
      fd.append("file", file);
      fd.append("title", title);
      fd.append("category", category);
      if (role === "PARENT" && studentUserId) fd.append("studentUserId", studentUserId);
      const res = await fetch("/api/documents", { method: "POST", body: fd });
      const data = await res.json();
      if (!res.ok) {
        notify(data.error || t.p2.actionFailed, "error");
        return;
      }
      notify(t.stage3.documents.uploaded, "success");
      setOpen(false);
      setTitle("");
      setFile(null);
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
        title={t.stage3.documents.title}
        subtitle={t.stage3.documents.subtitle}
        action={
          (role !== "PARENT" || childrenOptions.length > 0) ? (
            <Button variant="gold" onClick={() => setOpen(true)}>
              <Upload className="h-4 w-4" aria-hidden="true" />
              <span>{t.stage3.documents.upload}</span>
            </Button>
          ) : undefined
        }
      />

      {items.length === 0 ? (
        <Card className="p-6">
          <EmptyState
            icon={<FolderOpen className="h-6 w-6" />}
            title={t.stage3.documents.title}
            description={t.stage3.documents.noDocs}
          />
        </Card>
      ) : (
        <div className="grid grid-cols-1 gap-4 md:grid-cols-2 lg:grid-cols-3">
          {items.map((d) => (
            <Card key={d.id} className="p-5 flex flex-col justify-between gap-3">
              <div className="space-y-1.5">
                <Badge variant="indigo">{d.category}</Badge>
                <h2 className="text-sm font-bold text-[#0B1B5B]">{d.title}</h2>
                <p className="truncate text-xs text-[#64748B]">{d.file_name}</p>
                <p className="text-[11px] text-[#64748B]">
                  {Math.max(1, Math.round(d.file_size / 1024))} KB • {formatDate(d.created_at, locale)}
                </p>
              </div>
              <a
                href={`/api/documents/${d.id}`}
                className="inline-flex min-h-[40px] items-center justify-center gap-1.5 rounded-xl border border-[#CBD5E1] bg-white px-3 text-xs font-semibold text-[#0B1B5B] hover:bg-[#E0E7FF]/40"
              >
                <Download className="h-3.5 w-3.5" aria-hidden="true" />
                <span>{t.stage3.documents.download}</span>
              </a>
            </Card>
          ))}
        </div>
      )}

      <Modal open={open} onClose={() => setOpen(false)} title={t.stage3.documents.upload}>
        <form onSubmit={handleUpload} className="space-y-3">
          <div>
            <label className="mb-1 block text-xs font-semibold text-[#334155]">Title *</label>
            <Input required value={title} onChange={(e) => setTitle(e.target.value)} />
          </div>
          <div>
            <label className="mb-1 block text-xs font-semibold text-[#334155]">{t.stage3.documents.category}</label>
            <select
              value={category}
              onChange={(e) => setCategory(e.target.value)}
              className="min-h-[44px] w-full rounded-xl border border-[#CBD5E1] bg-white px-3 text-sm font-medium text-[#0F172A] svc-focus"
            >
              {role === "STUDENT" ? (
                <>
                  <option value="STUDENT_DOC">STUDENT_DOC</option>
                  <option value="SUBMISSION_ATTACHMENT">SUBMISSION_ATTACHMENT</option>
                  <option value="LEAVE_DOC">LEAVE_DOC</option>
                </>
              ) : role === "PARENT" ? (
                <>
                  <option value="PARENT_DOC">PARENT_DOC</option>
                  <option value="LEAVE_DOC">LEAVE_DOC</option>
                </>
              ) : (
                <>
                  <option value="ACADEMIC_DOC">ACADEMIC_DOC</option>
                  <option value="ASSIGNMENT_ATTACHMENT">ASSIGNMENT_ATTACHMENT</option>
                  <option value="STUDENT_DOC">STUDENT_DOC</option>
                </>
              )}
            </select>
          </div>
          {role === "PARENT" && (
            <div>
              <label className="mb-1 block text-xs font-semibold text-[#334155]">{t.stage3.childrenNav}</label>
              <select
                value={studentUserId}
                onChange={(e) => setStudentUserId(e.target.value)}
                className="min-h-[44px] w-full rounded-xl border border-[#CBD5E1] bg-white px-3 text-sm font-medium text-[#0F172A] svc-focus"
              >
                {childrenOptions.map((c) => (
                  <option key={c.studentUserId} value={c.studentUserId}>
                    {c.fullName} ({c.studentCode})
                  </option>
                ))}
              </select>
            </div>
          )}
          <div>
            <label className="mb-1 block text-xs font-semibold text-[#334155]">{t.stage3.documents.file}</label>
            <input
              type="file"
              required
              onChange={(e) => setFile(e.target.files?.[0] ?? null)}
              className="w-full rounded-xl border border-[#CBD5E1] bg-white p-2 text-xs text-[#0F172A]"
            />
          </div>
          <div className="flex justify-end gap-2">
            <Button variant="outline" type="button" onClick={() => setOpen(false)}>{t.common.cancel}</Button>
            <Button variant="gold" type="submit" disabled={saving}>{saving ? t.common.saving : t.stage3.documents.upload}</Button>
          </div>
        </form>
      </Modal>
    </div>
  );
}
