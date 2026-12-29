"use client";

import React from "react";
import type { TimetableEntry, TimetableSessionWindow } from "@/lib/timetable";
import { useI18n } from "@/components/providers/I18nProvider";
import { Badge, PageHeader } from "@/components/ui/primitives";
import { TimetableDisplay } from "@/components/shared/TimetableDisplay";

export function TeacherTimetableView({
  entries,
  windows = [],
}: {
  entries: TimetableEntry[];
  windows?: TimetableSessionWindow[];
}) {
  const { t } = useI18n();

  return (
    <div className="mx-auto max-w-6xl space-y-5">
      <PageHeader
        title={t.nav.student.timetable}
        subtitle="Your assigned weekly classes, weekend sessions, timings, and rooms."
        badge={<Badge variant="indigo">{entries.length} Classes</Badge>}
      />

      <TimetableDisplay
        entries={entries}
        windows={windows}
        showCourse
        emptyTitle={t.student.noTimetableTitle}
        emptyBody="No published timetable classes are currently assigned to your account or teaching scope."
      />
    </div>
  );
}
