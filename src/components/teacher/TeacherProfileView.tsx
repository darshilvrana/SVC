"use client";

import React from "react";
import { Award, Briefcase, CalendarDays, IdCard, Mail, Phone, User } from "lucide-react";
import type { TeacherDetail } from "@/lib/db/teachers";
import { useI18n } from "@/components/providers/I18nProvider";
import { formatDate, getInitials } from "@/lib/utils";
import { Badge, Card, PageHeader } from "@/components/ui/primitives";

export function TeacherProfileView({ teacher }: { teacher: TeacherDetail }) {
  const { t, locale } = useI18n();

  const detailRows = [
    { label: "Username", value: teacher.username, icon: User },
    { label: t.stage2.teachers.joinedAt, value: formatDate(teacher.joinedAt, locale), icon: CalendarDays },
    { label: t.stage2.teachers.specialization, value: teacher.specialization || "—", icon: Briefcase },
    { label: t.stage2.teachers.qualification, value: teacher.qualification || "—", icon: Award },
    { label: "Phone", value: teacher.phone || "—", icon: Phone },
    { label: "Email", value: teacher.email || "—", icon: Mail },
  ];

  return (
    <div className="space-y-6">
      <PageHeader
        title={t.stage2.teacherPortal.profileTitle}
        subtitle={t.stage2.teacherPortal.profileSubtitle}
      />

      <div className="grid grid-cols-1 gap-5 lg:grid-cols-12">
        <Card accent="gold" className="p-6 lg:col-span-4 flex flex-col items-center justify-center text-center gap-4">
          <div className="flex h-24 w-24 items-center justify-center rounded-3xl bg-svc-gradient text-3xl font-extrabold text-[#F4B400] shadow-lg ring-4 ring-[#F4B400]/20">
            {getInitials(teacher.fullName)}
          </div>
          <div>
            <h2 className="text-xl font-extrabold text-[#0B1B5B]">{teacher.fullName}</h2>
            <p className="mt-1 inline-flex items-center gap-1 font-mono text-xs font-semibold text-[#64748B]">
              <IdCard className="h-3.5 w-3.5" aria-hidden="true" />
              {teacher.employeeCode}
            </p>
          </div>
          <Badge variant={teacher.status === "ACTIVE" ? "success" : "neutral"}>
            {teacher.status}
          </Badge>
        </Card>

        <Card accent="indigo" className="p-6 lg:col-span-8 space-y-5">
          <dl className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            {detailRows.map((row) => {
              const Icon = row.icon;
              return (
                <div
                  key={row.label}
                  className="rounded-xl border border-[#E2E8F0] bg-[#F8FAFC] p-3.5"
                >
                  <dt className="flex items-center gap-1.5 text-[11px] font-semibold uppercase tracking-wide text-[#64748B]">
                    <Icon className="h-3.5 w-3.5 text-[#0B1B5B]/70" aria-hidden="true" />
                    {row.label}
                  </dt>
                  <dd className="mt-1 text-sm font-bold text-[#0F172A] break-all">
                    {row.value}
                  </dd>
                </div>
              );
            })}
          </dl>

          {teacher.bio && (
            <div className="rounded-xl border border-[#E2E8F0] bg-white p-4">
              <p className="text-[11px] font-semibold uppercase tracking-wide text-[#64748B]">
                {t.stage2.teachers.bio}
              </p>
              <p className="mt-1.5 text-sm text-[#334155] leading-relaxed">{teacher.bio}</p>
            </div>
          )}

          <p className="rounded-xl border border-[#C7D2FE] bg-[#E0E7FF]/45 p-3.5 text-xs font-medium text-[#0B1B5B]">
            {t.stage2.teacherPortal.readonlyNote}
          </p>
        </Card>

        <Card className="p-6 lg:col-span-12 space-y-4">
          <div className="flex items-center justify-between gap-2">
            <h2 className="text-base font-extrabold text-[#0B1B5B]">
              {t.stage2.teachers.assignmentsSection}
            </h2>
            <Badge variant="indigo">{teacher.assignments.length}</Badge>
          </div>
          {teacher.assignments.length === 0 ? (
            <p className="text-xs text-[#64748B]">{t.stage2.teachers.noAssignments}</p>
          ) : (
            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-3">
              {teacher.assignments.map((a) => (
                <div
                  key={a.id}
                  className="rounded-xl border border-[#E2E8F0] border-l-4 border-l-[#0B1B5B] bg-[#F8FAFC] p-4 space-y-2"
                >
                  <p className="text-sm font-extrabold text-[#0B1B5B]">
                    {a.courseName} ({a.courseCode})
                  </p>
                  <div className="flex flex-wrap gap-1.5">
                    <Badge variant="purple">{a.subjectName || t.stage2.teachers.allSubjects}</Badge>
                    <Badge variant="gold">{a.batchName || t.stage2.teachers.allBatches}</Badge>
                    <Badge variant="neutral">{a.academicYear}</Badge>
                  </div>
                </div>
              ))}
            </div>
          )}
        </Card>
      </div>
    </div>
  );
}
