"use client";

import React from "react";
import type { TeacherDetail } from "@/lib/db/teachers";
import { useI18n } from "@/components/providers/I18nProvider";
import { formatDate } from "@/lib/utils";
import { Badge, Card, PageHeader } from "@/components/ui/primitives";

export function TeacherProfileView({ teacher }: { teacher: TeacherDetail }) {
  const { t, locale } = useI18n();

  return (
    <div className="space-y-6">
      <PageHeader
        title={t.stage2.teacherPortal.profileTitle}
        subtitle={t.stage2.teacherPortal.profileSubtitle}
      />

      <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
        <Card className="p-6 lg:col-span-6 space-y-4">
          <div className="flex items-center justify-between gap-2">
            <div>
              <h2 className="text-lg font-extrabold text-[#0B1B5B]">{teacher.fullName}</h2>
              <p className="font-mono text-xs text-[#64748B]">{teacher.employeeCode}</p>
            </div>
            <Badge variant={teacher.status === "ACTIVE" ? "success" : "neutral"}>
              {teacher.status}
            </Badge>
          </div>

          <dl className="grid grid-cols-1 gap-3 border-t border-[#E2E8F0] pt-4 text-sm sm:grid-cols-2">
            <div>
              <dt className="text-xs font-semibold text-[#64748B]">Username</dt>
              <dd className="font-medium text-[#0F172A]">{teacher.username}</dd>
            </div>
            <div>
              <dt className="text-xs font-semibold text-[#64748B]">{t.stage2.teachers.joinedAt}</dt>
              <dd className="font-medium text-[#0F172A]">{formatDate(teacher.joinedAt, locale)}</dd>
            </div>
            <div>
              <dt className="text-xs font-semibold text-[#64748B]">{t.stage2.teachers.specialization}</dt>
              <dd className="font-medium text-[#0F172A]">{teacher.specialization || "—"}</dd>
            </div>
            <div>
              <dt className="text-xs font-semibold text-[#64748B]">{t.stage2.teachers.qualification}</dt>
              <dd className="font-medium text-[#0F172A]">{teacher.qualification || "—"}</dd>
            </div>
            <div>
              <dt className="text-xs font-semibold text-[#64748B]">Phone</dt>
              <dd className="font-medium text-[#0F172A]">{teacher.phone || "—"}</dd>
            </div>
            <div>
              <dt className="text-xs font-semibold text-[#64748B]">Email</dt>
              <dd className="font-medium text-[#0F172A] break-all">{teacher.email || "—"}</dd>
            </div>
          </dl>

          {teacher.bio && (
            <div className="border-t border-[#E2E8F0] pt-4">
              <p className="text-xs font-semibold text-[#64748B]">{t.stage2.teachers.bio}</p>
              <p className="mt-1 text-sm text-[#334155]">{teacher.bio}</p>
            </div>
          )}

          <p className="rounded-xl bg-[#E0E7FF]/45 p-3 text-xs text-[#0B1B5B]">
            {t.stage2.teacherPortal.readonlyNote}
          </p>
        </Card>

        <Card className="p-6 lg:col-span-6 space-y-4">
          <h2 className="text-base font-bold text-[#0B1B5B]">
            {t.stage2.teachers.assignmentsSection}
          </h2>
          {teacher.assignments.length === 0 ? (
            <p className="text-xs text-[#64748B]">{t.stage2.teachers.noAssignments}</p>
          ) : (
            <ul className="divide-y divide-[#E2E8F0]">
              {teacher.assignments.map((a) => (
                <li key={a.id} className="py-3">
                  <p className="text-sm font-bold text-[#0F172A]">
                    {a.courseName} ({a.courseCode})
                  </p>
                  <div className="mt-1 flex flex-wrap gap-1.5">
                    <Badge variant="purple">{a.subjectName || t.stage2.teachers.allSubjects}</Badge>
                    <Badge variant="gold">{a.batchName || t.stage2.teachers.allBatches}</Badge>
                    <Badge variant="neutral">{a.academicYear}</Badge>
                  </div>
                </li>
              ))}
            </ul>
          )}
        </Card>
      </div>
    </div>
  );
}
