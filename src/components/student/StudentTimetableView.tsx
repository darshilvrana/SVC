"use client";

import React from "react";
import { GraduationCap, CalendarDays, Layers } from "lucide-react";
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
    <div className="mx-auto max-w-6xl space-y-5">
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
