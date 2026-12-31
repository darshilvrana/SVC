"use client";

import React from "react";
import Link from "next/link";
import { GraduationCap, CalendarDays, Layers, ClipboardCheck, ArrowRight } from "lucide-react";
import type { TimetableEntry, TimetableSessionWindow } from "@/lib/timetable";
import { useI18n } from "@/components/providers/I18nProvider";
import { Badge, PageHeader } from "@/components/ui/primitives";
import { TimetableDisplay } from "@/components/shared/TimetableDisplay";

export function StudentTimetableView({
  entries,
  windows = [],
  courseName,
  batchName,
  academicYear,
}: {
  entries: TimetableEntry[];
  windows?: TimetableSessionWindow[];
  courseName?: string | null;
  batchName?: string | null;
  academicYear?: string | null;
}) {
  const { t } = useI18n();

  return (
    <div className="mx-auto max-w-6xl space-y-5 animate-svc-enter">
      <PageHeader
        title={t.student.timetableTitle}
        subtitle={t.student.timetableSubtitle}
        badge={
          <div className="flex flex-wrap items-center justify-center gap-2">
            {courseName && (
              <Badge variant="indigo">
                <GraduationCap className="h-3 w-3" aria-hidden="true" />
                {courseName}
              </Badge>
            )}
            {batchName && (
              <Badge variant="gold">
                <Layers className="h-3 w-3" aria-hidden="true" />
                {batchName}
              </Badge>
            )}
            {academicYear && (
              <Badge variant="neutral">
                <CalendarDays className="h-3 w-3" aria-hidden="true" />
                {academicYear}
              </Badge>
            )}
          </div>
        }
        action={
          <div className="flex flex-wrap items-center justify-center gap-2">
            <Link
              href="/student/attendance"
              className="inline-flex min-h-[40px] items-center gap-1.5 rounded-xl border border-[#CBD5E1] bg-white px-3.5 text-xs font-bold text-[#0B1B5B] hover:border-[#0B1B5B]/35 hover:bg-[#E0E7FF]/35 svc-focus"
            >
              <ClipboardCheck className="h-3.5 w-3.5 text-[#6D28D9]" aria-hidden="true" />
              <span>{t.nav.student.attendance}</span>
            </Link>
            <Link
              href="/student/schedule"
              className="inline-flex min-h-[40px] items-center gap-1.5 rounded-xl border border-[#CBD5E1] bg-white px-3.5 text-xs font-bold text-[#0B1B5B] hover:border-[#0B1B5B]/35 hover:bg-[#EDE9FE]/35 svc-focus"
            >
              <CalendarDays className="h-3.5 w-3.5 text-[#0B1B5B]" aria-hidden="true" />
              <span>{t.nav.student.schedule}</span>
              <ArrowRight className="h-3 w-3" aria-hidden="true" />
            </Link>
          </div>
        }
      />

      <TimetableDisplay
        entries={entries}
        windows={windows}
        showCourse={false}
        emptyTitle={t.student.noTimetableTitle}
        emptyBody={t.student.noTimetableBody}
      />
    </div>
  );
}
