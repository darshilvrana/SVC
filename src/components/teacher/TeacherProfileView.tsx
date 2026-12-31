"use client";

import React from "react";
import Link from "next/link";
import {
  Award,
  Briefcase,
  CalendarDays,
  IdCard,
  Mail,
  Phone,
  Settings,
  User,
  ArrowRight,
  GraduationCap,
} from "lucide-react";
import type { TeacherDetail } from "@/lib/db/teachers";
import { useI18n } from "@/components/providers/I18nProvider";
import { formatDate, getInitials } from "@/lib/utils";
import { Badge, Card, EmptyState, PageHeader } from "@/components/ui/primitives";

export function TeacherProfileView({ teacher }: { teacher: TeacherDetail }) {
  const { t, locale } = useI18n();

  const detailRows = [
    { label: "Username", value: `@${teacher.username}`, icon: User },
    { label: t.stage2.teachers.joinedAt, value: formatDate(teacher.joinedAt, locale), icon: CalendarDays },
    { label: t.stage2.teachers.specialization, value: teacher.specialization || t.common.notSet, icon: Briefcase },
    { label: t.stage2.teachers.qualification, value: teacher.qualification || t.common.notSet, icon: Award },
    { label: t.student.phone, value: teacher.phone || t.common.notSet, icon: Phone },
    { label: t.student.email, value: teacher.email || t.common.notSet, icon: Mail },
  ];

  return (
    <div className="mx-auto max-w-5xl space-y-6">
      <PageHeader
        title={t.stage2.teacherPortal.profileTitle}
        subtitle={t.stage2.teacherPortal.profileSubtitle}
        badge={<Badge variant="indigo">{t.common.readOnly}</Badge>}
        action={
          <Link
            href="/teacher/settings"
            className="inline-flex min-h-[40px] items-center gap-2 rounded-full border border-[#E2E8F0] bg-white px-4 py-1.5 text-xs font-bold text-[#0B1B5B] shadow-xs transition-all hover:border-[#0B1B5B]/30 hover:bg-[#F8FAFC] svc-focus"
          >
            <Settings className="h-3.5 w-3.5 text-[#0B1B5B]" aria-hidden="true" />
            <span>{t.nav.student.settings}</span>
            <ArrowRight className="h-3.5 w-3.5 text-[#64748B]" aria-hidden="true" />
          </Link>
        }
      />

      <div className="grid grid-cols-1 gap-5 lg:grid-cols-12">
        {/* Digital Teacher Identity Showcase Card (GPU-free radial glow) */}
        <div className="relative overflow-hidden rounded-3xl bg-svc-gradient-deep p-7 lg:col-span-4 flex flex-col items-center justify-center text-center gap-4 text-white shadow-[0_18px_40px_-16px_rgba(11,27,91,0.48)]">
          <span
            className="pointer-events-none absolute inset-x-0 top-0 h-[2px] bg-gradient-to-r from-transparent via-[#F4B400]/80 to-transparent"
            aria-hidden="true"
          />
          <div
            className="svc-glow-gold pointer-events-none absolute -top-14 -right-14 h-44 w-44 rounded-full opacity-55"
            aria-hidden="true"
          />
          <div className="relative flex h-24 w-24 items-center justify-center rounded-3xl border-2 border-[#F4B400]/75 bg-white/12 text-3xl font-extrabold text-[#FDE68A] shadow-lg ring-4 ring-[#F4B400]/15">
            {getInitials(teacher.fullName)}
          </div>
          <div className="relative space-y-1.5">
            <h2 className="text-xl font-extrabold tracking-tight capitalize text-white">
              {teacher.fullName}
            </h2>
            <p className="inline-flex items-center justify-center gap-1.5 rounded-full border border-white/15 bg-white/10 px-3 py-1 font-mono text-xs font-semibold text-[#FDE68A] svc-num">
              <IdCard className="h-3.5 w-3.5 text-[#F4B400]" aria-hidden="true" />
              {teacher.employeeCode}
            </p>
          </div>
          <Badge variant={teacher.status === "ACTIVE" ? "success" : "neutral"}>
            {teacher.status === "ACTIVE" ? t.common.active : teacher.status}
          </Badge>
        </div>

        {/* Personal & Account Information Card */}
        <Card accent="indigo" className="p-6 lg:col-span-8 space-y-5">
          <div className="flex flex-col items-center gap-1.5 text-center">
            <h2 className="text-base font-extrabold tracking-tight text-[#0B1B5B]">
              {t.student.personalInfo}
            </h2>
            <span
              className="h-0.5 w-10 rounded-full bg-gradient-to-r from-[#0B1B5B] via-[#F4B400] to-[#8B5CF6]"
              aria-hidden="true"
            />
          </div>

          <dl className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            {detailRows.map((row) => {
              const Icon = row.icon;
              return (
                <div
                  key={row.label}
                  className="rounded-xl border border-[#E2E8F0] bg-[#F8FAFC] p-3.5 text-center transition-colors hover:border-[#0B1B5B]/20 sm:text-left"
                >
                  <dt className="flex items-center justify-center gap-1.5 text-[11px] font-bold tracking-wide text-[#64748B] sm:justify-start">
                    <Icon className="h-3.5 w-3.5 text-[#0B1B5B]/70" aria-hidden="true" />
                    <span>{row.label}</span>
                  </dt>
                  <dd className="mt-1 text-sm font-bold text-[#0F172A] break-all">
                    {row.value}
                  </dd>
                </div>
              );
            })}
          </dl>

          {teacher.bio && (
            <div className="rounded-xl border border-[#E2E8F0] bg-white p-4 text-center sm:text-left">
              <p className="text-[11px] font-bold tracking-wide text-[#64748B]">
                {t.stage2.teachers.bio}
              </p>
              <p className="mt-1.5 text-sm text-[#334155] leading-relaxed">{teacher.bio}</p>
            </div>
          )}

          <p className="rounded-xl border border-[#C7D2FE] bg-[#E0E7FF]/45 p-3.5 text-center text-xs font-medium text-[#0B1B5B]">
            {t.stage2.teacherPortal.readonlyNote}
          </p>
        </Card>

        {/* Class Assignments Card */}
        <Card className="p-6 lg:col-span-12 space-y-4">
          <div className="flex flex-col items-center gap-2 text-center">
            <div className="flex items-center gap-2">
              <h2 className="text-base font-extrabold tracking-tight text-[#0B1B5B]">
                {t.stage2.teachers.assignmentsSection}
              </h2>
              <Badge variant="indigo">{teacher.assignments.length}</Badge>
            </div>
            <span
              className="h-0.5 w-10 rounded-full bg-gradient-to-r from-[#0B1B5B] via-[#F4B400] to-[#8B5CF6]"
              aria-hidden="true"
            />
          </div>

          {teacher.assignments.length === 0 ? (
            <EmptyState
              icon={<GraduationCap className="h-5 w-5" />}
              title="No Class Assignments Yet"
              description={t.stage2.teachers.noAssignments}
              className="py-8"
            />
          ) : (
            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-3">
              {teacher.assignments.map((a) => (
                <div
                  key={a.id}
                  className="rounded-xl border border-[#E2E8F0] border-l-4 border-l-[#0B1B5B] bg-[#F8FAFC] p-4 space-y-2 transition-colors hover:border-[#0B1B5B]/25 hover:bg-white"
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
