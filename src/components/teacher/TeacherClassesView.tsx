"use client";

import React from "react";
import Link from "next/link";
import { BookOpen, ClipboardCheck, Users } from "lucide-react";
import type { TeacherAssignmentItem } from "@/lib/db/teachers";
import { useI18n } from "@/components/providers/I18nProvider";
import { Badge, Card, EmptyState, PageHeader } from "@/components/ui/primitives";

export function TeacherClassesView({
  assignments,
}: {
  assignments: TeacherAssignmentItem[];
}) {
  const { t } = useI18n();

  return (
    <div className="space-y-6">
      <PageHeader
        title={t.stage2.teacherPortal.classesTitle}
        subtitle={t.stage2.teacherPortal.classesSubtitle}
        badge={
          assignments.length > 0 ? (
            <Badge variant="indigo">{assignments.length} Assigned</Badge>
          ) : undefined
        }
      />

      {assignments.length === 0 ? (
        <EmptyState
          icon={<BookOpen className="h-6 w-6" />}
          title={t.portals.teacher.emptyTitle}
          description={t.portals.teacher.emptyBody}
        />
      ) : (
        <div className="grid grid-cols-1 gap-4 md:grid-cols-2 xl:grid-cols-3">
          {assignments.map((a) => (
            <Card
              key={a.id}
              hoverable
              accent="indigo"
              className="p-5 flex flex-col justify-between gap-4 border-l-4 border-l-[#0B1B5B]"
            >
              <div className="space-y-3">
                <div className="flex items-center justify-between gap-2">
                  <Badge variant="indigo">{a.courseCode}</Badge>
                  <Badge variant="neutral">{a.academicYear}</Badge>
                </div>
                <h2 className="text-base sm:text-lg font-extrabold text-[#0B1B5B] leading-snug">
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
                  className="inline-flex min-h-[44px] items-center justify-center gap-1.5 rounded-xl bg-[#F4B400] px-3 text-xs font-bold text-[#0B1B5B] hover:bg-[#E0A500] transition-colors svc-focus"
                >
                  <ClipboardCheck className="h-3.5 w-3.5" aria-hidden="true" />
                  <span className="truncate">{t.stage2.teacherPortal.attendance}</span>
                </Link>
              </div>
            </Card>
          ))}
        </div>
      )}
    </div>
  );
}
