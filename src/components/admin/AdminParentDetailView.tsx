"use client";

import React, { useState } from "react";
import { Plus, Trash2 } from "lucide-react";
import type { LinkedChildSummary } from "@/lib/db/stage3";
import { useI18n } from "@/components/providers/I18nProvider";
import { useToast } from "@/components/ui/ToastProvider";
import { BackPill, Badge, Button, Card, PageHeader } from "@/components/ui/primitives";

interface StudentOpt {
  id: string;
  full_name: string;
  student_code: string;
}

export function AdminParentDetailView({
  parent,
  students,
}: {
  parent: {
    id: string;
    username: string;
    fullName: string;
    status: string;
    phone: string | null;
    email: string | null;
    relationLabel: string | null;
    occupation: string | null;
    links: LinkedChildSummary[];
  };
  students: StudentOpt[];
}) {
  const { t } = useI18n();
  const { notify } = useToast();
  const [links, setLinks] = useState<LinkedChildSummary[]>(parent.links);
  const [studentUserId, setStudentUserId] = useState(students[0]?.id ?? "");
  const [relationship, setRelationship] = useState<"FATHER" | "MOTHER" | "GUARDIAN" | "OTHER">("GUARDIAN");
  const [saving, setSaving] = useState(false);

  async function handleLink(e: React.FormEvent) {
    e.preventDefault();
    if (!studentUserId) return;
    setSaving(true);
    try {
      const res = await fetch(`/api/admin/parents/${parent.id}/links`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ studentUserId, relationship, isVerified: true }),
      });
      const data = await res.json();
      if (!res.ok) {
        notify(data.error || t.p2.actionFailed, "error");
        return;
      }
      setLinks(data.links);
      notify(t.common.success, "success");
    } catch {
      notify(t.p2.actionFailed, "error");
    } finally {
      setSaving(false);
    }
  }

  async function handleUnlink(linkId: string) {
    const res = await fetch(`/api/admin/parents/${parent.id}/links/${linkId}`, { method: "DELETE" });
    if (res.ok) {
      setLinks((prev) => prev.filter((l) => l.linkId !== linkId));
      notify(t.common.success, "success");
    }
  }

  return (
    <div className="space-y-6">
      <BackPill href="/admin/parents" label={t.stage3.parents.backToParents} />
      <PageHeader title={parent.fullName} subtitle={`${parent.username} • ${parent.status}`} />

      <Card className="p-6 space-y-5">
        <h2 className="text-base font-bold text-[#0B1B5B]">{t.stage3.parents.linkedChildren}</h2>

        {students.length > 0 && (
          <form onSubmit={handleLink} className="grid grid-cols-1 gap-3 rounded-xl border border-[#E2E8F0] bg-[#F8FAFC] p-4 sm:grid-cols-3 sm:items-end">
            <div>
              <label className="mb-1 block text-xs font-semibold text-[#334155]">Student</label>
              <select
                value={studentUserId}
                onChange={(e) => setStudentUserId(e.target.value)}
                className="min-h-[44px] w-full rounded-xl border border-[#CBD5E1] bg-white px-3 text-xs font-semibold text-[#0F172A] svc-focus"
              >
                {students.map((s) => (
                  <option key={s.id} value={s.id}>{s.full_name} ({s.student_code})</option>
                ))}
              </select>
            </div>
            <div>
              <label className="mb-1 block text-xs font-semibold text-[#334155]">{t.stage3.parents.relationLabel}</label>
              <select
                value={relationship}
                onChange={(e) => setRelationship(e.target.value as typeof relationship)}
                className="min-h-[44px] w-full rounded-xl border border-[#CBD5E1] bg-white px-3 text-xs font-semibold text-[#0F172A] svc-focus"
              >
                <option value="FATHER">FATHER</option>
                <option value="MOTHER">MOTHER</option>
                <option value="GUARDIAN">GUARDIAN</option>
                <option value="OTHER">OTHER</option>
              </select>
            </div>
            <Button type="submit" variant="gold" disabled={saving}>
              <Plus className="h-4 w-4" aria-hidden="true" />
              <span>{t.stage3.parents.linkStudent}</span>
            </Button>
          </form>
        )}

        {links.length === 0 ? (
          <p className="text-xs text-[#64748B]">{t.stage3.parents.noLinks}</p>
        ) : (
          <ul className="divide-y divide-[#E2E8F0]">
            {links.map((l) => (
              <li key={l.linkId} className="flex items-center justify-between gap-3 py-3">
                <div>
                  <p className="text-sm font-bold text-[#0F172A]">{l.fullName}</p>
                  <div className="mt-1 flex flex-wrap gap-1.5">
                    <Badge variant="indigo">{l.studentCode}</Badge>
                    <Badge variant="gold">{l.relationship}</Badge>
                    <Badge variant={l.isVerified ? "success" : "warning"}>
                      {l.isVerified ? "VERIFIED" : "PENDING"}
                    </Badge>
                  </div>
                </div>
                <Button variant="outline" size="sm" onClick={() => handleUnlink(l.linkId)}>
                  <Trash2 className="h-3.5 w-3.5 text-[#DC2626]" />
                </Button>
              </li>
            ))}
          </ul>
        )}
      </Card>
    </div>
  );
}
