"use client";

import React, { useState } from "react";
import Link from "next/link";
import { Plus, Users, Eye, Copy, Check } from "lucide-react";
import { useI18n } from "@/components/providers/I18nProvider";
import { useToast } from "@/components/ui/ToastProvider";
import { Badge, Button, Card, EmptyState, Input, PageHeader } from "@/components/ui/primitives";
import { Modal } from "@/components/ui/Modal";

interface ParentRow {
  id: string;
  username: string;
  fullName: string;
  status: string;
  phone: string | null;
  email: string | null;
  relationLabel: string | null;
  linkedCount: number;
}

export function AdminParentsView({ initialItems }: { initialItems: ParentRow[] }) {
  const { t } = useI18n();
  const { notify } = useToast();
  const [items, setItems] = useState<ParentRow[]>(initialItems);
  const [open, setOpen] = useState(false);
  const [saving, setSaving] = useState(false);
  const [creds, setCreds] = useState<{ username: string; temporaryPassword: string } | null>(null);
  const [copied, setCopied] = useState(false);
  const [form, setForm] = useState({
    fullName: "",
    username: "",
    phone: "",
    email: "",
    relationLabel: "",
    occupation: "",
  });

  async function refresh() {
    const res = await fetch("/api/admin/parents");
    if (res.ok) {
      const data = await res.json();
      setItems(data.items ?? []);
    }
  }

  async function handleCreate(e: React.FormEvent) {
    e.preventDefault();
    setSaving(true);
    try {
      const res = await fetch("/api/admin/parents", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(form),
      });
      const data = await res.json();
      if (!res.ok) {
        notify(data.error || t.p2.actionFailed, "error");
        return;
      }
      setCreds(data.credentials);
      setForm({ fullName: "", username: "", phone: "", email: "", relationLabel: "", occupation: "" });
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
        title={t.stage3.parents.title}
        subtitle={t.stage3.parents.subtitle}
        action={
          <Button
            variant="gold"
            onClick={() => {
              setCreds(null);
              setOpen(true);
            }}
          >
            <Plus className="h-4 w-4" aria-hidden="true" />
            <span>{t.stage3.parents.addParent}</span>
          </Button>
        }
      />

      <Card className="p-0 overflow-hidden">
        {items.length === 0 ? (
          <div className="p-6">
            <EmptyState
              icon={<Users className="h-6 w-6" />}
              title={t.stage3.parents.title}
              description={t.stage3.parents.noParents}
            />
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left text-sm">
              <thead className="border-b border-[#E2E8F0] bg-[#F8FAFC] text-[11px] font-bold uppercase tracking-wider text-[#475569]">
                <tr>
                  <th className="px-4 py-3">{t.common.name}</th>
                  <th className="px-4 py-3 hidden sm:table-cell">{t.stage3.parents.relationLabel}</th>
                  <th className="px-4 py-3">{t.stage3.parents.linkedChildren}</th>
                  <th className="px-4 py-3">{t.common.status}</th>
                  <th className="px-4 py-3 text-right">{t.common.actions}</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#E2E8F0]">
                {items.map((p) => (
                  <tr key={p.id} className="hover:bg-[#F8FAFC]">
                    <td className="px-4 py-3">
                      <p className="font-semibold text-[#0F172A]">{p.fullName}</p>
                      <p className="text-xs text-[#64748B]">{p.username}</p>
                    </td>
                    <td className="px-4 py-3 hidden sm:table-cell text-xs text-[#334155]">
                      {p.relationLabel || "—"}
                    </td>
                    <td className="px-4 py-3">
                      <Badge variant="indigo">{p.linkedCount}</Badge>
                    </td>
                    <td className="px-4 py-3">
                      <Badge variant={p.status === "ACTIVE" ? "success" : "neutral"}>{p.status}</Badge>
                    </td>
                    <td className="px-4 py-3 text-right">
                      <Link
                        href={`/admin/parents/${p.id}`}
                        className="inline-flex min-h-[36px] items-center gap-1.5 rounded-lg border border-[#E2E8F0] bg-white px-3 text-xs font-semibold text-[#0B1B5B] hover:bg-[#E0E7FF]/50"
                      >
                        <Eye className="h-3.5 w-3.5" aria-hidden="true" />
                        <span>{t.common.view}</span>
                      </Link>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </Card>

      <Modal open={open} onClose={() => setOpen(false)} title={creds ? t.stage3.parents.createdTitle : t.stage3.parents.addParent}>
        {creds ? (
          <div className="space-y-4">
            <p className="text-xs text-[#475569]">{t.stage3.parents.createdSubtitle}</p>
            <div className="rounded-xl border border-[#F4B400]/45 bg-[#FFFBEB] p-4 font-mono text-xs space-y-1 text-[#0F172A]">
              <p><strong>Username:</strong> {creds.username}</p>
              <p><strong>Password:</strong> {creds.temporaryPassword}</p>
            </div>
            <div className="flex justify-end gap-2">
              <Button
                variant="outline"
                onClick={async () => {
                  await navigator.clipboard.writeText(`Username: ${creds.username}\nPassword: ${creds.temporaryPassword}`);
                  setCopied(true);
                  window.setTimeout(() => setCopied(false), 1800);
                }}
              >
                {copied ? <Check className="h-4 w-4" /> : <Copy className="h-4 w-4" />}
                <span>{copied ? t.common.copied : t.common.copy}</span>
              </Button>
              <Button variant="gold" onClick={() => setOpen(false)}>{t.common.done}</Button>
            </div>
          </div>
        ) : (
          <form onSubmit={handleCreate} className="space-y-3">
            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
              <div>
                <label className="mb-1 block text-xs font-semibold text-[#334155]">{t.common.name} *</label>
                <Input required value={form.fullName} onChange={(e) => setForm({ ...form, fullName: e.target.value })} />
              </div>
              <div>
                <label className="mb-1 block text-xs font-semibold text-[#334155]">Username</label>
                <Input value={form.username} onChange={(e) => setForm({ ...form, username: e.target.value })} />
              </div>
              <div>
                <label className="mb-1 block text-xs font-semibold text-[#334155]">{t.stage3.parents.relationLabel}</label>
                <Input value={form.relationLabel} placeholder="Father / Mother / Guardian" onChange={(e) => setForm({ ...form, relationLabel: e.target.value })} />
              </div>
              <div>
                <label className="mb-1 block text-xs font-semibold text-[#334155]">Phone</label>
                <Input value={form.phone} onChange={(e) => setForm({ ...form, phone: e.target.value })} />
              </div>
              <div>
                <label className="mb-1 block text-xs font-semibold text-[#334155]">Email</label>
                <Input type="email" value={form.email} onChange={(e) => setForm({ ...form, email: e.target.value })} />
              </div>
              <div>
                <label className="mb-1 block text-xs font-semibold text-[#334155]">{t.stage3.parents.occupation}</label>
                <Input value={form.occupation} onChange={(e) => setForm({ ...form, occupation: e.target.value })} />
              </div>
            </div>
            <div className="flex justify-end gap-2 pt-2">
              <Button variant="outline" type="button" onClick={() => setOpen(false)}>{t.common.cancel}</Button>
              <Button variant="gold" type="submit" disabled={saving}>{saving ? t.common.saving : t.stage3.parents.addParent}</Button>
            </div>
          </form>
        )}
      </Modal>
    </div>
  );
}
