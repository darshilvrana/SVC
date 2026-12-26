"use client";

import React, { useMemo, useState } from "react";
import { Search, Users } from "lucide-react";
import type { TeacherAssignmentItem } from "@/lib/db/teachers";
import { useI18n } from "@/components/providers/I18nProvider";
import { getInitials } from "@/lib/utils";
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

  const courseOptions = useMemo(() => {
    const map = new Map<string, string>();
    for (const a of assignments) map.set(a.courseId, a.courseName);
    return Array.from(map.entries());
  }, [assignments]);

  const filtered = useMemo(() => {
    const query = q.trim().toLowerCase();
    return initialStudents.filter((s) => {
      if (courseFilter && s.courseId !== courseFilter) return false;
      if (!query) return true;
      return (
        s.fullName.toLowerCase().includes(query) ||
        s.studentCode.toLowerCase().includes(query)
      );
    });
  }, [initialStudents, q, courseFilter]);

  const badgeVariant = (pct: number | null) =>
    pct !== null && pct >= 75 ? "success" : pct !== null ? "warning" : "neutral";

  return (
    <div className="space-y-5">
      <PageHeader
        title={t.stage2.teacherPortal.studentsTitle}
        subtitle={t.stage2.teacherPortal.studentsSubtitle}
        badge={<Badge variant="indigo">{filtered.length} Students</Badge>}
      />

      <Card className="p-4">
        <div className="flex flex-col gap-3 sm:flex-row sm:items-center">
          <div className="relative flex-1 min-w-[200px]">
            <Search className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-[#64748B]" aria-hidden="true" />
            <Input
              value={q}
              onChange={(e) => setQ(e.target.value)}
              placeholder={t.admin.studentSearchPlaceholder}
              className="pl-10"
            />
          </div>
          <div className="sm:w-[215px] shrink-0">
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
                  {s.attendancePercent !== null
                    ? `${s.attendancePercent}%`
                    : "—"}
                </Badge>
              </Card>
            ))}
          </div>

          {/* Desktop Table */}
          <TableShell className="hidden md:block">
            <table className="w-full text-left text-sm">
              <thead className="border-b border-[#E2E8F0] bg-[#F8FAFC] text-[11px] font-bold uppercase tracking-wider text-[#475569]">
                <tr>
                  <th className="px-4 py-3.5">{t.common.studentId}</th>
                  <th className="px-4 py-3.5">{t.common.name}</th>
                  <th className="px-4 py-3.5">{t.common.course}</th>
                  <th className="px-4 py-3.5">{t.common.batch}</th>
                  <th className="px-4 py-3.5 text-right">{t.stage2.teacherPortal.attendancePercent}</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#E2E8F0]">
                {filtered.map((s) => (
                  <tr key={s.id} className="hover:bg-[#F8FAFC]/80 transition-colors">
                    <td className="px-4 py-3.5 font-mono text-xs font-bold text-[#0B1B5B]">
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
                        {s.attendancePercent !== null
                          ? `${s.attendancePercent}% (${s.presentDays}/${s.presentDays + s.absentDays})`
                          : "—"}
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
