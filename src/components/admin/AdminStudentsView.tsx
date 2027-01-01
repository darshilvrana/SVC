"use client";

import React, { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import { Plus, Search, Users, Copy, Check, Eye, ChevronLeft, ChevronRight, Download, AlertCircle, Sparkles, UserCheck, Wallet, KeyRound, Printer } from "lucide-react";
import { SortableHeader, cycleSortState, type SortState } from "@/components/ui/SortableHeader";
import type { EducationCategoryItem, FeeSummary } from "@/lib/types";
import {
  DEFAULT_BRANCH,
  DEFAULT_FEE_ACADEMIC_YEAR,
  getClassesForCategory,
  type AcademicCategory,
  type BranchFeeStructureItem,
} from "@/lib/fees/installment-fees";
import { Select } from "@/components/ui/Select";
import { useI18n } from "@/components/providers/I18nProvider";
import { useToast } from "@/components/ui/ToastProvider";
import { formatCurrencyINR, getInitials, sanitizePercentageInput, sanitizePhoneDigits } from "@/lib/utils";
import { Badge, Button, Card, EmptyState, Input, PageHeader } from "@/components/ui/primitives";
import { Modal } from "@/components/ui/Modal";

interface StudentListItem {
  id: string;
  username: string;
  fullName: string;
  status: "ACTIVE" | "INACTIVE" | "ARCHIVED";
  studentCode: string;
  categoryName: string | null;
  courseName: string | null;
  batchName: string | null;
  academicYear: string;
  feeSummary: FeeSummary;
}

interface BatchOption {
  id: string;
  course_id: string;
  name: string;
  academic_year: string;
}

function resolveFeeSelectionFromCourse(
  category: { slug?: string; name?: { en?: string } } | undefined,
  course: { code?: string; name?: { en?: string }; levelLabel?: string } | undefined
): { academicCategory: AcademicCategory; classLabel: string } | null {
  const catText = `${category?.slug ?? ""} ${category?.name?.en ?? ""}`.toLowerCase();
  const isCollegeCat = catText.includes("college") || catText.includes("b.com") || catText.includes("bcom");

  if (!course) {
    return isCollegeCat ? { academicCategory: "COLLEGE", classLabel: "" } : null;
  }

  const text = `${course.levelLabel ?? ""} ${course.code ?? ""} ${course.name?.en ?? ""}`.toLowerCase();

  if (/\bsr\.?\s*kg\b|\bsrkg\b/.test(text)) {
    return { academicCategory: "STANDARD", classLabel: "Sr. KG" };
  }
  if (isCollegeCat || /\b(b\.?\s*com|college|semester|sem)\b/.test(text)) {
    if (/\bf\.?\s*y\.?\b|\bfirst\s+year\b|\bsem\s*[12]\b/.test(text)) {
      return { academicCategory: "COLLEGE", classLabel: "F.Y." };
    }
    if (/\bs\.?\s*y\.?\b|\bsecond\s+year\b|\bsem\s*[34]\b/.test(text)) {
      return { academicCategory: "COLLEGE", classLabel: "S.Y." };
    }
    if (/\bt\.?\s*y\.?\b|\bthird\s+year\b|\bsem\s*[56]\b/.test(text)) {
      return { academicCategory: "COLLEGE", classLabel: "T.Y." };
    }
    return { academicCategory: "COLLEGE", classLabel: "" };
  }

  const stdMatch = text.match(/\b(?:standard|std|class)[\s\-_]*([1-9]|1[0-2])\b/) ?? text.match(/^\s*([1-9]|1[0-2])\s*$/);
  if (stdMatch?.[1]) {
    return { academicCategory: "STANDARD", classLabel: stdMatch[1] };
  }

  return null;
}

export function AdminStudentsView({
  categories = [],
  batches = [],
}: {
  categories?: EducationCategoryItem[];
  batches?: BatchOption[];
}) {
  const { t, locale } = useI18n();
  const { notify } = useToast();

  const [items, setItems] = useState<StudentListItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [total, setTotal] = useState(0);
  const [activeTotal, setActiveTotal] = useState(0);
  const [collectedTotal, setCollectedTotal] = useState(0);
  const [page, setPage] = useState(1);
  const [totalPages, setTotalPages] = useState(1);

  const [q, setQ] = useState("");
  const [categoryId, setCategoryId] = useState("");
  const [courseId, setCourseId] = useState("");
  const [statusFilter, setStatusFilter] = useState("");
  type StudentSortKey = "code" | "name" | "course" | "batch" | "status" | "feeStatus";
  const DEFAULT_STUDENT_SORT: SortState<StudentSortKey> = { key: "code", dir: "asc" };
  const [sort, setSort] = useState<SortState<StudentSortKey>>(DEFAULT_STUDENT_SORT);

  const [credsOpen, setCredsOpen] = useState(false);
  const [credsLoading, setCredsLoading] = useState(false);
  const [tempCredsList, setTempCredsList] = useState<
    { studentCode: string; fullName: string; standard: string; username: string; temporaryPassword: string }[]
  >([]);
  const [credsWarning, setCredsWarning] = useState<string>("");
  const [credsError, setCredsError] = useState<string | null>(null);

  const [createOpen, setCreateOpen] = useState(false);
  const [saving, setSaving] = useState(false);
  const [feeCatalog, setFeeCatalog] = useState<BranchFeeStructureItem[]>([]);
  const [feeCatalogError, setFeeCatalogError] = useState<string | null>(null);
  const [createdCreds, setCreatedCreds] = useState<{
    studentCode: string;
    username: string;
    temporaryPassword: string;
  } | null>(null);
  const [copied, setCopied] = useState(false);

  const [form, setForm] = useState({
    fullName: "",
    username: "",
    password: "",
    phone: "",
    email: "",
    guardianName: "",
    guardianPhone: "",
    address: "",
    schoolName: "",
    schoolTime: "",
    lastExamPercentage: "",
    parentOccupation: "",
    categoryId: "",
    courseId: "",
    batchId: "",
    branch: DEFAULT_BRANCH,
    academicCategory: "STANDARD" as AcademicCategory,
    classLabel: "",
    academicYear: DEFAULT_FEE_ACADEMIC_YEAR,
    totalFees: "",
  });

  const classOptions = getClassesForCategory(form.academicCategory);
  const selectedFeePreview = form.classLabel
    ? feeCatalog.find(
        (f) =>
          f.academicCategory === form.academicCategory &&
          f.classLabel === form.classLabel
      ) ?? null
    : null;

  useEffect(() => {
    if (!createOpen) return;
    let active = true;
    setFeeCatalogError(null);
    const sp = new URLSearchParams({
      branch: form.branch || DEFAULT_BRANCH,
      academicYear: form.academicYear || DEFAULT_FEE_ACADEMIC_YEAR,
    });
    fetch(`/api/admin/fee-catalog?${sp.toString()}`)
      .then(async (res) => {
        const data = await res.json().catch(() => ({}));
        if (!active) return;
        if (res.status === 503 && data.error === "feeCatalogMigrationPending") {
          setFeeCatalog([]);
          setFeeCatalogError(t.installmentFees.feeCatalogUnavailable);
          return;
        }
        if (!res.ok) {
          setFeeCatalog([]);
          setFeeCatalogError(t.installmentFees.feeMissingError);
          return;
        }
        setFeeCatalog(Array.isArray(data.items) ? data.items : []);
      })
      .catch(() => {
        if (!active) return;
        setFeeCatalog([]);
        setFeeCatalogError(t.installmentFees.feeMissingError);
      });
    return () => {
      active = false;
    };
  }, [createOpen, form.branch, form.academicYear, t.installmentFees.feeCatalogUnavailable, t.installmentFees.feeMissingError]);

  const allCourses = categories.flatMap((c) => c.courses.map((co) => ({ ...co, categoryId: c.id })));
  const filteredFormCourses = form.categoryId
    ? allCourses.filter((c) => c.categoryId === form.categoryId)
    : allCourses;
  const filteredFormBatches = form.courseId
    ? batches.filter((b) => b.course_id === form.courseId)
    : batches;

  const loadStudents = useCallback(async () => {
    setLoading(true);
    try {
      const sp = new URLSearchParams();
      if (q.trim()) sp.set("q", q.trim());
      if (categoryId) sp.set("categoryId", categoryId);
      if (courseId) sp.set("courseId", courseId);
      if (statusFilter) sp.set("status", statusFilter);
      sp.set("sort", sort.key);
      sp.set("dir", sort.dir);
      sp.set("page", String(page));
      sp.set("pageSize", "15");
      const res = await fetch(`/api/admin/students?${sp.toString()}`);
      if (!res.ok) throw new Error();
      const data = await res.json();
      setItems(data.items ?? []);
      setTotal(data.total ?? 0);
      setActiveTotal(typeof data.activeTotal === "number" ? data.activeTotal : 0);
      setCollectedTotal(typeof data.collectedTotal === "number" ? data.collectedTotal : 0);
      setTotalPages(data.totalPages ?? 1);
    } catch {
      notify(t.p2.actionFailed, "error");
    } finally {
      setLoading(false);
    }
  }, [q, categoryId, courseId, statusFilter, sort.key, sort.dir, page, notify, t.p2.actionFailed]);

  function handleSort(key: StudentSortKey) {
    setSort((prev) => cycleSortState(prev, key, DEFAULT_STUDENT_SORT));
    setPage(1);
  }

  async function openTempCredentials() {
    setCredsOpen(true);
    setCredsLoading(true);
    setCredsError(null);
    try {
      const res = await fetch("/api/admin/students/temp-credentials", { cache: "no-store" });
      if (!res.ok) {
        setCredsError("Unable to load temporary credentials. Admin or Owner permission required.");
        setTempCredsList([]);
        return;
      }
      const data = await res.json();
      setTempCredsList(Array.isArray(data.items) ? data.items : []);
      setCredsWarning(data.warning || "");
    } catch {
      setCredsError("Network error while loading temporary credentials.");
      setTempCredsList([]);
    } finally {
      setCredsLoading(false);
    }
  }

  useEffect(() => {
    const id = window.setTimeout(() => {
      void loadStudents();
    }, 180);
    return () => window.clearTimeout(id);
  }, [loadStudents]);

  async function handleCreate(e: React.FormEvent) {
    e.preventDefault();
    if (form.classLabel && !selectedFeePreview) {
      notify(t.installmentFees.feeMissingError, "error");
      return;
    }
    setSaving(true);
    try {
      const payload = {
        ...form,
        ...(form.classLabel
          ? {
              branch: form.branch || DEFAULT_BRANCH,
              academicCategory: form.academicCategory,
              classLabel: form.classLabel,
              totalFees: undefined,
            }
          : {
              academicCategory: "",
              classLabel: "",
              totalFees: form.totalFees === "" ? undefined : Number(form.totalFees),
            }),
      };
      const res = await fetch("/api/admin/students", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok || !data.ok) {
        if (data.error === "feeStructureNotFound") {
          notify(t.installmentFees.feeMissingError, "error");
        } else {
          notify(t.p2.actionFailed, "error");
        }
        return;
      }
      setCreateOpen(false);
      setCreatedCreds(data.credentials);
      setForm({
        fullName: "",
        username: "",
        password: "",
        phone: "",
        email: "",
        guardianName: "",
        guardianPhone: "",
        address: "",
        schoolName: "",
        schoolTime: "",
        lastExamPercentage: "",
        parentOccupation: "",
        categoryId: "",
        courseId: "",
        batchId: "",
        branch: DEFAULT_BRANCH,
        academicCategory: "STANDARD",
        classLabel: "",
        academicYear: DEFAULT_FEE_ACADEMIC_YEAR,
        totalFees: "",
      });
      notify(t.p2.createdSuccess, "success");
      void loadStudents();
    } finally {
      setSaving(false);
    }
  }

  function copyCreds() {
    if (!createdCreds) return;
    const text = `Student ID: ${createdCreds.studentCode}\nUsername: ${createdCreds.username}\nPassword: ${createdCreds.temporaryPassword}`;
    navigator.clipboard?.writeText(text).catch(() => {});
    setCopied(true);
    window.setTimeout(() => setCopied(false), 2000);
  }

  const feeBadge = (status: FeeSummary["status"]) => {
    if (status === "PAID") return <Badge variant="success">{t.installmentFees.statusPaid}</Badge>;
    if (status === "FIRST_INSTALLMENT_PAID") return <Badge variant="indigo">{t.installmentFees.statusFirstPaid}</Badge>;
    if (status === "SECOND_INSTALLMENT_PAID") return <Badge variant="indigo">{t.installmentFees.statusSecondPaid}</Badge>;
    if (status === "OVERPAID") return <Badge variant="purple">{t.p2.fees.overpaid}</Badge>;
    if (status === "PARTIAL" || status === "PARTIALLY_PAID") return <Badge variant="warning">{t.installmentFees.statusPartiallyPaid}</Badge>;
    if (status === "UNPAID") return <Badge variant="danger">{t.installmentFees.statusUnpaid}</Badge>;
    return <Badge variant="neutral">{t.student.feeStatusNotSet}</Badge>;
  };

  const statusBadge = (st: StudentListItem["status"]) => {
    if (st === "ACTIVE") return <Badge variant="success">{t.common.active}</Badge>;
    if (st === "ARCHIVED") return <Badge variant="neutral">{t.common.archived}</Badge>;
    return <Badge variant="danger">{t.common.inactive}</Badge>;
  };

  return (
    <div className="space-y-6">
      <PageHeader
        title={t.admin.studentsTitle}
        subtitle={t.admin.studentsSubtitle}
        badge={
          <Badge variant="indigo">
            {total} Total • {activeTotal} Active
          </Badge>
        }
        action={
          <div className="flex flex-wrap items-center gap-2">
            <Button variant="outline" onClick={() => void openTempCredentials()}>
              <KeyRound className="h-4 w-4" aria-hidden="true" />
              <span>Temp Credentials</span>
            </Button>
            <a
              href={`/api/admin/students/export?${new URLSearchParams({
                ...(q.trim() ? { q: q.trim() } : {}),
                ...(categoryId ? { categoryId } : {}),
                ...(courseId ? { courseId } : {}),
                ...(statusFilter ? { status: statusFilter } : {}),
              }).toString()}`}
              className="inline-flex min-h-[44px] items-center justify-center gap-2 rounded-xl border border-[#CBD5E1] bg-white px-4 py-2 text-sm font-semibold text-[#0B1B5B] shadow-xs transition-colors hover:bg-[#E0E7FF]/40 svc-focus"
            >
              <Download className="h-4 w-4" aria-hidden="true" />
              <span>{t.stage2.exportCsv}</span>
            </a>
            <Button variant="gold" onClick={() => setCreateOpen(true)}>
              <Plus className="h-4 w-4" aria-hidden="true" />
              <span>{t.p2.students.addStudent}</span>
            </Button>
          </div>
        }
      />

      {/* Quick KPI Stats (matching Parents) */}
      <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
        <Card accent="indigo" className="p-4 flex items-center justify-between gap-3">
          <div>
            <p className="text-[11px] font-semibold uppercase tracking-wide text-[#64748B]">
              Total Students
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
              Active Students
            </p>
            <p className="mt-1 text-2xl font-extrabold text-[#047857] tabular-nums">
              {activeTotal}
            </p>
          </div>
          <span className="flex h-10 w-10 items-center justify-center rounded-xl bg-[#D1FAE5] text-[#047857]">
            <UserCheck className="h-5 w-5" aria-hidden="true" />
          </span>
        </Card>
        <Card accent="gold" className="p-4 flex items-center justify-between gap-3">
          <div>
            <p className="text-[11px] font-semibold uppercase tracking-wide text-[#92400E]">
              Total Fees Collected
            </p>
            <p className="mt-1 text-2xl font-extrabold text-[#B45309] tabular-nums">
              {formatCurrencyINR(collectedTotal, locale)}
            </p>
          </div>
          <span className="flex h-10 w-10 items-center justify-center rounded-xl bg-[#FEF3C7] text-[#B45309]">
            <Wallet className="h-5 w-5" aria-hidden="true" />
          </span>
        </Card>
      </div>

      <Card className="p-0 overflow-hidden">
        {/* Toolbar — Search + Side-by-Side Fixed-Width Filter Dropdowns */}
        <div className="flex flex-col gap-3 border-b border-[#E2E8F0] p-4 xl:flex-row xl:items-center">
          <div className="relative flex-1 min-w-[220px]">
            <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-[#64748B]" />
            <Input
              value={q}
              onChange={(e) => {
                setQ(e.target.value);
                setPage(1);
              }}
              placeholder={t.admin.studentSearchPlaceholder}
              className="pl-9"
            />
          </div>
          <div className="grid grid-cols-1 gap-2 sm:grid-cols-3 xl:flex xl:items-center xl:shrink-0">
            <div className="xl:w-[180px]">
              <Select
                size="md"
                value={categoryId}
                onChange={(e) => {
                  setCategoryId(e.target.value);
                  setCourseId("");
                  setPage(1);
                }}
                className="text-xs"
              >
                <option value="">{t.common.category}: {t.common.all}</option>
                {categories.map((c) => (
                  <option key={c.id} value={c.id}>{c.name[locale] || c.name.en}</option>
                ))}
              </Select>
            </div>
            <div className="xl:w-[185px]">
              <Select
                size="md"
                value={courseId}
                onChange={(e) => {
                  setCourseId(e.target.value);
                  setPage(1);
                }}
                className="text-xs"
              >
                <option value="">{t.common.course}: {t.common.all}</option>
                {allCourses
                  .filter((c) => !categoryId || c.categoryId === categoryId)
                  .map((c) => (
                    <option key={c.id} value={c.id}>{c.name[locale] || c.name.en}</option>
                  ))}
              </Select>
            </div>
            <div className="xl:w-[150px]">
              <Select
                size="md"
                value={statusFilter}
                onChange={(e) => {
                  setStatusFilter(e.target.value);
                  setPage(1);
                }}
                className="text-xs"
              >
                <option value="">{t.common.status}: {t.common.all}</option>
                <option value="ACTIVE">{t.common.active}</option>
                <option value="INACTIVE">{t.common.inactive}</option>
                <option value="ARCHIVED">{t.common.archived}</option>
              </Select>
            </div>
          </div>
        </div>

        {/* Table */}
        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead className="border-b border-[#E2E8F0] bg-[#F8FAFC] text-[#475569]">
              <tr>
                <SortableHeader label={t.admin.table.studentId} sortKey="code" sort={sort} onSort={handleSort} className="px-4 py-3" />
                <SortableHeader label={t.admin.table.studentName} sortKey="name" sort={sort} onSort={handleSort} className="px-4 py-3" />
                <SortableHeader label={t.admin.table.course} sortKey="course" sort={sort} onSort={handleSort} className="px-4 py-3" />
                <SortableHeader label={t.admin.table.batch} sortKey="batch" sort={sort} onSort={handleSort} className="px-4 py-3" />
                <SortableHeader label={t.admin.table.accountStatus} sortKey="status" sort={sort} onSort={handleSort} className="px-4 py-3" />
                <SortableHeader label={t.admin.table.feeStatus} sortKey="feeStatus" sort={sort} onSort={handleSort} className="px-4 py-3" />
                <th scope="col" className="px-4 py-3 font-semibold whitespace-nowrap text-right">{t.admin.table.actions}</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#E2E8F0]">
              {!loading &&
                items.map((st) => (
                  <tr key={st.id} className="hover:bg-[#F8FAFC] transition-colors">
                    <td className="px-4 py-3 font-bold text-[#0B1B5B] whitespace-nowrap">
                      {st.studentCode}
                    </td>
                    <td className="px-4 py-3">
                      <div className="flex items-center gap-3">
                        <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-gradient-to-br from-[#0B1B5B] to-[#1E3A8A] text-xs font-bold text-[#F4B400]">
                          {getInitials(st.fullName)}
                        </span>
                        <div className="min-w-0">
                          <p className="truncate font-bold text-[#0F172A]">{st.fullName}</p>
                          <p className="font-mono text-[11px] text-[#64748B]">{st.username}</p>
                        </div>
                      </div>
                    </td>
                    <td className="px-4 py-3 text-[#334155] whitespace-nowrap">
                      {st.courseName || t.common.notAssigned}
                    </td>
                    <td className="px-4 py-3 text-[#475569] whitespace-nowrap">
                      {st.batchName || "—"}
                    </td>
                    <td className="px-4 py-3 whitespace-nowrap">{statusBadge(st.status)}</td>
                    <td className="px-4 py-3 whitespace-nowrap">
                      <div className="flex flex-col gap-0.5">
                        {feeBadge(st.feeSummary.status)}
                        {st.feeSummary.totalFees > 0 && (
                          <span className="text-[10px] text-[#64748B]">
                            {formatCurrencyINR(st.feeSummary.paidFees, locale)} / {formatCurrencyINR(st.feeSummary.totalFees, locale)}
                          </span>
                        )}
                      </div>
                    </td>
                    <td className="px-4 py-3 text-right whitespace-nowrap">
                      <Link
                        href={`/admin/students/${st.id}`}
                        className="inline-flex min-h-[34px] items-center gap-1.5 rounded-lg border border-[#CBD5E1] bg-white px-3 text-xs font-semibold text-[#0B1B5B] hover:bg-[#E0E7FF]/50 svc-focus"
                      >
                        <Eye className="h-3.5 w-3.5" />
                        <span>{t.p2.students.viewProfile}</span>
                      </Link>
                    </td>
                  </tr>
                ))}
            </tbody>
          </table>
        </div>

        {loading && (
          <div className="p-8 text-center text-xs font-medium text-[#64748B]">
            {t.brand.loading}
          </div>
        )}

        {!loading && items.length === 0 && (
          <div className="p-6">
            <EmptyState
              icon={<Users className="h-5 w-5" />}
              title={t.admin.emptyStudentsTitle}
              description={t.p2.noRecords}
              action={
                <Button variant="primary" onClick={() => setCreateOpen(true)}>
                  <Plus className="h-4 w-4" />
                  <span>{t.p2.students.addStudent}</span>
                </Button>
              }
            />
          </div>
        )}

        {total > 0 && (
          <div className="flex items-center justify-between border-t border-[#E2E8F0] px-4 py-3 text-xs text-[#64748B]">
            <span>
              {t.p2.page} {page} {t.p2.of} {totalPages} ({total})
            </span>
            <div className="flex items-center gap-2">
              <Button
                variant="outline"
                size="sm"
                disabled={page <= 1}
                onClick={() => setPage((p) => Math.max(1, p - 1))}
              >
                <ChevronLeft className="h-4 w-4" />
                <span>{t.p2.previous}</span>
              </Button>
              <Button
                variant="outline"
                size="sm"
                disabled={page >= totalPages}
                onClick={() => setPage((p) => Math.min(totalPages, p + 1))}
              >
                <span>{t.p2.next}</span>
                <ChevronRight className="h-4 w-4" />
              </Button>
            </div>
          </div>
        )}
      </Card>

      {/* Create Student Modal */}
      <Modal
        open={createOpen}
        onClose={() => setCreateOpen(false)}
        title={t.p2.students.addStudent}
        subtitle={t.p2.students.autoGenerate}
        size="lg"
      >
        <form onSubmit={handleCreate} className="grid grid-cols-1 gap-3.5 sm:grid-cols-2">
          <div className="sm:col-span-2">
            <label className="mb-1 block text-xs font-semibold text-[#0F172A]">
              {t.student.fullName} *
            </label>
            <Input
              required
              value={form.fullName}
              onChange={(e) => setForm({ ...form, fullName: e.target.value })}
            />
          </div>
          <div>
            <label className="mb-1 block text-xs font-semibold text-[#0F172A]">
              {t.p2.students.username}
            </label>
            <Input
              placeholder={t.p2.students.autoGenerate}
              value={form.username}
              onChange={(e) => setForm({ ...form, username: e.target.value })}
            />
          </div>
          <div>
            <label className="mb-1 block text-xs font-semibold text-[#0F172A]">
              {t.p2.students.tempPassword}
            </label>
            <Input
              placeholder={t.p2.students.autoGenerate}
              value={form.password}
              onChange={(e) => setForm({ ...form, password: e.target.value })}
            />
          </div>
          <div>
            <label className="mb-1 block text-xs font-semibold text-[#0F172A]">
              {t.common.category}
            </label>
            <Select
              value={form.categoryId}
              onChange={(e) => {
                const nextCategoryId = e.target.value;
                const matchedCategory = categories.find((c) => c.id === nextCategoryId);
                const resolved = resolveFeeSelectionFromCourse(matchedCategory, undefined);
                setForm((prev) => ({
                  ...prev,
                  categoryId: nextCategoryId,
                  courseId: "",
                  batchId: "",
                  academicCategory: resolved?.academicCategory ?? "STANDARD",
                  classLabel: "",
                }));
              }}
              className="min-h-[44px] w-full rounded-xl border border-[#CBD5E1] bg-white px-3 text-sm svc-focus"
            >
              <option value="">{t.p2.selectOption}</option>
              {categories.map((c) => (
                <option key={c.id} value={c.id}>{c.name[locale] || c.name.en}</option>
              ))}
            </Select>
          </div>
          <div>
            <label className="mb-1 block text-xs font-semibold text-[#0F172A]">
              {t.common.course}
            </label>
            <Select
              value={form.courseId}
              onChange={(e) => {
                const nextCourseId = e.target.value;
                const matchedCourse = allCourses.find((c) => c.id === nextCourseId);
                const matchedCategory = categories.find(
                  (c) => c.id === (matchedCourse?.categoryId || form.categoryId)
                );
                const resolved = resolveFeeSelectionFromCourse(matchedCategory, matchedCourse);
                setForm((prev) => ({
                  ...prev,
                  courseId: nextCourseId,
                  batchId: "",
                  ...(resolved
                    ? {
                        academicCategory: resolved.academicCategory,
                        classLabel: resolved.classLabel,
                      }
                    : {}),
                }));
              }}
              className="min-h-[44px] w-full rounded-xl border border-[#CBD5E1] bg-white px-3 text-sm svc-focus"
            >
              <option value="">{t.p2.selectOption}</option>
              {filteredFormCourses.map((c) => (
                <option key={c.id} value={c.id}>{c.name[locale] || c.name.en}</option>
              ))}
            </Select>
          </div>
          <div>
            <label className="mb-1 block text-xs font-semibold text-[#0F172A]">
              {t.common.batch}
            </label>
            <Select
              value={form.batchId}
              onChange={(e) => setForm({ ...form, batchId: e.target.value })}
              className="min-h-[44px] w-full rounded-xl border border-[#CBD5E1] bg-white px-3 text-sm svc-focus"
            >
              <option value="">{t.p2.none}</option>
              {filteredFormBatches.map((b) => (
                <option key={b.id} value={b.id}>{b.name} ({b.academic_year})</option>
              ))}
            </Select>
          </div>
          {/* Official GOPIPURA Category / Class Fee Selection */}
          <div className="sm:col-span-2 rounded-2xl border border-[#0B1B5B]/15 bg-[#F8FAFC] p-3.5 space-y-3">
            <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
              <div>
                <label className="mb-1 block text-xs font-semibold text-[#0B1B5B]">
                  {t.installmentFees.academicYear}
                </label>
                <Input
                  value={form.academicYear}
                  onChange={(e) => setForm({ ...form, academicYear: e.target.value })}
                  placeholder="2026-27"
                />
              </div>
              <div>
                <label className="mb-1 block text-xs font-semibold text-[#0B1B5B]">
                  {t.installmentFees.academicCategory}
                </label>
                <Select
                  value={form.academicCategory}
                  onChange={(e) => {
                    const nextCat = e.target.value as AcademicCategory;
                    const nextClasses = getClassesForCategory(nextCat);
                    setForm({
                      ...form,
                      academicCategory: nextCat,
                      classLabel: nextClasses[0] ?? "",
                    });
                  }}
                  className="min-h-[44px] w-full rounded-xl border border-[#CBD5E1] bg-white px-3 text-xs font-semibold text-[#0F172A] svc-focus"
                >
                  <option value="STANDARD">{t.installmentFees.standardCategory}</option>
                  <option value="COLLEGE">{t.installmentFees.collegeCategory}</option>
                </Select>
              </div>
              <div>
                <label className="mb-1 block text-xs font-semibold text-[#0B1B5B]">
                  {t.installmentFees.classLabel}
                </label>
                <Select
                  value={form.classLabel}
                  onChange={(e) => setForm({ ...form, classLabel: e.target.value })}
                  className="min-h-[44px] w-full rounded-xl border border-[#CBD5E1] bg-white px-3 text-xs font-semibold text-[#0F172A] svc-focus"
                >
                  <option value="">{t.p2.selectOption}</option>
                  {classOptions.map((cls) => (
                    <option key={cls} value={cls}>
                      {cls}
                    </option>
                  ))}
                </Select>
              </div>
            </div>

            {feeCatalogError && (
              <div className="flex items-start gap-2 rounded-xl border border-[#DC2626]/30 bg-[#FEF2F2] p-2.5 text-xs text-[#991B1B]">
                <AlertCircle className="h-4 w-4 shrink-0 mt-0.5" />
                <span>{feeCatalogError}</span>
              </div>
            )}

            {form.classLabel && !feeCatalogError && !selectedFeePreview && (
              <div className="flex items-start gap-2 rounded-xl border border-[#DC2626]/30 bg-[#FEF2F2] p-2.5 text-xs text-[#991B1B]">
                <AlertCircle className="h-4 w-4 shrink-0 mt-0.5" />
                <span>{t.installmentFees.feeMissingError}</span>
              </div>
            )}

            {selectedFeePreview && (
              <div className="rounded-xl border border-[#F4B400]/50 bg-gradient-to-br from-[#FFFBEB] to-white p-3 space-y-2">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <span className="inline-flex items-center gap-1.5 text-xs font-extrabold text-[#0B1B5B]">
                    <Sparkles className="h-3.5 w-3.5 text-[#D97706]" />
                    <span>{t.installmentFees.feePreviewTitle}</span>
                  </span>
                  <span className="text-[11px] font-semibold text-[#64748B]">
                    {selectedFeePreview.branch} • {selectedFeePreview.academicYear}
                  </span>
                </div>
                <div className="grid grid-cols-2 gap-2 sm:grid-cols-4 text-xs">
                  <div className="rounded-lg bg-white border border-[#E2E8F0] p-2">
                    <p className="text-[10px] text-[#64748B]">{t.installmentFees.firstInstallment}</p>
                    <p className="font-extrabold text-[#0B1B5B] tabular-nums">
                      {formatCurrencyINR(selectedFeePreview.firstInstallmentAmount, locale)}
                    </p>
                  </div>
                  <div className="rounded-lg bg-white border border-[#E2E8F0] p-2">
                    <p className="text-[10px] text-[#64748B]">{t.installmentFees.secondInstallment}</p>
                    <p className="font-extrabold text-[#0B1B5B] tabular-nums">
                      {formatCurrencyINR(selectedFeePreview.secondInstallmentAmount, locale)}
                    </p>
                  </div>
                  <div className="rounded-lg bg-white border border-[#E2E8F0] p-2">
                    <p className="text-[10px] text-[#64748B]">{t.installmentFees.normalTotal}</p>
                    <p className="font-extrabold text-[#0F172A] tabular-nums">
                      {formatCurrencyINR(selectedFeePreview.totalAmount, locale)}
                    </p>
                  </div>
                  <div className="rounded-lg bg-[#ECFDF5] border border-[#059669]/30 p-2">
                    <p className="text-[10px] text-[#065F46]">{t.installmentFees.discountedFullFee}</p>
                    <p className="font-extrabold text-[#047857] tabular-nums">
                      {formatCurrencyINR(selectedFeePreview.fullPaymentAmount, locale)}
                    </p>
                  </div>
                </div>
                <p className="text-[11px] text-[#64748B]">{t.installmentFees.feePreviewHint}</p>
              </div>
            )}
          </div>

          {!form.classLabel && (
            <div>
              <label className="mb-1 block text-xs font-semibold text-[#0F172A]">
                {t.p2.students.initialFees}
              </label>
              <Input
                type="number"
                min={0}
                value={form.totalFees}
                onChange={(e) => setForm({ ...form, totalFees: e.target.value })}
                placeholder="0"
              />
            </div>
          )}
          <div>
            <label className="mb-1 block text-xs font-semibold text-[#0F172A]">
              {t.student.phone}
            </label>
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
            <label className="mb-1 block text-xs font-semibold text-[#0F172A]">
              {t.student.email}
            </label>
            <Input
              type="email"
              value={form.email}
              onChange={(e) => setForm({ ...form, email: e.target.value })}
            />
          </div>
          <div>
            <label className="mb-1 block text-xs font-semibold text-[#0F172A]">
              {t.p2.students.guardianName}
            </label>
            <Input
              value={form.guardianName}
              onChange={(e) => setForm({ ...form, guardianName: e.target.value })}
            />
          </div>
          <div>
            <label className="mb-1 block text-xs font-semibold text-[#0F172A]">
              {t.p2.students.guardianPhone}
            </label>
            <Input
              type="tel"
              inputMode="numeric"
              pattern="[0-9]*"
              maxLength={10}
              placeholder="10-digit mobile number"
              value={form.guardianPhone}
              onChange={(e) => setForm({ ...form, guardianPhone: sanitizePhoneDigits(e.target.value) })}
            />
          </div>

          {/* Additional Admission Details (All 8 Official Admission Fields Covered) */}
          <div className="sm:col-span-2 rounded-2xl border border-[#E2E8F0] bg-[#F8FAFC] p-3.5 space-y-3">
            <p className="text-xs font-extrabold uppercase tracking-wide text-[#0B1B5B]">
              {t.admission.admissionDetailsSection}
            </p>
            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
              <div className="sm:col-span-2">
                <label className="mb-1 block text-xs font-semibold text-[#0F172A]">
                  {t.admission.address}
                </label>
                <Input
                  value={form.address}
                  onChange={(e) => setForm({ ...form, address: e.target.value })}
                />
              </div>
              <div>
                <label className="mb-1 block text-xs font-semibold text-[#0F172A]">
                  {t.admission.schoolName}
                </label>
                <Input
                  value={form.schoolName}
                  onChange={(e) => setForm({ ...form, schoolName: e.target.value })}
                />
              </div>
              <div>
                <label className="mb-1 block text-xs font-semibold text-[#0F172A]">
                  {t.admission.schoolTime}
                </label>
                <Input
                  placeholder="e.g., 7:30 AM – 12:30 PM"
                  value={form.schoolTime}
                  onChange={(e) => setForm({ ...form, schoolTime: e.target.value })}
                />
              </div>
              <div>
                <label className="mb-1 block text-xs font-semibold text-[#0F172A]">
                  {t.admission.lastExamPercentage}
                </label>
                <Input
                  type="text"
                  inputMode="decimal"
                  maxLength={6}
                  placeholder="0 – 100 (e.g., 85.50)"
                  value={form.lastExamPercentage}
                  onChange={(e) =>
                    setForm({ ...form, lastExamPercentage: sanitizePercentageInput(e.target.value) })
                  }
                />
              </div>
              <div>
                <label className="mb-1 block text-xs font-semibold text-[#0F172A]">
                  {t.admission.parentOccupation}
                </label>
                <Input
                  value={form.parentOccupation}
                  onChange={(e) => setForm({ ...form, parentOccupation: e.target.value })}
                />
              </div>
            </div>
          </div>
          <div className="sm:col-span-2 flex justify-end gap-2 pt-3 border-t border-[#E2E8F0]">
            <Button type="button" variant="outline" onClick={() => setCreateOpen(false)}>
              {t.p2.cancel}
            </Button>
            <Button
              type="submit"
              variant="gold"
              loading={saving}
              disabled={Boolean(form.classLabel && !selectedFeePreview)}
            >
              {t.p2.create}
            </Button>
          </div>
        </form>
      </Modal>

      {/* One-time Credentials Reveal Modal */}
      <Modal
        open={Boolean(createdCreds)}
        onClose={() => setCreatedCreds(null)}
        title={t.p2.students.credentialsTitle}
        subtitle={t.p2.students.credentialsWarning}
        size="sm"
      >
        {createdCreds && (
          <div className="space-y-4">
            <div className="rounded-xl border border-[#FDE68A] bg-[#FFFBEB] p-4 space-y-2 text-sm">
              <div className="flex justify-between gap-2">
                <span className="text-[#92400E]">{t.student.studentId}:</span>
                <span className="font-mono font-bold text-[#0B1B5B]">{createdCreds.studentCode}</span>
              </div>
              <div className="flex justify-between gap-2">
                <span className="text-[#92400E]">{t.p2.students.username}:</span>
                <span className="font-mono font-bold text-[#0B1B5B]">{createdCreds.username}</span>
              </div>
              <div className="flex justify-between gap-2">
                <span className="text-[#92400E]">{t.p2.students.tempPassword}:</span>
                <span className="font-mono font-bold text-[#0B1B5B]">{createdCreds.temporaryPassword}</span>
              </div>
            </div>
            <div className="flex justify-end gap-2">
              <Button variant="primary" onClick={copyCreds}>
                {copied ? <Check className="h-4 w-4" /> : <Copy className="h-4 w-4" />}
                <span>{copied ? t.common.success : "Copy"}</span>
              </Button>
              <Button variant="outline" onClick={() => setCreatedCreds(null)}>
                {t.common.close}
              </Button>
            </div>
          </div>
        )}
      </Modal>

      {/* Admin/Owner-Only Temporary Credentials Sheet */}
      <Modal
        open={credsOpen}
        onClose={() => setCredsOpen(false)}
        title="Temporary Student Credentials (2026–27)"
        subtitle="Admin / Owner Only — Distribute privately and securely"
        size="lg"
      >
        <div className="space-y-4">
          <div className="rounded-xl border border-[#F59E0B]/40 bg-[#FFFBEB] p-3 text-xs text-[#92400E] leading-relaxed">
            <strong>Security Warning:</strong>{" "}
            {credsWarning ||
              "These are temporary passwords. Students can sign in normally and are encouraged to change their password through Student Settings → Change Password. Entries disappear automatically once changed."}
          </div>

          {credsError && (
            <div className="rounded-xl border border-[#FECACA] bg-[#FEF2F2] p-3 text-xs font-medium text-[#991B1B]">
              {credsError}
            </div>
          )}

          {credsLoading ? (
            <div className="py-8 text-center text-xs text-[#64748B]">{t.brand.loading}</div>
          ) : tempCredsList.length === 0 ? (
            <div className="py-8 text-center text-xs text-[#64748B]">
              No pending temporary credentials remain — all students have changed their passwords or no matching accounts exist.
            </div>
          ) : (
            <>
              <div className="flex flex-wrap items-center justify-between gap-2">
                <Badge variant="warning">{tempCredsList.length} still using temporary password</Badge>
                <div className="flex items-center gap-2">
                  <Button type="button" variant="outline" size="sm" onClick={() => window.print()}>
                    <Printer className="h-3.5 w-3.5" aria-hidden="true" />
                    <span>Print Sheet</span>
                  </Button>
                  <a
                    href="/api/admin/students/temp-credentials?format=csv"
                    className="inline-flex min-h-[36px] items-center gap-1.5 rounded-lg bg-[#0B1B5B] px-3 text-xs font-semibold text-white hover:bg-[#1E3A8A] svc-focus"
                  >
                    <Download className="h-3.5 w-3.5" aria-hidden="true" />
                    <span>Download CSV</span>
                  </a>
                </div>
              </div>

              <div className="max-h-[50vh] overflow-auto rounded-xl border border-[#E2E8F0]">
                <table className="w-full text-left text-xs">
                  <thead className="sticky top-0 border-b border-[#E2E8F0] bg-[#F8FAFC] text-[#475569]">
                    <tr>
                      <th className="px-3 py-2.5 font-semibold whitespace-nowrap">Student ID</th>
                      <th className="px-3 py-2.5 font-semibold whitespace-nowrap">Student Name</th>
                      <th className="px-3 py-2.5 font-semibold whitespace-nowrap">Standard</th>
                      <th className="px-3 py-2.5 font-semibold whitespace-nowrap">Temp Password</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[#E2E8F0] bg-white">
                    {tempCredsList.map((row) => (
                      <tr key={row.studentCode}>
                        <td className="px-3 py-2 font-mono font-bold text-[#0B1B5B] whitespace-nowrap">
                          {row.studentCode}
                        </td>
                        <td className="px-3 py-2 font-medium text-[#0F172A]">{row.fullName}</td>
                        <td className="px-3 py-2 text-[#475569] whitespace-nowrap">{row.standard}</td>
                        <td className="px-3 py-2 font-mono font-semibold text-[#B45309] whitespace-nowrap">
                          {row.temporaryPassword}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </>
          )}
        </div>
      </Modal>
    </div>
  );
}
