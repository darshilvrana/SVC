"use client";

import React, { useState } from "react";
import { Award, Copy, Check, GraduationCap, Plus } from "lucide-react";
import { useI18n } from "@/components/providers/I18nProvider";
import { useToast } from "@/components/ui/ToastProvider";
import { Badge, Button, Card, EmptyState, Input, PageHeader } from "@/components/ui/primitives";
import { Modal } from "@/components/ui/Modal";
import { Select } from "@/components/ui/Select";

interface CertRow {
  id: string;
  certificate_number: string;
  verification_code: string;
  title: string;
  status: string;
  student_name: string;
  issued_at: string;
}

export function AdminCertificatesView({
  initialItems,
  students,
}: {
  initialItems: CertRow[];
  students: { id: string; full_name: string; student_code: string }[];
}) {
  const { t } = useI18n();
  const { notify } = useToast();
  const [items, setItems] = useState<CertRow[]>(initialItems);
  const [open, setOpen] = useState(false);
  const [saving, setSaving] = useState(false);
  const [copiedId, setCopiedId] = useState<string | null>(null);
  const [form, setForm] = useState({
    studentUserId: students[0]?.id ?? "",
    certificateType: "COMPLETION",
    title: "",
    notes: "",
  });

  async function refresh() {
    const res = await fetch("/api/admin/certificates");
    if (res.ok) {
      const data = await res.json();
      setItems(
        (data.items ?? []).map((r: CertRow) => ({
          ...r,
          issued_at: String(r.issued_at).slice(0, 10),
        }))
      );
    }
  }

  async function handleIssue(e: React.FormEvent) {
    e.preventDefault();
    setSaving(true);
    try {
      const res = await fetch("/api/admin/certificates", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(form),
      });
      const data = await res.json();
      if (!res.ok) {
        notify(data.error || t.p2.actionFailed, "error");
        return;
      }
      notify(t.phase5c.certificates.issued, "success");
      setOpen(false);
      setForm({ ...form, title: "", notes: "" });
      await refresh();
    } catch {
      notify(t.p2.actionFailed, "error");
    } finally {
      setSaving(false);
    }
  }

  async function copyVerifyLink(cert: CertRow) {
    const url = `${window.location.origin}/api/certificates/verify?code=${encodeURIComponent(cert.verification_code)}`;
    await navigator.clipboard.writeText(url);
    setCopiedId(cert.id);
    window.setTimeout(() => setCopiedId(null), 1800);
  }

  return (
    <div className="space-y-6">
      <PageHeader
        title={t.phase5c.certificates.title}
        subtitle={t.phase5c.certificates.subtitle}
        badge={items.length > 0 ? <Badge variant="gold">{items.length} Issued</Badge> : undefined}
        action={
          students.length > 0 ? (
            <Button variant="gold" onClick={() => setOpen(true)}>
              <Plus className="h-4 w-4" aria-hidden="true" />
              <span>{t.phase5c.certificates.issue}</span>
            </Button>
          ) : undefined
        }
      />

      {items.length === 0 ? (
        <EmptyState
          icon={<GraduationCap className="h-6 w-6" />}
          title={t.phase5c.certificates.title}
          description={t.phase5c.certificates.empty}
        />
      ) : (
        <div className="grid grid-cols-1 gap-3.5 md:grid-cols-2">
          {items.map((r) => (
            <Card
              key={r.id}
              hoverable
              accent="gold"
              className="p-5 flex flex-col justify-between gap-4"
            >
              <div className="flex items-start gap-3">
                <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-[#FEF3C7] text-[#B45309]">
                  <Award className="h-5 w-5" aria-hidden="true" />
                </span>
                <div className="min-w-0">
                  <p className="text-sm sm:text-base font-extrabold text-[#0B1B5B] truncate">
                    {r.title}
                  </p>
                  <p className="mt-0.5 text-xs font-semibold text-[#334155]">
                    {r.student_name}
                  </p>
                  <p className="mt-1 font-mono text-[11px] text-[#64748B]">
                    {r.certificate_number} • {r.issued_at}
                  </p>
                </div>
              </div>
              <div className="flex flex-wrap items-center justify-between gap-2 border-t border-[#E2E8F0] pt-3">
                <Badge variant={r.status === "ISSUED" ? "success" : "danger"}>{r.status}</Badge>
                <Button variant="outline" size="md" onClick={() => copyVerifyLink(r)}>
                  {copiedId === r.id ? <Check className="h-4 w-4 text-[#059669]" /> : <Copy className="h-4 w-4" />}
                  <span>{copiedId === r.id ? t.common.copied : "Verify URL"}</span>
                </Button>
              </div>
            </Card>
          ))}
        </div>
      )}

      <Modal open={open} onClose={() => setOpen(false)} title={t.phase5c.certificates.issue}>
        <form onSubmit={handleIssue} className="space-y-3">
          <div>
            <label className="mb-1 block text-xs font-semibold text-[#334155]">Student *</label>
            <Select
              value={form.studentUserId}
              onChange={(e) => setForm({ ...form, studentUserId: e.target.value })}
              className="min-h-[44px] w-full rounded-xl border border-[#CBD5E1] bg-white px-3 text-sm font-medium text-[#0F172A] svc-focus"
            >
              {students.map((s) => (
                <option key={s.id} value={s.id}>
                  {s.full_name} ({s.student_code})
                </option>
              ))}
            </Select>
          </div>
          <div>
            <label className="mb-1 block text-xs font-semibold text-[#334155]">Type</label>
            <Input
              required
              value={form.certificateType}
              onChange={(e) => setForm({ ...form, certificateType: e.target.value })}
            />
          </div>
          <div>
            <label className="mb-1 block text-xs font-semibold text-[#334155]">Title *</label>
            <Input
              required
              value={form.title}
              placeholder="Certificate of Completion"
              onChange={(e) => setForm({ ...form, title: e.target.value })}
            />
          </div>
          <div>
            <label className="mb-1 block text-xs font-semibold text-[#334155]">Notes</label>
            <Input value={form.notes} onChange={(e) => setForm({ ...form, notes: e.target.value })} />
          </div>
          <div className="flex justify-end gap-2 pt-2">
            <Button variant="outline" type="button" onClick={() => setOpen(false)}>{t.common.cancel}</Button>
            <Button variant="gold" type="submit" disabled={saving}>{saving ? t.common.saving : t.phase5c.certificates.issue}</Button>
          </div>
        </form>
      </Modal>
    </div>
  );
}
