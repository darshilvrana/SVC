"use client";

import React from "react";
import Link from "next/link";
import { ArrowRight, BookOpen, ClipboardCheck } from "lucide-react";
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
    <div className="mx-auto max-w-6xl space-y-5 animate-svc-enter">
      <PageHeader
        title={t.nav.student.timetable}
        subtitle="Your assigned weekly classes, weekend sessions, timings, and rooms."
        badge={
          <Badge variant="indigo">
            <span className="svc-num">{entries.length}</span>
          </Badge>
        }
        action={
          <div className="flex flex-wrap items-center justify-center gap-2">
            <Link
              href="/teacher/classes"
              className="inline-flex min-h-[40px] items-center gap-1.5 rounded-xl border border-[#CBD5E1] bg-white px-3.5 text-xs font-bold text-[#0B1B5B] hover:border-[#0B1B5B]/35 hover:bg-[#E0E7FF]/35 svc-focus"
            >
              <BookOpen className="h-3.5 w-3.5 text-[#0B1B5B]" aria-hidden="true" />
              <span>{t.stage2.teacherPortal.classesTitle}</span>
            </Link>
            <Link
              href="/teacher/attendance"
              className="inline-flex min-h-[40px] items-center gap-1.5 rounded-xl bg-gradient-to-b from-[#FDE047] via-[#F4B400] to-[#E5A400] px-4 text-xs font-bold text-[#0B1B5B] ring-1 ring-inset ring-white/40 hover:brightness-105 svc-focus"
            >
              <ClipboardCheck className="h-3.5 w-3.5" aria-hidden="true" />
              <span>{t.stage2.teacherPortal.attendance}</span>
              <ArrowRight className="h-3 w-3" aria-hidden="true" />
            </Link>
          </div>
        }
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
