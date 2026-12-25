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
      />

      {assignments.length === 0 ? (
        <Card className="p-6">
          <EmptyState
            icon={<BookOpen className="h-6 w-6" />}
            title={t.portals.teacher.emptyTitle}
            description={t.portals.teacher.emptyBody}
          />
        </Card>
      ) : (
        <div className="grid grid-cols-1 gap-4 md:grid-cols-2 lg:grid-cols-3">
          {assignments.map((a) => (
            <Card key={a.id} className="p-5 flex flex-col justify-between gap-4">
              <div className="space-y-2">
                <div className="flex items-center justify-between gap-2">
                  <Badge variant="indigo">{a.courseCode}</Badge>
                  <Badge variant="neutral">{a.academicYear}</Badge>
                </div>
                <h2 className="text-base font-bold text-[#0B1B5B]">{a.courseName}</h2>
                <div className="flex flex-wrap gap-1.5">
                  <Badge variant="purple">{a.subjectName || t.stage2.teachers.allSubjects}</Badge>
                  <Badge variant="gold">{a.batchName || t.stage2.teachers.allBatches}</Badge>
                </div>
              </div>
              <div className="flex items-center gap-2 border-t border-[#E2E8F0] pt-3">
                <Link
                  href={`/teacher/students?courseId=${encodeURIComponent(a.courseId)}${
                    a.batchId ? `&batchId=${encodeURIComponent(a.batchId)}` : ""
                  }`}
                  className="inline-flex min-h-[40px] flex-1 items-center justify-center gap-1.5 rounded-xl border border-[#E2E8F0] bg-white px-3 text-xs font-semibold text-[#0B1B5B] hover:bg-[#E0E7FF]/40"
                >
                  <Users className="h-3.5 w-3.5" aria-hidden="true" />
                  <span>{t.stage2.teacherPortal.myStudents}</span>
                </Link>
                <Link
                  href={`/teacher/attendance?courseId=${encodeURIComponent(a.courseId)}${
                    a.batchId ? `&batchId=${encodeURIComponent(a.batchId)}` : ""
                  }`}
                  className="inline-flex min-h-[40px] flex-1 items-center justify-center gap-1.5 rounded-xl bg-[#F4B400] px-3 text-xs font-bold text-[#0B1B5B] hover:bg-[#E0A500]"
                >
                  <ClipboardCheck className="h-3.5 w-3.5" aria-hidden="true" />
                  <span>{t.stage2.teacherPortal.attendance}</span>
                </Link>
              </div>
            </Card>
          ))}
        </div>
      )}
    </div>
  );
}
