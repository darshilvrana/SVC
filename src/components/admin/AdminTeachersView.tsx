"use client";

import React, { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import {
  Plus,
  Search,
  BookOpen,
  Download,
  Eye,
  EyeOff,
  Copy,
  Check,
  ChevronLeft,
  ChevronRight,
  Users,
  KeyRound,
  GraduationCap,
  ArrowRight,
} from "lucide-react";
import { Select } from "@/components/ui/Select";
import { useI18n } from "@/components/providers/I18nProvider";
import { useToast } from "@/components/ui/ToastProvider";
import { getInitials, sanitizePhoneDigits } from "@/lib/utils";
import { SortableHeader, cycleSortState, type SortState } from "@/components/ui/SortableHeader";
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
  type TeacherSortKey = "code" | "name" | "specialization" | "assignments" | "status";
  const DEFAULT_TEACHER_SORT: SortState<TeacherSortKey> = { key: "code", dir: "asc" };
  const [sort, setSort] = useState<SortState<TeacherSortKey>>(DEFAULT_TEACHER_SORT);

  const [createOpen, setCreateOpen] = useState(false);
  const [saving, setSaving] = useState(false);
  const [showPassword, setShowPassword] = useState(false);
  const [createdCreds, setCreatedCreds] = useState<{
    id: string;
    fullName: string;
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
      sp.set("sort", sort.key);
      sp.set("dir", sort.dir);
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
  }, [q, statusFilter, sort.key, sort.dir, page, notify, t.p2.actionFailed]);

  const handleSort = (key: TeacherSortKey) => {
    setSort((prev) => cycleSortState(prev, key, DEFAULT_TEACHER_SORT));
    setPage(1);
  };

  useEffect(() => {
    const id = window.setTimeout(() => void loadTeachers(), 180);
    return () => window.clearTimeout(id);
  }, [loadTeachers]);

  async function handleCreate(e: React.FormEvent) {
    e.preventDefault();
    if (form.password.trim() && form.password.trim().length < 8) {
      notify("Password must be at least 8 characters (or leave blank to auto-generate).", "error");
      return;
    }
    setSaving(true);
    try {
      const res = await fetch("/api/admin/teachers", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(form),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        notify(data.error || t.p2.actionFailed, "error");
        return;
      }
      setCreatedCreds({
        id: data.teacher?.id ?? "",
        fullName: data.teacher?.fullName ?? form.fullName,
        ...data.credentials,
      });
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
      setShowPassword(false);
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
    const text = `Teacher: ${createdCreds.fullName}\nEmployee Code: ${createdCreds.employeeCode}\nUsername: ${createdCreds.username}\nPassword: ${createdCreds.temporaryPassword}`;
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

  const activeCount = items.filter((item) => item.status === "ACTIVE").length;
  const totalAssignments = items.reduce((acc, item) => acc + item.assignmentCount, 0);

  return (
    <div className="space-y-6">
      <PageHeader
        title={t.stage2.teachers.title}
        subtitle={t.stage2.teachers.subtitle}
        badge={
          <Badge variant="indigo">
            {total} Total • {activeCount} Active
          </Badge>
        }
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
                setShowPassword(false);
                setCreateOpen(true);
              }}
            >
              <Plus className="h-4 w-4" aria-hidden="true" />
              <span>{t.stage2.teachers.addTeacher}</span>
            </Button>
          </div>
        }
      />

      {/* Quick KPI Stats (matching Parents) */}
      <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
        <Card accent="indigo" className="p-4 flex items-center justify-between gap-3">
          <div>
            <p className="text-[11px] font-semibold uppercase tracking-wide text-[#64748B]">
              Total Teachers
            </p>
            <p className="mt-1 text-2xl font-extrabold text-[#0B1B5B] tabular-nums">{total}</p>
          </div>
          <span className="flex h-10 w-10 items-center justify-center rounded-xl bg-[#E0E7FF] text-[#0B1B5B]">
            <Users className="h-5 w-5" aria-hidden="true" />
          </span>
        </Card>
        <Card className="p-4 border-t-2 border-t-[#059669] flex items-center justify-between gap-3">
          <div>
            <p className="text-[11px] font-semibold uppercase tracking-wide text-[#065F46]">
              Active Accounts
            </p>
            <p className="mt-1 text-2xl font-extrabold text-[#047857] tabular-nums">
              {activeCount}
            </p>
          </div>
          <span className="flex h-10 w-10 items-center justify-center rounded-xl bg-[#D1FAE5] text-[#047857]">
            <KeyRound className="h-5 w-5" aria-hidden="true" />
          </span>
        </Card>
        <Card accent="gold" className="p-4 flex items-center justify-between gap-3">
          <div>
            <p className="text-[11px] font-semibold uppercase tracking-wide text-[#92400E]">
              Class Assignments
            </p>
            <p className="mt-1 text-2xl font-extrabold text-[#B45309] tabular-nums">
              {totalAssignments}
            </p>
          </div>
          <span className="flex h-10 w-10 items-center justify-center rounded-xl bg-[#FEF3C7] text-[#B45309]">
            <GraduationCap className="h-5 w-5" aria-hidden="true" />
          </span>
        </Card>
      </div>

      <Card className="p-0 overflow-hidden">
        {/* Toolbar — proper flex widths so Search never shrinks */}
        <div className="flex flex-col gap-3 border-b border-[#E2E8F0] p-4 sm:flex-row sm:items-center">
          <div className="relative flex-1 min-w-[200px]">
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
          <div className="sm:w-[175px] shrink-0">
            <Select
              value={statusFilter}
              onChange={(e) => {
                setStatusFilter(e.target.value);
                setPage(1);
              }}
              className="text-xs"
            >
              <option value="">
                {t.common.status}: {t.common.all}
              </option>
              <option value="ACTIVE">{t.common.active}</option>
              <option value="INACTIVE">{t.common.inactive}</option>
              <option value="ARCHIVED">{t.common.archived}</option>
            </Select>
          </div>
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
                  <SortableHeader label={t.stage2.teachers.employeeCode} sortKey="code" sort={sort} onSort={handleSort} className="px-4 py-3" />
                  <SortableHeader label={t.common.name} sortKey="name" sort={sort} onSort={handleSort} className="px-4 py-3" />
                  <SortableHeader label={t.stage2.teachers.specialization} sortKey="specialization" sort={sort} onSort={handleSort} className="px-4 py-3 hidden md:table-cell" />
                  <SortableHeader label={t.stage2.teachers.assignmentsCount} sortKey="assignments" sort={sort} onSort={handleSort} className="px-4 py-3 hidden sm:table-cell" />
                  <SortableHeader label={t.common.status} sortKey="status" sort={sort} onSort={handleSort} className="px-4 py-3" />
                  <th scope="col" className="px-4 py-3 text-right">{t.common.actions}</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#E2E8F0]">
                {items.map((teacher) => (
                  <tr key={teacher.id} className="hover:bg-[#F8FAFC] transition-colors">
                    <td className="px-4 py-3 font-mono text-xs font-bold text-[#0B1B5B] whitespace-nowrap">
                      {teacher.employeeCode}
                    </td>
                    <td className="px-4 py-3">
                      <div className="flex items-center gap-3">
                        <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-gradient-to-br from-[#0B1B5B] to-[#1E3A8A] text-xs font-bold text-[#F4B400]">
                          {getInitials(teacher.fullName)}
                        </span>
                        <div className="min-w-0">
                          <p className="truncate font-bold text-[#0F172A]">{teacher.fullName}</p>
                          <p className="font-mono text-[11px] text-[#64748B]">{teacher.username}</p>
                        </div>
                      </div>
                    </td>
                    <td className="px-4 py-3 hidden md:table-cell text-xs text-[#334155]">
                      {teacher.specialization ? (
                        <Badge variant="gold">{teacher.specialization}</Badge>
                      ) : (
                        <span className="text-[#94A3B8]">—</span>
                      )}
                    </td>
                    <td className="px-4 py-3 hidden sm:table-cell">
                      <Badge variant="indigo">{teacher.assignmentCount}</Badge>
                    </td>
                    <td className="px-4 py-3">{statusBadge(teacher.status)}</td>
                    <td className="px-4 py-3 text-right whitespace-nowrap">
                      <Link
                        href={`/admin/teachers/${teacher.id}`}
                        className="inline-flex min-h-[36px] items-center gap-1.5 rounded-xl border border-[#CBD5E1] bg-white px-3 text-xs font-bold text-[#0B1B5B] hover:border-[#0B1B5B]/40 hover:bg-[#E0E7FF]/45 transition-colors"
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
        subtitle={
          createdCreds
            ? t.stage2.teachers.credentialsSubtitle
            : "Leave username, employee code, or password blank to auto-generate."
        }
        size="md"
      >
        {createdCreds ? (
          <div className="space-y-4">
            <div className="rounded-2xl border border-[#F4B400]/50 bg-gradient-to-br from-[#FFFBEB] to-white p-4 space-y-2 text-sm">
              <div className="flex items-center justify-between gap-2">
                <span className="text-xs font-semibold text-[#92400E]">Teacher</span>
                <span className="font-bold text-[#0B1B5B]">{createdCreds.fullName}</span>
              </div>
              <div className="flex items-center justify-between gap-2">
                <span className="text-xs font-semibold text-[#92400E]">
                  {t.stage2.teachers.employeeCode}
                </span>
                <span className="font-mono font-bold text-[#0B1B5B]">
                  {createdCreds.employeeCode}
                </span>
              </div>
              <div className="flex items-center justify-between gap-2">
                <span className="text-xs font-semibold text-[#92400E]">Username</span>
                <span className="font-mono font-bold text-[#0B1B5B]">{createdCreds.username}</span>
              </div>
              <div className="flex items-center justify-between gap-2">
                <span className="text-xs font-semibold text-[#92400E]">Password</span>
                <span className="font-mono font-bold text-[#0B1B5B]">
                  {createdCreds.temporaryPassword}
                </span>
              </div>
            </div>
            <div className="flex flex-wrap items-center justify-between gap-2">
              {createdCreds.id && (
                <Link
                  href={`/admin/teachers/${createdCreds.id}`}
                  onClick={() => setCreateOpen(false)}
                  className="inline-flex min-h-[40px] items-center gap-1.5 rounded-xl border border-[#0B1B5B]/25 bg-[#E0E7FF]/45 px-3.5 text-xs font-bold text-[#0B1B5B] hover:bg-[#E0E7FF]"
                >
                  <span>Assign Classes</span>
                  <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
                </Link>
              )}
              <div className="flex items-center gap-2 ml-auto">
                <Button variant="outline" onClick={handleCopy}>
                  {copied ? <Check className="h-4 w-4" /> : <Copy className="h-4 w-4" />}
                  <span>{copied ? t.common.copied : t.common.copy}</span>
                </Button>
                <Button variant="gold" onClick={() => setCreateOpen(false)}>
                  {t.common.done}
                </Button>
              </div>
            </div>
          </div>
        ) : (
          <form onSubmit={handleCreate} className="space-y-4">
            <div className="grid grid-cols-1 gap-3.5 sm:grid-cols-2">
              <div className="sm:col-span-2">
                <label className="mb-1.5 block text-xs font-semibold text-[#334155]">
                  {t.common.name} *
                </label>
                <Input
                  required
                  placeholder="Enter teacher full name"
                  value={form.fullName}
                  onChange={(e) => setForm({ ...form, fullName: e.target.value })}
                />
              </div>
              <div>
                <label className="mb-1.5 block text-xs font-semibold text-[#334155]">
                  {t.stage2.teachers.employeeCode}
                </label>
                <Input
                  value={form.employeeCode}
                  placeholder="Auto-generated if blank"
                  onChange={(e) => setForm({ ...form, employeeCode: e.target.value })}
                />
              </div>
              <div>
                <label className="mb-1.5 block text-xs font-semibold text-[#334155]">Username</label>
                <Input
                  autoCapitalize="none"
                  spellCheck={false}
                  placeholder="Auto-generated if blank"
                  value={form.username}
                  onChange={(e) => setForm({ ...form, username: e.target.value })}
                />
              </div>
              <div className="sm:col-span-2">
                <label className="mb-1.5 block text-xs font-semibold text-[#334155]">
                  Temporary Password
                </label>
                <div className="relative">
                  <Input
                    type={showPassword ? "text" : "password"}
                    autoComplete="new-password"
                    placeholder="Auto-generated if blank (min 8 chars)"
                    value={form.password}
                    onChange={(e) => setForm({ ...form, password: e.target.value })}
                    className="pr-10"
                  />
                  <button
                    type="button"
                    onClick={() => setShowPassword((prev) => !prev)}
                    aria-label={showPassword ? "Hide password" : "Show password"}
                    className="absolute right-2 top-1/2 -translate-y-1/2 flex h-8 w-8 items-center justify-center rounded-lg text-[#64748B] hover:bg-[#E0E7FF]/60 hover:text-[#0B1B5B] svc-focus"
                  >
                    {showPassword ? (
                      <EyeOff className="h-4 w-4" aria-hidden="true" />
                    ) : (
                      <Eye className="h-4 w-4" aria-hidden="true" />
                    )}
                  </button>
                </div>
              </div>
              <div>
                <label className="mb-1.5 block text-xs font-semibold text-[#334155]">
                  {t.stage2.teachers.specialization}
                </label>
                <Input
                  placeholder="e.g. Mathematics"
                  value={form.specialization}
                  onChange={(e) => setForm({ ...form, specialization: e.target.value })}
                />
              </div>
              <div>
                <label className="mb-1.5 block text-xs font-semibold text-[#334155]">
                  {t.stage2.teachers.qualification}
                </label>
                <Input
                  placeholder="e.g. M.Sc, B.Ed"
                  value={form.qualification}
                  onChange={(e) => setForm({ ...form, qualification: e.target.value })}
                />
              </div>
              <div>
                <label className="mb-1.5 block text-xs font-semibold text-[#334155]">Phone</label>
                <Input
                  type="tel"
                  inputMode="numeric"
                  pattern="[0-9]*"
                  maxLength={10}
                  placeholder="10-digit mobile number"
                  value={form.phone}
                  onChange={(e) => setForm({ ...form, phone: sanitizePhoneDigits(e.target.value) })}
                />
              </div>
              <div>
                <label className="mb-1.5 block text-xs font-semibold text-[#334155]">Email</label>
                <Input
                  type="email"
                  placeholder="Optional"
                  value={form.email}
                  onChange={(e) => setForm({ ...form, email: e.target.value })}
                />
              </div>
              <div className="sm:col-span-2">
                <label className="mb-1.5 block text-xs font-semibold text-[#334155]">
                  {t.stage2.teachers.bio}
                </label>
                <Input
                  placeholder="Optional short bio"
                  value={form.bio}
                  onChange={(e) => setForm({ ...form, bio: e.target.value })}
                />
              </div>
            </div>
            <div className="flex justify-end gap-2 border-t border-[#E2E8F0] pt-3">
              <Button variant="outline" type="button" onClick={() => setCreateOpen(false)}>
                {t.common.cancel}
              </Button>
              <Button variant="gold" type="submit" loading={saving}>
                {t.stage2.teachers.addTeacher}
              </Button>
            </div>
          </form>
        )}
      </Modal>
    </div>
  );
}
