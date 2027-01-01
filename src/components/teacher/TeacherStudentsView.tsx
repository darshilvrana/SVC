"use client";

import React, { useMemo, useState } from "react";
import { Search, Users, X } from "lucide-react";
import type { TeacherAssignmentItem } from "@/lib/db/teachers";
import { useI18n } from "@/components/providers/I18nProvider";
import { cn, getInitials } from "@/lib/utils";
import { SortableHeader, cycleSortState, type SortState } from "@/components/ui/SortableHeader";
import { sortRows } from "@/lib/table-sort";
import { Badge, Card, EmptyState, Input, PageHeader, TableShell } from "@/components/ui/primitives";
import { Select } from "@/components/ui/Select";

interface TeacherStudentRow {
  id: string;
  fullName: string;
  studentCode: string;
  courseId: string | null;
  courseName: string | null;
  batchId: string | null;
  batchName: string | null;
  academicYear: string;
  presentDays: number;
  absentDays: number;
  attendancePercent: number | null;
}

type AttendanceBand = "ALL" | "GOOD" | "LOW";

export function TeacherStudentsView({
  assignments,
  initialStudents,
  initialCourseId = "",
}: {
  assignments: TeacherAssignmentItem[];
  initialStudents: TeacherStudentRow[];
  initialCourseId?: string;
}) {
  const { t } = useI18n();
  const [q, setQ] = useState("");
  const [courseFilter, setCourseFilter] = useState(initialCourseId);
  const [band, setBand] = useState<AttendanceBand>("ALL");
  type TStudentSortKey = "studentCode" | "fullName" | "courseName" | "batchName" | "attendancePercent";
  const DEFAULT_TS_SORT: SortState<TStudentSortKey> = { key: "studentCode", dir: "asc" };
  const [sort, setSort] = useState<SortState<TStudentSortKey>>(DEFAULT_TS_SORT);

  const courseOptions = useMemo(() => {
    const map = new Map<string, string>();
    for (const a of assignments) map.set(a.courseId, a.courseName);
    return Array.from(map.entries());
  }, [assignments]);

  const counts = useMemo(() => {
    const base = initialStudents.filter((s) => !courseFilter || s.courseId === courseFilter);
    return {
      all: base.length,
      good: base.filter((s) => s.attendancePercent !== null && s.attendancePercent >= 75).length,
      low: base.filter((s) => s.attendancePercent !== null && s.attendancePercent < 75).length,
    };
  }, [initialStudents, courseFilter]);

  const filtered = useMemo(() => {
    const query = q.trim().toLowerCase();
    const list = initialStudents.filter((s) => {
      if (courseFilter && s.courseId !== courseFilter) return false;
      if (band === "GOOD" && !(s.attendancePercent !== null && s.attendancePercent >= 75)) return false;
      if (band === "LOW" && !(s.attendancePercent !== null && s.attendancePercent < 75)) return false;
      if (!query) return true;
      return (
        s.fullName.toLowerCase().includes(query) ||
        s.studentCode.toLowerCase().includes(query)
      );
    });
    return sortRows(list, sort, {
      studentCode: { type: "natural", get: (r) => r.studentCode },
      fullName: { type: "text", get: (r) => r.fullName },
      courseName: { type: "natural", get: (r) => r.courseName },
      batchName: { type: "natural", get: (r) => r.batchName },
      attendancePercent: { type: "number", get: (r) => r.attendancePercent },
    });
  }, [initialStudents, q, courseFilter, band, sort]);

  const handleSort = (key: TStudentSortKey) =>
    setSort((prev) => cycleSortState(prev, key, DEFAULT_TS_SORT));

  const badgeVariant = (pct: number | null) =>
    pct !== null && pct >= 75 ? "success" : pct !== null ? "warning" : "neutral";

  return (
    <div className="space-y-5 animate-svc-enter">
      <PageHeader
        title={t.stage2.teacherPortal.studentsTitle}
        subtitle={t.stage2.teacherPortal.studentsSubtitle}
        badge={
          <Badge variant="indigo">
            <span className="svc-num">{filtered.length}</span>
          </Badge>
        }
      />

      <Card className="p-4 space-y-3">
        <div className="flex flex-col gap-3 sm:flex-row sm:items-center">
          <div className="relative flex-1 min-w-[200px]">
            <Search className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-[#64748B]" aria-hidden="true" />
            <Input
              value={q}
              onChange={(e) => setQ(e.target.value)}
              placeholder={t.admin.studentSearchPlaceholder}
              className="pl-10 pr-10"
            />
            {q && (
              <button
                type="button"
                onClick={() => setQ("")}
                aria-label={t.common.close}
                className="absolute right-2 top-1/2 -translate-y-1/2 flex h-8 w-8 items-center justify-center rounded-lg text-[#64748B] hover:bg-[#F1F5F9] hover:text-[#0B1B5B] svc-focus"
              >
                <X className="h-4 w-4" aria-hidden="true" />
              </button>
            )}
          </div>
          <div className="sm:w-[220px] shrink-0">
            <Select
              value={courseFilter}
              onChange={(e) => setCourseFilter(e.target.value)}
              className="text-xs"
            >
              <option value="">
                {t.common.course}: {t.common.all}
              </option>
              {courseOptions.map(([id, name]) => (
                <option key={id} value={id}>
                  {name}
                </option>
              ))}
            </Select>
          </div>
        </div>

        <div className="flex flex-wrap gap-1.5" role="group" aria-label={t.stage2.teacherPortal.attendancePercent}>
          {(
            [
              { id: "ALL", label: t.common.all, count: counts.all },
              { id: "GOOD", label: "75%+", count: counts.good },
              { id: "LOW", label: "<75%", count: counts.low },
            ] as { id: AttendanceBand; label: string; count: number }[]
          ).map((pill) => {
            const active = band === pill.id;
            return (
              <button
                key={pill.id}
                type="button"
                aria-pressed={active}
                onClick={() => setBand(pill.id)}
                className={cn(
                  "inline-flex min-h-[36px] items-center gap-1.5 rounded-xl border px-3 text-xs font-bold transition-colors cursor-pointer svc-focus",
                  active
                    ? "border-[#0B1B5B] bg-[#0B1B5B] text-white"
                    : "border-[#E2E8F0] bg-[#F8FAFC] text-[#475569] hover:border-[#0B1B5B]/30 hover:text-[#0B1B5B]"
                )}
              >
                <span>{pill.label}</span>
                <span
                  className={cn(
                    "svc-num rounded-full px-1.5 py-0.5 text-[10px]",
                    active ? "bg-[#F4B400]/25 text-[#FDE68A]" : "bg-[#E2E8F0] text-[#475569]"
                  )}
                >
                  {pill.count}
                </span>
              </button>
            );
          })}
        </div>
      </Card>

      {filtered.length === 0 ? (
        <EmptyState
          icon={<Users className="h-6 w-6" />}
          title={t.stage2.teacherPortal.noStudentsTitle}
          description={t.stage2.teacherPortal.noStudentsBody}
        />
      ) : (
        <>
          {/* Mobile Card Layout */}
          <div className="grid grid-cols-1 gap-3 md:hidden">
            {filtered.map((s) => (
              <Card key={s.id} className="p-4 flex items-center justify-between gap-3">
                <div className="flex items-center gap-3 min-w-0">
                  <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-[#0B1B5B] text-xs font-bold text-[#F4B400]">
                    {getInitials(s.fullName)}
                  </div>
                  <div className="min-w-0">
                    <p className="truncate text-sm font-extrabold text-[#0B1B5B]">{s.fullName}</p>
                    <p className="font-mono text-[11px] text-[#64748B] truncate">
                      {s.studentCode}
                      {s.courseName ? ` • ${s.courseName}` : ""}
                    </p>
                    {s.batchName && (
                      <p className="text-[11px] text-[#475569] truncate">{s.batchName}</p>
                    )}
                  </div>
                </div>
                <Badge variant={badgeVariant(s.attendancePercent)}>
                  <span className="svc-num">
                    {s.attendancePercent !== null
                      ? `${s.attendancePercent}% (${s.presentDays}/${s.presentDays + s.absentDays})`
                      : "—"}
                  </span>
                </Badge>
              </Card>
            ))}
          </div>

          {/* Desktop Table */}
          <TableShell className="hidden md:block">
            <table className="w-full text-left text-sm">
              <thead className="border-b border-[#E2E8F0] bg-[#F8FAFC] text-[11px] font-bold uppercase tracking-wider text-[#475569]">
                <tr>
                  <SortableHeader label={t.common.studentId} sortKey="studentCode" sort={sort} onSort={handleSort} className="px-4 py-3.5" />
                  <SortableHeader label={t.common.name} sortKey="fullName" sort={sort} onSort={handleSort} className="px-4 py-3.5" />
                  <SortableHeader label={t.common.course} sortKey="courseName" sort={sort} onSort={handleSort} className="px-4 py-3.5" />
                  <SortableHeader label={t.common.batch} sortKey="batchName" sort={sort} onSort={handleSort} className="px-4 py-3.5" />
                  <SortableHeader label={t.stage2.teacherPortal.attendancePercent} sortKey="attendancePercent" sort={sort} onSort={handleSort} align="right" className="px-4 py-3.5" />
                </tr>
              </thead>
              <tbody className="divide-y divide-[#E2E8F0]">
                {filtered.map((s, idx) => (
                  <tr
                    key={s.id}
                    className={`transition-colors hover:bg-[#E0E7FF]/25 ${
                      idx % 2 === 1 ? "bg-[#F8FAFC]/55" : "bg-white"
                    }`}
                  >
                    <td className="px-4 py-3.5 font-mono text-xs font-bold text-[#0B1B5B] svc-num">
                      {s.studentCode}
                    </td>
                    <td className="px-4 py-3.5">
                      <div className="flex items-center gap-2.5">
                        <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-[#E0E7FF] text-[11px] font-bold text-[#0B1B5B]">
                          {getInitials(s.fullName)}
                        </span>
                        <span className="font-bold text-[#0F172A]">{s.fullName}</span>
                      </div>
                    </td>
                    <td className="px-4 py-3.5 text-xs text-[#334155]">
                      {s.courseName || "—"}
                    </td>
                    <td className="px-4 py-3.5 text-xs text-[#334155]">
                      {s.batchName || "—"}
                    </td>
                    <td className="px-4 py-3.5 text-right">
                      <Badge variant={badgeVariant(s.attendancePercent)}>
                        <span className="svc-num">
                          {s.attendancePercent !== null
                            ? `${s.attendancePercent}% (${s.presentDays}/${s.presentDays + s.absentDays})`
                            : "—"}
                        </span>
                      </Badge>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </TableShell>
        </>
      )}
    </div>
  );
}
