"use client";

import React, { useCallback, useEffect, useMemo, useState } from "react";
import {
  Plus,
  Trash2,
  Pencil,
  Clock,
  AlertTriangle,
  CheckCircle2,
  Table2,
  Users,
  CalendarDays,
  BookOpen,
} from "lucide-react";
import type { EducationCategoryItem } from "@/lib/types";
import { cn } from "@/lib/utils";
import { useI18n } from "@/components/providers/I18nProvider";
import { useToast } from "@/components/ui/ToastProvider";
import {
  DAY_LABELS,
  SESSION_LABELS,
  WEEKDAY_NUMBERS,
  formatTimeRange,
  getSessionBadgeVariant,
  getTimetableSubjectLabel,
  isSchoolStd1To7,
  isSchoolStd8To12,
  type TimetableEntry,
  type TimetableSessionType,
  type TimetableSessionWindow,
} from "@/lib/timetable";
import { Badge, Button, Card, EmptyState, Input, PageHeader } from "@/components/ui/primitives";
import { Modal } from "@/components/ui/Modal";
import { Select } from "@/components/ui/Select";
import { TimetableSessionWindowsBar } from "@/components/shared/TimetableDisplay";

type AdminViewMode = "matrix1to7" | "matrix8to12" | "weekly" | "teacher";

interface TeacherOption {
  id: string;
  full_name: string;
  username: string;
}

const EMPTY_FORM = {
  courseId: "",
  batchId: "",
  subjectId: "",
  weekday: 1,
  startTime: "",
  endTime: "",
  teacherUserId: "",
  teacherName: "",
  room: "",
  sessionType: "GENERAL" as TimetableSessionType,
  academicYear: "2026-27",
  displayLabelEn: "",
  displayLabelGu: "",
  displayLabelHi: "",
  originalLabelGu: "",
  printedTimeNote: "",
  needsVerification: false,
  verificationNote: "",
  notes: "",
  isPublished: true,
  isActive: true,
};

