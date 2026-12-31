"use client";

import React, { useMemo, useState } from "react";
import Link from "next/link";
import { BookOpen, ClipboardCheck, Clock, Search, Users, X } from "lucide-react";
import type { TeacherAssignmentItem } from "@/lib/db/teachers";
import { useI18n } from "@/components/providers/I18nProvider";
import { Badge, Card, EmptyState, Input, PageHeader } from "@/components/ui/primitives";
import { RevealOnScroll } from "@/components/animation/MotionPrimitives";

export function TeacherClassesView({
  assignments,
}: {
  assignments: TeacherAssignmentItem[];
}) {
  const { t } = useI18n();
  const [query, setQuery] = useState("");

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!q) return assignments;
    return assignments.filter(
      (a) =>
        a.courseName.toLowerCase().includes(q) ||
        a.courseCode.toLowerCase().includes(q) ||
        (a.subjectName || "").toLowerCase().includes(q) ||
        (a.batchName || "").toLowerCase().includes(q)
    );
  }, [assignments, query]);

  return (
    <div className="space-y-6 animate-svc-enter">
      <PageHeader
        title={t.stage2.teacherPortal.classesTitle}
        subtitle={t.stage2.teacherPortal.classesSubtitle}
        badge={
          assignments.length > 0 ? (
            <Badge variant="indigo">
              <span className="svc-num">{assignments.length}</span>
            </Badge>
          ) : undefined
        }
        action={
          <Link
            href="/teacher/timetable"
            className="inline-flex min-h-[42px] items-center gap-2 rounded-xl border border-[#CBD5E1] bg-white px-4 text-xs font-bold text-[#0B1B5B] shadow-xs hover:border-[#0B1B5B]/35 hover:bg-[#E0E7FF]/35 svc-focus"
          >
            <Clock className="h-4 w-4 text-[#0B1B5B]" aria-hidden="true" />
            <span>{t.nav.student.timetable}</span>
          </Link>
        }
      />

      {assignments.length > 1 && (
        <Card className="p-4">
          <div className="relative">
            <Search
              className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-[#64748B]"
              aria-hidden="true"
            />
            <Input
              type="search"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder={t.common.search}
              className="pl-10 pr-10"
              aria-label={t.common.search}
            />
            {query && (
              <button
                type="button"
                onClick={() => setQuery("")}
                aria-label={t.common.close}
                className="absolute right-2 top-1/2 -translate-y-1/2 flex h-8 w-8 items-center justify-center rounded-lg text-[#64748B] hover:bg-[#F1F5F9] hover:text-[#0B1B5B] svc-focus"
              >
                <X className="h-4 w-4" aria-hidden="true" />
              </button>
            )}
          </div>
        </Card>
      )}

      {filtered.length === 0 ? (
        <EmptyState
          icon={<BookOpen className="h-6 w-6" />}
          title={t.portals.teacher.emptyTitle}
          description={t.portals.teacher.emptyBody}
        />
      ) : (
        <RevealOnScroll className="grid grid-cols-1 gap-4 md:grid-cols-2 xl:grid-cols-3">
          {filtered.map((a, idx) => (
            <Card
              key={a.id}
              hoverable
              accent="indigo"
              className="group p-5 flex flex-col justify-between gap-4 border-l-4 border-l-[#0B1B5B]"
            >
              <div className="space-y-3">
                <div className="flex items-center justify-between gap-2">
                  <div className="flex items-center gap-2">
                    <span className="svc-num flex h-6 w-6 items-center justify-center rounded-lg bg-[#E0E7FF] text-[10.5px] font-black text-[#0B1B5B]">
                      {String(idx + 1).padStart(2, "0")}
                    </span>
                    <Badge variant="indigo">{a.courseCode}</Badge>
                  </div>
                  <Badge variant="neutral">{a.academicYear}</Badge>
                </div>
                <h2 className="text-base sm:text-lg font-extrabold text-[#0B1B5B] leading-snug group-hover:text-[#1D4ED8] transition-colors">
                  {a.courseName}
                </h2>
                <div className="flex flex-wrap gap-1.5">
                  <Badge variant="purple">{a.subjectName || t.stage2.teachers.allSubjects}</Badge>
                  <Badge variant="gold">{a.batchName || t.stage2.teachers.allBatches}</Badge>
                </div>
              </div>
              <div className="grid grid-cols-2 gap-2 border-t border-[#E2E8F0] pt-3.5">
                <Link
                  href={`/teacher/students?courseId=${encodeURIComponent(a.courseId)}${
                    a.batchId ? `&batchId=${encodeURIComponent(a.batchId)}` : ""
                  }`}
                  className="inline-flex min-h-[44px] items-center justify-center gap-1.5 rounded-xl border border-[#CBD5E1] bg-white px-3 text-xs font-bold text-[#0B1B5B] hover:border-[#0B1B5B]/30 hover:bg-[#E0E7FF]/40 transition-colors svc-focus"
                >
                  <Users className="h-3.5 w-3.5" aria-hidden="true" />
                  <span className="truncate">{t.stage2.teacherPortal.myStudents}</span>
                </Link>
                <Link
                  href={`/teacher/attendance?courseId=${encodeURIComponent(a.courseId)}${
                    a.batchId ? `&batchId=${encodeURIComponent(a.batchId)}` : ""
                  }`}
                  className="inline-flex min-h-[44px] items-center justify-center gap-1.5 rounded-xl bg-gradient-to-b from-[#FDE047] via-[#F4B400] to-[#E5A400] px-3 text-xs font-bold text-[#0B1B5B] ring-1 ring-inset ring-white/40 hover:brightness-105 transition-all svc-focus"
                >
                  <ClipboardCheck className="h-3.5 w-3.5" aria-hidden="true" />
                  <span className="truncate">{t.stage2.teacherPortal.attendance}</span>
                </Link>
              </div>
            </Card>
          ))}
        </RevealOnScroll>
      )}
    </div>
  );
}
