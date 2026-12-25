"use client";

import React, { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import {
  Plus,
  Search,
  BookOpen,
  Download,
  Eye,
  Copy,
  Check,
  ChevronLeft,
  ChevronRight,
} from "lucide-react";
import { Select } from "@/components/ui/Select";
import { useI18n } from "@/components/providers/I18nProvider";
import { useToast } from "@/components/ui/ToastProvider";
import { Badge, Button, Card, EmptyState, Input, PageHeader } from "@/components/ui/primitives";
import { Modal } from "@/components/ui/Modal";
import type { TeacherListItem } from "@/lib/db/teachers";

export function AdminTeachersView() {
  const { t } = useI18n();
  const { notify } = useToast();

  const [items, setItems] = useState<TeacherListItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [total, setTotal] = useState(0);
  const [page, setPage] = useState(1);
  const [totalPages, setTotalPages] = useState(1);
  const [q, setQ] = useState("");
  const [statusFilter, setStatusFilter] = useState("");

  const [createOpen, setCreateOpen] = useState(false);
  const [saving, setSaving] = useState(false);
  const [createdCreds, setCreatedCreds] = useState<{
    employeeCode: string;
    username: string;
    temporaryPassword: string;
  } | null>(null);
  const [copied, setCopied] = useState(false);

  const [form, setForm] = useState({
    fullName: "",
    username: "",
    employeeCode: "",
    password: "",
    phone: "",
    email: "",
    specialization: "",
    qualification: "",
    bio: "",
  });

  const loadTeachers = useCallback(async () => {
    setLoading(true);
    try {
      const sp = new URLSearchParams();
      if (q.trim()) sp.set("q", q.trim());
      if (statusFilter) sp.set("status", statusFilter);
      sp.set("page", String(page));
      sp.set("pageSize", "15");
      const res = await fetch(`/api/admin/teachers?${sp.toString()}`);
      if (!res.ok) throw new Error();
      const data = await res.json();
      setItems(data.items ?? []);
      setTotal(data.total ?? 0);
      setTotalPages(data.totalPages ?? 1);
    } catch {
      notify(t.p2.actionFailed, "error");
    } finally {
      setLoading(false);
    }
  }, [q, statusFilter, page, notify, t.p2.actionFailed]);

  useEffect(() => {
    const id = window.setTimeout(() => void loadTeachers(), 180);
    return () => window.clearTimeout(id);
  }, [loadTeachers]);

  async function handleCreate(e: React.FormEvent) {
    e.preventDefault();
    setSaving(true);
    try {
      const res = await fetch("/api/admin/teachers", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(form),
      });
      const data = await res.json();
      if (!res.ok) {
        notify(data.error || t.p2.actionFailed, "error");
        return;
      }
      setCreatedCreds(data.credentials);
      setForm({
        fullName: "",
        username: "",
        employeeCode: "",
        password: "",
        phone: "",
        email: "",
        specialization: "",
        qualification: "",
        bio: "",
      });
      notify(t.stage2.teachers.teacherCreated, "success");
      await loadTeachers();
    } catch {
      notify(t.p2.actionFailed, "error");
    } finally {
      setSaving(false);
    }
  }

  async function handleCopy() {
    if (!createdCreds) return;
    const text = `Employee Code: ${createdCreds.employeeCode}\nUsername: ${createdCreds.username}\nPassword: ${createdCreds.temporaryPassword}`;
    await navigator.clipboard.writeText(text);
    setCopied(true);
    window.setTimeout(() => setCopied(false), 1800);
  }

  const statusBadge = (st: TeacherListItem["status"]) => {
    if (st === "ACTIVE") return <Badge variant="success">{t.common.active}</Badge>;
    if (st === "ARCHIVED") return <Badge variant="neutral">{t.common.archived}</Badge>;
    return <Badge variant="danger">{t.common.inactive}</Badge>;
  };

  const exportUrl = `/api/admin/teachers/export?${new URLSearchParams({
    ...(q.trim() ? { q: q.trim() } : {}),
    ...(statusFilter ? { status: statusFilter } : {}),
  }).toString()}`;

  return (
    <div>
      <PageHeader
        title={t.stage2.teachers.title}
        subtitle={t.stage2.teachers.subtitle}
        action={
          <div className="flex flex-wrap items-center gap-2">
            <a
              href={exportUrl}
              className="inline-flex min-h-[44px] items-center justify-center gap-2 rounded-xl border border-[#CBD5E1] bg-white px-4 py-2 text-sm font-semibold text-[#0B1B5B] shadow-xs transition-colors hover:bg-[#E0E7FF]/40 svc-focus"
            >
              <Download className="h-4 w-4" aria-hidden="true" />
              <span>{t.stage2.exportCsv}</span>
            </a>
            <Button
              variant="gold"
              onClick={() => {
                setCreatedCreds(null);
                setCreateOpen(true);
              }}
            >
              <Plus className="h-4 w-4" aria-hidden="true" />
              <span>{t.stage2.teachers.addTeacher}</span>
            </Button>
          </div>
        }
      />

      <Card className="p-0 overflow-hidden">
        <div className="flex flex-col gap-3 border-b border-[#E2E8F0] p-4 sm:flex-row sm:items-center">
          <div className="relative flex-1">
            <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-[#64748B]" />
            <Input
              value={q}
              onChange={(e) => {
                setQ(e.target.value);
                setPage(1);
              }}
              placeholder={t.stage2.teachers.searchPlaceholder}
              className="pl-9"
            />
          </div>
          <Select
            value={statusFilter}
            onChange={(e) => {
              setStatusFilter(e.target.value);
              setPage(1);
            }}
            className="min-h-[44px] rounded-xl border border-[#CBD5E1] bg-white px-3 text-xs font-semibold text-[#0F172A] svc-focus"
          >
            <option value="">
              {t.common.status}: {t.common.all}
            </option>
            <option value="ACTIVE">{t.common.active}</option>
            <option value="INACTIVE">{t.common.inactive}</option>
            <option value="ARCHIVED">{t.common.archived}</option>
          </Select>
        </div>

        {loading ? (
          <div className="p-8 text-center text-sm text-[#64748B]">{t.common.loading}</div>
        ) : items.length === 0 ? (
          <div className="p-6">
            <EmptyState
              icon={<BookOpen className="h-6 w-6" />}
              title={t.stage2.teachers.emptyTitle}
              description={t.stage2.teachers.emptyBody}
            />
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left text-sm">
              <thead className="border-b border-[#E2E8F0] bg-[#F8FAFC] text-[11px] font-bold uppercase tracking-wider text-[#475569]">
                <tr>
                  <th className="px-4 py-3">{t.stage2.teachers.employeeCode}</th>
                  <th className="px-4 py-3">{t.common.name}</th>
                  <th className="px-4 py-3 hidden md:table-cell">{t.stage2.teachers.specialization}</th>
                  <th className="px-4 py-3 hidden sm:table-cell">{t.stage2.teachers.assignmentsCount}</th>
                  <th className="px-4 py-3">{t.common.status}</th>
                  <th className="px-4 py-3 text-right">{t.common.actions}</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#E2E8F0]">
                {items.map((teacher) => (
                  <tr key={teacher.id} className="hover:bg-[#F8FAFC]">
                    <td className="px-4 py-3 font-mono text-xs font-bold text-[#0B1B5B]">
                      {teacher.employeeCode}
                    </td>
                    <td className="px-4 py-3">
                      <p className="font-semibold text-[#0F172A]">{teacher.fullName}</p>
                      <p className="text-xs text-[#64748B]">{teacher.username}</p>
                    </td>
                    <td className="px-4 py-3 hidden md:table-cell text-xs text-[#334155]">
                      {teacher.specialization || "—"}
                    </td>
                    <td className="px-4 py-3 hidden sm:table-cell">
                      <Badge variant="indigo">{teacher.assignmentCount}</Badge>
                    </td>
                    <td className="px-4 py-3">{statusBadge(teacher.status)}</td>
                    <td className="px-4 py-3 text-right">
                      <Link
                        href={`/admin/teachers/${teacher.id}`}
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

        <div className="flex items-center justify-between border-t border-[#E2E8F0] px-4 py-3 text-xs text-[#64748B]">
          <span>
            {total} {t.stage2.teachers.title.toLowerCase()}
          </span>
          <div className="flex items-center gap-2">
            <Button
              variant="outline"
              size="sm"
              disabled={page <= 1}
              onClick={() => setPage((p) => Math.max(1, p - 1))}
            >
              <ChevronLeft className="h-4 w-4" />
            </Button>
            <span className="font-semibold text-[#0F172A]">
              {page} / {totalPages}
            </span>
            <Button
              variant="outline"
              size="sm"
              disabled={page >= totalPages}
              onClick={() => setPage((p) => Math.min(totalPages, p + 1))}
            >
              <ChevronRight className="h-4 w-4" />
            </Button>
          </div>
        </div>
      </Card>

      <Modal
        open={createOpen}
        onClose={() => setCreateOpen(false)}
        title={createdCreds ? t.stage2.teachers.credentialsTitle : t.stage2.teachers.addTeacher}
      >
        {createdCreds ? (
          <div className="space-y-4">
            <p className="text-xs text-[#475569]">{t.stage2.teachers.credentialsSubtitle}</p>
            <div className="rounded-xl border border-[#F4B400]/45 bg-[#FFFBEB] p-4 font-mono text-xs space-y-1.5 text-[#0F172A]">
              <p>
                <strong>{t.stage2.teachers.employeeCode}:</strong> {createdCreds.employeeCode}
              </p>
              <p>
                <strong>Username:</strong> {createdCreds.username}
              </p>
              <p>
                <strong>Password:</strong> {createdCreds.temporaryPassword}
              </p>
            </div>
            <div className="flex flex-wrap justify-end gap-2">
              <Button variant="outline" onClick={handleCopy}>
                {copied ? <Check className="h-4 w-4" /> : <Copy className="h-4 w-4" />}
                <span>{copied ? t.common.copied : t.common.copy}</span>
              </Button>
              <Button variant="gold" onClick={() => setCreateOpen(false)}>
                {t.common.done}
              </Button>
            </div>
          </div>
        ) : (
          <form onSubmit={handleCreate} className="space-y-3">
            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
              <div>
                <label className="mb-1 block text-xs font-semibold text-[#334155]">
                  {t.common.name} *
                </label>
                <Input
                  required
                  value={form.fullName}
                  onChange={(e) => setForm({ ...form, fullName: e.target.value })}
                />
              </div>
              <div>
                <label className="mb-1 block text-xs font-semibold text-[#334155]">
                  {t.stage2.teachers.employeeCode}
                </label>
                <Input
                  value={form.employeeCode}
                  placeholder="TCH-2026-0001"
                  onChange={(e) => setForm({ ...form, employeeCode: e.target.value })}
                />
              </div>
              <div>
                <label className="mb-1 block text-xs font-semibold text-[#334155]">Username</label>
                <Input
                  value={form.username}
                  onChange={(e) => setForm({ ...form, username: e.target.value })}
                />
              </div>
              <div>
                <label className="mb-1 block text-xs font-semibold text-[#334155]">
                  Password (optional)
                </label>
                <Input
                  type="text"
                  minLength={8}
                  value={form.password}
                  onChange={(e) => setForm({ ...form, password: e.target.value })}
                />
              </div>
              <div>
                <label className="mb-1 block text-xs font-semibold text-[#334155]">
                  {t.stage2.teachers.specialization}
                </label>
                <Input
                  value={form.specialization}
                  onChange={(e) => setForm({ ...form, specialization: e.target.value })}
                />
              </div>
              <div>
                <label className="mb-1 block text-xs font-semibold text-[#334155]">
                  {t.stage2.teachers.qualification}
                </label>
                <Input
                  value={form.qualification}
                  onChange={(e) => setForm({ ...form, qualification: e.target.value })}
                />
              </div>
              <div>
                <label className="mb-1 block text-xs font-semibold text-[#334155]">Phone</label>
                <Input
                  value={form.phone}
                  onChange={(e) => setForm({ ...form, phone: e.target.value })}
                />
              </div>
              <div>
                <label className="mb-1 block text-xs font-semibold text-[#334155]">Email</label>
                <Input
                  type="email"
                  value={form.email}
                  onChange={(e) => setForm({ ...form, email: e.target.value })}
                />
              </div>
            </div>
            <div>
              <label className="mb-1 block text-xs font-semibold text-[#334155]">
                {t.stage2.teachers.bio}
              </label>
              <Input value={form.bio} onChange={(e) => setForm({ ...form, bio: e.target.value })} />
            </div>
            <div className="flex justify-end gap-2 pt-2">
              <Button variant="outline" type="button" onClick={() => setCreateOpen(false)}>
                {t.common.cancel}
              </Button>
              <Button variant="gold" type="submit" disabled={saving}>
                {saving ? t.common.saving : t.stage2.teachers.addTeacher}
              </Button>
            </div>
          </form>
        )}
      </Modal>
    </div>
  );
}