export function AdminTimetableView({ isOwner = false }: { isOwner?: boolean }) {
  const { t, locale } = useI18n();
  const { notify } = useToast();

  const [items, setItems] = useState<TimetableEntry[]>([]);
  const [windows, setWindows] = useState<TimetableSessionWindow[]>([]);
  const [teachers, setTeachers] = useState<TeacherOption[]>([]);
  const [enhancedSchema, setEnhancedSchema] = useState(true);
  const [categories, setCategories] = useState<EducationCategoryItem[]>([]);
  const [subjects, setSubjects] = useState<{ id: string; course_id: string; name_en: string }[]>([]);
  const [batches, setBatches] = useState<{ id: string; course_id: string; name: string }[]>([]);

  const [viewMode, setViewMode] = useState<AdminViewMode>("weekly");
  const [filterCourseId, setFilterCourseId] = useState("");
  const [filterTeacherId, setFilterTeacherId] = useState("");
  const [filterYear, setFilterYear] = useState("2026-27");
  const [onlyUnverified, setOnlyUnverified] = useState(false);

  const [open, setOpen] = useState(false);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [form, setForm] = useState(EMPTY_FORM);
  const [saving, setSaving] = useState(false);
  const [bulkBusy, setBulkBusy] = useState(false);

  const load = useCallback(async () => {
    const params = new URLSearchParams();
    if (filterCourseId) params.set("courseId", filterCourseId);
    if (filterYear) params.set("academicYear", filterYear);
    if (filterTeacherId) params.set("teacherUserId", filterTeacherId);
    if (onlyUnverified) params.set("needsVerification", "true");

    const [ttRes, catRes] = await Promise.all([
      fetch(`/api/admin/timetable?${params.toString()}`),
      fetch("/api/admin/catalog"),
    ]);
    if (ttRes.ok) {
      const d = await ttRes.json();
      setItems(d.items ?? []);
      setWindows(d.windows ?? []);
      setTeachers(d.teachers ?? []);
      setEnhancedSchema(d.enhancedSchema !== false);
    }
    if (catRes.ok) {
      const c = await catRes.json();
      setCategories(c.categories ?? []);
      setSubjects(c.subjects ?? []);
      setBatches(c.batches ?? []);
    }
  }, [filterCourseId, filterYear, filterTeacherId, onlyUnverified]);

  useEffect(() => {
    void load();
  }, [load]);

  const allCourses = useMemo(() => categories.flatMap((c) => c.courses), [categories]);
  const std1to7Courses = useMemo(
    () => allCourses.filter((c) => isSchoolStd1To7(c.code, c.id)),
    [allCourses]
  );
  const std8to12Courses = useMemo(
    () => allCourses.filter((c) => isSchoolStd8To12(c.code, c.id)),
    [allCourses]
  );

  const unverifiedCount = useMemo(
    () => items.filter((i) => i.needs_verification).length,
    [items]
  );
  const publishedCount = useMemo(
    () => items.filter((i) => i.is_published === 1).length,
    [items]
  );

  function openCreate() {
    setEditingId(null);
    setForm({ ...EMPTY_FORM, academicYear: filterYear || "2026-27", courseId: filterCourseId || "" });
    setOpen(true);
  }

  function openEdit(row: TimetableEntry) {
    setEditingId(row.id);
    setForm({
      courseId: row.course_id,
      batchId: row.batch_id ?? "",
      subjectId: row.subject_id ?? "",
      weekday: row.weekday,
      startTime: row.start_time ?? "",
      endTime: row.end_time ?? "",
      teacherUserId: row.teacher_user_id ?? "",
      teacherName: row.teacher_name ?? "",
      room: row.room ?? "",
      sessionType: row.session_type,
      academicYear: row.academic_year || "2026-27",
      displayLabelEn: row.display_label_en ?? "",
      displayLabelGu: row.display_label_gu ?? "",
      displayLabelHi: row.display_label_hi ?? "",
      originalLabelGu: row.original_label_gu ?? "",
      printedTimeNote: row.printed_time_note ?? "",
      needsVerification: row.needs_verification,
      verificationNote: row.verification_note ?? "",
      notes: row.notes ?? "",
      isPublished: row.is_published === 1,
      isActive: row.is_active,
    });
    setOpen(true);
  }

  async function handleSave(e: React.FormEvent) {
    e.preventDefault();
    setSaving(true);
    try {
      const url = editingId ? `/api/admin/timetable/${editingId}` : "/api/admin/timetable";
      const method = editingId ? "PATCH" : "POST";
      const res = await fetch(url, {
        method,
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(form),
      });
      const d = await res.json().catch(() => ({}));
      if (res.status === 409) {
        const msg =
          d.error === "teacherConflict"
            ? "Teacher double-booking conflict detected for this day and time."
            : d.error === "roomConflict"
            ? "Room conflict detected for this day and time."
            : t.p2.timetable.conflictError;
        notify(msg, "error");
        return;
      }
      if (!res.ok) {
        notify(
          d.error === "migration0011Required"
            ? "Run migration 0011 in Supabase first to use Sunday, blank timings, or custom labels."
            : t.p2.actionFailed,
          "error"
        );
        return;
      }
      setOpen(false);
      notify(editingId ? t.p2.updatedSuccess : t.p2.createdSuccess, "success");
      void load();
    } finally {
      setSaving(false);
    }
  }

  async function quickToggle(row: TimetableEntry, patch: Record<string, boolean>) {
    const res = await fetch(`/api/admin/timetable/${row.id}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(patch),
    });
    if (res.ok) void load();
  }

  async function handleDelete(id: string) {
    if (!window.confirm(t.p2.confirmDeleteBody)) return;
    const res = await fetch(`/api/admin/timetable/${id}`, { method: "DELETE" });
    if (res.ok) {
      notify(t.p2.deletedSuccess, "success");
      void load();
    }
  }

  async function handleBulkPublish(
    scope: "ALL" | "STD_1_7" | "STD_8_12" | "COURSE",
    publish: boolean
  ) {
    const label =
      scope === "STD_1_7"
        ? "Standards 1–7"
        : scope === "STD_8_12"
        ? "Standards 8–12"
        : scope === "COURSE"
        ? "the selected standard"
        : "ALL timetable entries";
    const verb = publish ? "publish" : "unpublish (move to Draft)";
    if (!window.confirm(`Are you sure you want to ${verb} ${label} for ${filterYear || "2026-27"}?`)) {
      return;
    }
    setBulkBusy(true);
    try {
      const res = await fetch("/api/admin/timetable/bulk", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          scope,
          publish,
          academicYear: filterYear || "2026-27",
          courseId: scope === "COURSE" ? filterCourseId : undefined,
        }),
      });
      const d = (await res.json().catch(() => ({}))) as { ok?: boolean; updatedCount?: number };
      if (!res.ok || !d.ok) {
        notify(t.p2.actionFailed, "error");
        return;
      }
      notify(
        `${publish ? "Published" : "Unpublished"} ${d.updatedCount ?? 0} timetable entries.`,
        "success"
      );
      void load();
    } finally {
      setBulkBusy(false);
    }
  }

  const tabs: { id: AdminViewMode; label: string; icon: React.ComponentType<{ className?: string }> }[] = [
    { id: "weekly", label: "Weekly List", icon: CalendarDays },
    { id: "matrix1to7", label: "Std 1–7 Matrix", icon: Table2 },
    { id: "matrix8to12", label: "Std 8–12 Matrix", icon: BookOpen },
    { id: "teacher", label: "Teacher View", icon: Users },
  ];

  const groupedByTeacher = useMemo(() => {
    const map = new Map<string, TimetableEntry[]>();
    for (const e of items) {
      const key = e.teacher_name || "Unassigned";
      const list = map.get(key) ?? [];
      list.push(e);
      map.set(key, list);
    }
    return [...map.entries()].sort((a, b) => a[0].localeCompare(b[0]));
  }, [items]);

  return (
    <div className="space-y-5">
      <PageHeader
        title={t.admin.timetableTitle}
        subtitle={
          isOwner
            ? "Executive timetable overview, conflict checks, verification status, and academic year management."
            : t.admin.timetableSubtitle
        }
        action={
          <Button variant="gold" onClick={openCreate}>
            <Plus className="h-4 w-4" aria-hidden="true" />
            <span>{t.p2.timetable.addEntry}</span>
          </Button>
        }
      />

      {!enhancedSchema && (
        <div className="flex items-start gap-3 rounded-2xl border border-[#FDE68A] bg-[#FFFBEB] p-4 text-xs text-[#78350F]">
          <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0 text-[#D97706]" aria-hidden="true" />
          <div>
            <p className="font-bold text-[#92400E]">Migration 0011 Pending</p>
            <p className="mt-0.5 leading-relaxed">
              Run <code>supabase/migrations/0011_timetable_enhancement.sql</code> in Supabase SQL Editor to enable Sunday (day 7), session windows, custom Gujarati abbreviations, teacher double-booking checks, and verification flags.
            </p>
          </div>
        </div>
      )}

      {/* Summary Strip */}
      <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
        <Card className="p-4 text-center">
          <p className="text-[11px] font-bold uppercase tracking-wide text-[#64748B]">Total Slots</p>
          <p className="mt-1 text-2xl font-black text-[#0B1B5B] tabular-nums">{items.length}</p>
        </Card>
        <Card className="p-4 text-center">
          <p className="text-[11px] font-bold uppercase tracking-wide text-[#065F46]">Published</p>
          <p className="mt-1 text-2xl font-black text-[#047857] tabular-nums">{publishedCount}</p>
        </Card>
        <Card className="p-4 text-center">
          <p className="text-[11px] font-bold uppercase tracking-wide text-[#92400E]">Needs Verify</p>
          <p className="mt-1 text-2xl font-black text-[#B45309] tabular-nums">{unverifiedCount}</p>
        </Card>
        <Card className="p-4 text-center">
          <p className="text-[11px] font-bold uppercase tracking-wide text-[#5B21B6]">Active Teachers</p>
          <p className="mt-1 text-2xl font-black text-[#6D28D9] tabular-nums">{teachers.length}</p>
        </Card>
      </div>

      {/* Reference Session Windows */}
      <TimetableSessionWindowsBar windows={windows} />

      {/* View Mode Switcher & Filters */}
      <Card className="space-y-4">
        <div className="flex flex-wrap items-center justify-center gap-2">
          {tabs.map((tab) => {
            const Icon = tab.icon;
            const active = viewMode === tab.id;
            return (
              <button
                key={tab.id}
                type="button"
                onClick={() => setViewMode(tab.id)}
                className={cn(
                  "inline-flex min-h-[38px] items-center gap-1.5 rounded-full border px-4 text-xs font-bold transition-all cursor-pointer svc-focus",
                  active
                    ? "border-[#0B1B5B] bg-[#0B1B5B] text-white shadow-xs"
                    : "border-[#E2E8F0] bg-[#F8FAFC] text-[#475569] hover:border-[#0B1B5B]/30 hover:text-[#0B1B5B]"
                )}
              >
                <Icon className="h-3.5 w-3.5" aria-hidden="true" />
                <span>{tab.label}</span>
              </button>
            );
          })}
        </div>

        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-4">
          <Select value={filterYear} onChange={(e) => setFilterYear(e.target.value)}>
            <option value="2026-27">2026-27</option>
            <option value="2025-26">2025-26</option>
            <option value="">All Academic Years</option>
          </Select>
          <Select value={filterCourseId} onChange={(e) => setFilterCourseId(e.target.value)}>
            <option value="">All Standards / Courses</option>
            {allCourses.map((c) => (
              <option key={c.id} value={c.id}>
                {c.name[locale] || c.name.en}
              </option>
            ))}
          </Select>
          <Select value={filterTeacherId} onChange={(e) => setFilterTeacherId(e.target.value)}>
            <option value="">All Teachers</option>
            {teachers.map((te) => (
              <option key={te.id} value={te.id}>
                {te.full_name} (@{te.username})
              </option>
            ))}
          </Select>
          <button
            type="button"
            onClick={() => setOnlyUnverified((p) => !p)}
            className={cn(
              "inline-flex min-h-[44px] items-center justify-center gap-2 rounded-xl border px-3 text-xs font-bold transition-colors cursor-pointer",
              onlyUnverified
                ? "border-[#F4B400] bg-[#FFFBEB] text-[#92400E]"
                : "border-[#CBD5E1] bg-white text-[#475569] hover:border-[#0B1B5B]/30"
            )}
          >
            <AlertTriangle className="h-4 w-4 text-[#D97706]" aria-hidden="true" />
            <span>{onlyUnverified ? "Showing Pending Verify" : "Filter Needs Verify"}</span>
          </button>
        </div>

        {/* Bulk Publish / Group Controls */}
        <div className="flex flex-wrap items-center justify-center gap-2 border-t border-[#E2E8F0] pt-3">
          <Button
            type="button"
            size="sm"
            variant="gold"
            loading={bulkBusy}
            onClick={() => void handleBulkPublish("ALL", true)}
          >
            <CheckCircle2 className="h-3.5 w-3.5" aria-hidden="true" />
            <span>Publish All</span>
          </Button>
          <Button
            type="button"
            size="sm"
            variant="secondary"
            loading={bulkBusy}
            onClick={() => void handleBulkPublish("STD_1_7", true)}
          >
            Publish Std 1–7
          </Button>
          <Button
            type="button"
            size="sm"
            variant="secondary"
            loading={bulkBusy}
            onClick={() => void handleBulkPublish("STD_8_12", true)}
          >
            Publish Std 8–12
          </Button>
          {filterCourseId && (
            <Button
              type="button"
              size="sm"
              variant="outline"
              loading={bulkBusy}
              onClick={() => void handleBulkPublish("COURSE", true)}
            >
              Publish Selected Std
            </Button>
          )}
          <Button
            type="button"
            size="sm"
            variant="outline"
            loading={bulkBusy}
            onClick={() => void handleBulkPublish("ALL", false)}
          >
            Unpublish All
          </Button>
        </div>
      </Card>

      {/* Main Content View */}
      {items.length === 0 ? (
        <EmptyState
          icon={<Clock className="h-6 w-6" />}
          title={t.student.noTimetableTitle}
          description={
            enhancedSchema
              ? "Add timetable entries manually or run the draft Gujarati seed SQL (supabase/seeds/0011_seed_gujarati_timetables.sql) for review."
              : t.p2.noRecords
          }
        />
      ) : viewMode === "matrix1to7" ? (
        <Card className="overflow-hidden p-0">
          <div className="svc-scrollbar-light overflow-x-auto">
            <table className="w-full min-w-[780px] border-collapse text-xs">
              <thead>
                <tr className="bg-svc-gradient text-white">
                  <th className="sticky left-0 z-10 bg-[#0B1B5B] px-3 py-3 text-left font-bold border-r border-white/10">
                    Std
                  </th>
                  {WEEKDAY_NUMBERS.map((d) => (
                    <th key={d} className="px-3 py-3 text-center font-bold border-r border-white/10 last:border-r-0">
                      {DAY_LABELS[locale][d].short}
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody className="divide-y divide-[#E2E8F0]">
                {std1to7Courses.map((course) => (
                  <tr key={course.id} className="hover:bg-[#F8FAFC]">
                    <td className="sticky left-0 z-10 border-r border-[#E2E8F0] bg-[#F8FAFC] px-3 py-3 font-extrabold text-[#0B1B5B] whitespace-nowrap">
                      {course.name[locale] || course.name.en}
                    </td>
                    {WEEKDAY_NUMBERS.map((d) => {
                      const cells = items.filter((i) => i.course_id === course.id && i.weekday === d);
                      return (
                        <td key={d} className="border-r border-[#E2E8F0] px-2.5 py-2.5 align-top last:border-r-0">
                          {cells.length === 0 ? (
                            <span className="text-[#CBD5E1]">—</span>
                          ) : (
                            <div className="space-y-1.5">
                              {cells.map((c) => (
                                <button
                                  key={c.id}
                                  type="button"
                                  onClick={() => openEdit(c)}
                                  className={cn(
                                    "w-full rounded-lg border px-2 py-1.5 text-left transition-colors cursor-pointer",
                                    c.needs_verification
                                      ? "border-[#FDE68A] bg-[#FFFBEB] text-[#92400E]"
                                      : "border-[#E2E8F0] bg-white hover:border-[#0B1B5B]/40"
                                  )}
                                >
                                  <span className="block font-bold leading-tight">
                                    {getTimetableSubjectLabel(c, locale)}
                                  </span>
                                  {c.start_time && c.end_time && (
                                    <span className="block text-[10px] text-[#64748B] tabular-nums">
                                      {formatTimeRange(c.start_time, c.end_time, "")}
                                    </span>
                                  )}
                                </button>
                              ))}
                            </div>
                          )}
                        </td>
                      );
                    })}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </Card>
      ) : viewMode === "matrix8to12" ? (
        <Card className="overflow-hidden p-0">
          <div className="svc-scrollbar-light overflow-x-auto">
            <table className="w-full min-w-[780px] border-collapse text-xs">
              <thead>
                <tr className="bg-svc-gradient text-white">
                  <th className="sticky left-0 z-10 bg-[#0B1B5B] px-3 py-3 text-left font-bold border-r border-white/10">
                    Day
                  </th>
                  {std8to12Courses.map((course) => (
                    <th key={course.id} className="px-3 py-3 text-center font-bold border-r border-white/10 last:border-r-0">
                      {course.name[locale] || course.name.en}
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody className="divide-y divide-[#E2E8F0]">
                {WEEKDAY_NUMBERS.map((d) => (
                  <tr key={d} className={d >= 6 ? "bg-[#FFFBEB]/40" : "bg-white"}>
                    <td className="sticky left-0 z-10 border-r border-[#E2E8F0] bg-inherit px-3 py-3 font-extrabold text-[#0B1B5B] whitespace-nowrap">
                      {DAY_LABELS[locale][d].full}
                    </td>
                    {std8to12Courses.map((course) => {
                      const cells = items.filter((i) => i.course_id === course.id && i.weekday === d);
                      return (
                        <td key={course.id} className="border-r border-[#E2E8F0] px-2.5 py-2.5 align-top last:border-r-0">
                          {cells.length === 0 ? (
                            <span className="text-[#CBD5E1]">—</span>
                          ) : (
                            <div className="space-y-1.5">
                              {cells.map((c) => (
                                <button
                                  key={c.id}
                                  type="button"
                                  onClick={() => openEdit(c)}
                                  className={cn(
                                    "w-full rounded-lg border px-2 py-1.5 text-left transition-colors cursor-pointer space-y-0.5",
                                    c.needs_verification
                                      ? "border-[#FDE68A] bg-[#FFFBEB] text-[#92400E]"
                                      : "border-[#E2E8F0] bg-white hover:border-[#0B1B5B]/40"
                                  )}
                                >
                                  <span className="block font-bold leading-tight">
                                    {getTimetableSubjectLabel(c, locale)}
                                  </span>
                                  <span className="block text-[10px] text-[#64748B] tabular-nums">
                                    {formatTimeRange(c.start_time, c.end_time, c.printed_time_note || "Timing Pending")}
                                  </span>
                                </button>
                              ))}
                            </div>
                          )}
                        </td>
                      );
                    })}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </Card>
      ) : viewMode === "teacher" ? (
        <div className="space-y-4">
          {groupedByTeacher.map(([teacherName, rows]) => (
            <Card key={teacherName} className="space-y-3">
              <div className="flex items-center justify-between gap-2 border-b border-[#E2E8F0] pb-2.5">
                <h3 className="text-sm font-extrabold text-[#0B1B5B]">{teacherName}</h3>
                <Badge variant="indigo">{rows.length} Classes</Badge>
              </div>
              <div className="grid grid-cols-1 gap-2 sm:grid-cols-2 lg:grid-cols-3">
                {rows.map((r) => (
                  <button
                    key={r.id}
                    type="button"
                    onClick={() => openEdit(r)}
                    className="rounded-xl border border-[#E2E8F0] bg-[#F8FAFC] p-3 text-left transition-colors hover:border-[#0B1B5B]/35 cursor-pointer space-y-1"
                  >
                    <div className="flex items-center justify-between gap-2">
                      <Badge variant="indigo">{DAY_LABELS[locale][r.weekday]?.short}</Badge>
                      <span className="text-[11px] font-bold text-[#92400E] tabular-nums">
                        {formatTimeRange(r.start_time, r.end_time, "Pending")}
                      </span>
                    </div>
                    <p className="text-xs font-extrabold text-[#0B1B5B]">
                      {getTimetableSubjectLabel(r, locale)}
                    </p>
                    <p className="text-[11px] text-[#64748B]">
                      {r.course_en}{r.room ? ` • ${r.room}` : ""}
                    </p>
                  </button>
                ))}
              </div>
            </Card>
          ))}
        </div>
      ) : (
        <Card className="p-0 overflow-hidden">
          <div className="svc-scrollbar-light overflow-x-auto">
            <table className="w-full min-w-[780px] text-left text-xs">
              <thead className="border-b border-[#E2E8F0] bg-[#F8FAFC] text-[#475569]">
                <tr>
                  <th className="px-4 py-3 font-bold">{t.p2.timetable.weekday}</th>
                  <th className="px-4 py-3 font-bold">{t.common.time}</th>
                  <th className="px-4 py-3 font-bold">{t.p2.timetable.subject}</th>
                  <th className="px-4 py-3 font-bold">{t.common.course}</th>
                  <th className="px-4 py-3 font-bold">{t.p2.timetable.teacher}</th>
                  <th className="px-4 py-3 font-bold">{t.common.status}</th>
                  <th className="px-4 py-3 font-bold text-right">{t.common.actions}</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#E2E8F0]">
                {items.map((r) => (
                  <tr key={r.id} className={r.needs_verification ? "bg-[#FFFBEB]/40" : ""}>
                    <td className="px-4 py-3 font-semibold whitespace-nowrap">
                      <div className="flex flex-col gap-1">
                        <span>{DAY_LABELS[locale][r.weekday]?.full ?? r.weekday}</span>
                        <Badge variant={getSessionBadgeVariant(r.session_type)}>
                          {SESSION_LABELS[locale][r.session_type]}
                        </Badge>
                      </div>
                    </td>
                    <td className="px-4 py-3 whitespace-nowrap tabular-nums">
                      {formatTimeRange(r.start_time, r.end_time, r.printed_time_note || "Pending")}
                    </td>
                    <td className="px-4 py-3">
                      <p className="font-bold text-[#0B1B5B]">{getTimetableSubjectLabel(r, locale)}</p>
                      {r.original_label_gu && locale === "en" && (
                        <p className="text-[11px] text-[#64748B]">{r.original_label_gu}</p>
                      )}
                      {r.verification_note && (
                        <p className="mt-0.5 text-[10px] text-[#92400E] max-w-xs">{r.verification_note}</p>
                      )}
                    </td>
                    <td className="px-4 py-3 whitespace-nowrap">
                      {r.course_en}{r.batch_name ? ` • ${r.batch_name}` : ""}
                    </td>
                    <td className="px-4 py-3 text-[#64748B]">
                      {r.teacher_name || "—"}{r.room ? ` (${r.room})` : ""}
                    </td>
                    <td className="px-4 py-3">
                      <div className="flex flex-wrap gap-1.5">
                        <button
                          type="button"
                          onClick={() => void quickToggle(r, { isPublished: r.is_published !== 1 })}
                          className="cursor-pointer"
                        >
                          <Badge variant={r.is_published === 1 ? "success" : "neutral"}>
                            {r.is_published === 1 ? t.p2.published : t.p2.draft}
                          </Badge>
                        </button>
                        {enhancedSchema && (
                          <button
                            type="button"
                            onClick={() => void quickToggle(r, { needsVerification: !r.needs_verification })}
                            className="cursor-pointer"
                          >
                            <Badge variant={r.needs_verification ? "warning" : "success"}>
                              {r.needs_verification ? (
                                <>
                                  <AlertTriangle className="h-3 w-3" aria-hidden="true" />
                                  Verify
                                </>
                              ) : (
                                <>
                                  <CheckCircle2 className="h-3 w-3" aria-hidden="true" />
                                  Verified
                                </>
                              )}
                            </Badge>
                          </button>
                        )}
                      </div>
                    </td>
                    <td className="px-4 py-3 text-right whitespace-nowrap">
                      <div className="inline-flex items-center gap-1">
                        <Button variant="ghost" size="sm" onClick={() => openEdit(r)}>
                          <Pencil className="h-4 w-4 text-[#0B1B5B]" aria-hidden="true" />
                        </Button>
                        <Button variant="ghost" size="sm" onClick={() => void handleDelete(r.id)}>
                          <Trash2 className="h-4 w-4 text-[#DC2626]" aria-hidden="true" />
                        </Button>
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </Card>
      )}

      {/* Create / Edit Modal */}
      <Modal
        open={open}
        onClose={() => setOpen(false)}
        title={editingId ? "Edit Timetable Entry" : t.p2.timetable.addEntry}
        size="md"
      >
        <form onSubmit={handleSave} className="space-y-3">
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            <Select
              required
              value={form.courseId}
              onChange={(e) => setForm({ ...form, courseId: e.target.value, subjectId: "", batchId: "" })}
            >
              <option value="">{t.common.course}...</option>
              {allCourses.map((c) => (
                <option key={c.id} value={c.id}>
                  {c.name[locale] || c.name.en}
                </option>
              ))}
            </Select>
            <Select
              value={form.batchId}
              onChange={(e) => setForm({ ...form, batchId: e.target.value })}
            >
              <option value="">{t.p2.allStudents} ({t.common.batch})</option>
              {batches
                .filter((b) => !form.courseId || b.course_id === form.courseId)
                .map((b) => (
                  <option key={b.id} value={b.id}>{b.name}</option>
                ))}
            </Select>
          </div>

          <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
            <Select
              value={form.weekday}
              onChange={(e) => setForm({ ...form, weekday: Number(e.target.value) })}
            >
              {WEEKDAY_NUMBERS.map((d) => (
                <option key={d} value={d}>{DAY_LABELS[locale][d].full}</option>
              ))}
            </Select>
            <Select
              value={form.sessionType}
              onChange={(e) => setForm({ ...form, sessionType: e.target.value as TimetableSessionType })}
            >
              {(["GENERAL", "MORNING", "AFTERNOON", "EVENING", "WEEKEND", "EXAM"] as TimetableSessionType[]).map((s) => (
                <option key={s} value={s}>{SESSION_LABELS[locale][s]}</option>
              ))}
            </Select>
            <Select
              value={form.academicYear}
              onChange={(e) => setForm({ ...form, academicYear: e.target.value })}
            >
              <option value="2026-27">2026-27</option>
              <option value="2025-26">2025-26</option>
            </Select>
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="mb-1 block text-[11px] font-semibold text-[#475569]">Start Time (optional if pending)</label>
              <Input type="time" value={form.startTime} onChange={(e) => setForm({ ...form, startTime: e.target.value })} />
            </div>
            <div>
              <label className="mb-1 block text-[11px] font-semibold text-[#475569]">End Time (optional if pending)</label>
              <Input type="time" value={form.endTime} onChange={(e) => setForm({ ...form, endTime: e.target.value })} />
            </div>
          </div>

          <Select
            value={form.subjectId}
            onChange={(e) => setForm({ ...form, subjectId: e.target.value })}
          >
            <option value="">Linked Subject (optional if custom label below)</option>
            {subjects
              .filter((s) => !form.courseId || s.course_id === form.courseId)
              .map((s) => (
                <option key={s.id} value={s.id}>{s.name_en}</option>
              ))}
          </Select>

          <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
            <Input
              placeholder="Display Label (English)"
              value={form.displayLabelEn}
              onChange={(e) => setForm({ ...form, displayLabelEn: e.target.value })}
            />
            <Input
              placeholder="Original Gujarati Label (e.g., સા.વિ (ઉ))"
              value={form.originalLabelGu}
              onChange={(e) => setForm({ ...form, originalLabelGu: e.target.value })}
            />
          </div>

          <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
            <Select
              value={form.teacherUserId}
              onChange={(e) => setForm({ ...form, teacherUserId: e.target.value })}
            >
              <option value="">Assign Teacher Account (optional)</option>
              {teachers.map((te) => (
                <option key={te.id} value={te.id}>{te.full_name} (@{te.username})</option>
              ))}
            </Select>
            <Input
              placeholder={t.p2.timetable.room}
              value={form.room}
              onChange={(e) => setForm({ ...form, room: e.target.value })}
            />
          </div>

          <Input
            placeholder="Verification Note / Printed Time Note"
            value={form.verificationNote}
            onChange={(e) => setForm({ ...form, verificationNote: e.target.value })}
          />

          <div className="flex flex-wrap items-center gap-4 pt-1 text-xs font-semibold text-[#334155]">
            <label className="inline-flex items-center gap-2 cursor-pointer">
              <input
                type="checkbox"
                checked={form.isPublished}
                onChange={(e) => setForm({ ...form, isPublished: e.target.checked })}
                className="h-4 w-4 accent-[#0B1B5B]"
              />
              Published
            </label>
            <label className="inline-flex items-center gap-2 cursor-pointer">
              <input
                type="checkbox"
                checked={form.needsVerification}
                onChange={(e) => setForm({ ...form, needsVerification: e.target.checked })}
                className="h-4 w-4 accent-[#D97706]"
              />
              Needs Verification
            </label>
          </div>

          <div className="flex justify-end gap-2 pt-2">
            <Button type="button" variant="outline" onClick={() => setOpen(false)}>
              {t.p2.cancel}
            </Button>
            <Button type="submit" variant="gold" loading={saving}>
              {editingId ? t.p2.save : t.p2.create}
            </Button>
          </div>
        </form>
      </Modal>
    </div>
  );
}
