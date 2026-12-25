"use client";

import React, { useMemo, useState } from "react";
import { Search, Users } from "lucide-react";
import type { TeacherAssignmentItem } from "@/lib/db/teachers";
import { useI18n } from "@/components/providers/I18nProvider";
import { Badge, Card, EmptyState, Input, PageHeader } from "@/components/ui/primitives";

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

  return (
    <div className="space-y-6">
      <PageHeader
        title={t.stage2.teacherPortal.studentsTitle}
        subtitle={t.stage2.teacherPortal.studentsSubtitle}
      />

      <Card className="p-0 overflow-hidden">
        <div className="flex flex-col gap-3 border-b border-[#E2E8F0] p-4 sm:flex-row">
          <div className="relative flex-1">
            <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-[#64748B]" />
            <Input
              value={q}
              onChange={(e) => setQ(e.target.value)}
              placeholder={t.admin.studentSearchPlaceholder}
              className="pl-9"
            />
          </div>
          <select
            value={courseFilter}
            onChange={(e) => setCourseFilter(e.target.value)}
            className="min-h-[44px] rounded-xl border border-[#CBD5E1] bg-white px-3 text-xs font-semibold text-[#0F172A] svc-focus"
          >
            <option value="">
              {t.common.course}: {t.common.all}
            </option>
            {courseOptions.map(([id, name]) => (
              <option key={id} value={id}>
                {name}
              </option>
            ))}
          </select>
        </div>

        {filtered.length === 0 ? (
          <div className="p-6">
            <EmptyState
              icon={<Users className="h-6 w-6" />}
              title={t.stage2.teacherPortal.noStudentsTitle}
              description={t.stage2.teacherPortal.noStudentsBody}
            />
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left text-sm">
              <thead className="border-b border-[#E2E8F0] bg-[#F8FAFC] text-[11px] font-bold uppercase tracking-wider text-[#475569]">
                <tr>
                  <th className="px-4 py-3">{t.common.studentId}</th>
                  <th className="px-4 py-3">{t.common.name}</th>
                  <th className="px-4 py-3 hidden sm:table-cell">{t.common.course}</th>
                  <th className="px-4 py-3 hidden md:table-cell">{t.common.batch}</th>
                  <th className="px-4 py-3 text-right">{t.stage2.teacherPortal.attendancePercent}</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#E2E8F0]">
                {filtered.map((s) => (
                  <tr key={s.id} className="hover:bg-[#F8FAFC]">
                    <td className="px-4 py-3 font-mono text-xs font-bold text-[#0B1B5B]">
                      {s.studentCode}
                    </td>
                    <td className="px-4 py-3 font-semibold text-[#0F172A]">{s.fullName}</td>
                    <td className="px-4 py-3 hidden sm:table-cell text-xs text-[#334155]">
                      {s.courseName || "—"}
                    </td>
                    <td className="px-4 py-3 hidden md:table-cell text-xs text-[#334155]">
                      {s.batchName || "—"}
                    </td>
                    <td className="px-4 py-3 text-right">
                      <Badge
                        variant={
                          s.attendancePercent !== null && s.attendancePercent >= 75
                            ? "success"
                            : s.attendancePercent !== null
                            ? "warning"
                            : "neutral"
                        }
                      >
                        {s.attendancePercent !== null
                          ? `${s.attendancePercent}% (${s.presentDays}/${s.presentDays + s.absentDays})`
                          : "—"}
                      </Badge>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </Card>
    </div>
  );
}
