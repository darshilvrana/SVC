"use client";

import React from "react";
import Link from "next/link";
import {
  BookOpen,
  GraduationCap,
  Users,
  Clock,
  ClipboardCheck,
  Layers,
  FileText,
  HelpCircle,
  BookMarked,
  CalendarDays,
  FolderOpen,
  ArrowRight,
  Sparkles,
} from "lucide-react";
import type { TeacherAssignmentItem } from "@/lib/db/teachers";
import { useI18n } from "@/components/providers/I18nProvider";
import { getInitials } from "@/lib/utils";
import { Badge, Card, EmptyState, StatCard } from "@/components/ui/primitives";
import { PortalHero } from "@/components/shared/PortalHero";
import {
  AnimatedNumber,
  RevealOnScroll,
  StaggerReveal,
} from "@/components/animation/MotionPrimitives";

export function TeacherDashboardView({
  fullName,
  metrics,
  todayClasses,
  recentStudents,
}: {
  fullName: string;
  assignments: TeacherAssignmentItem[];
  metrics: {
    assignedCourses: number;
    assignedSubjects: number;
    assignedBatches: number;
    authorizedStudents: number;
    todayPresent: number;
    todayAbsent: number;
  };
  todayClasses: {
    id: string;
    course_name: string;
    batch_name: string | null;
    subject_name: string;
    start_time: string;
    end_time: string;
    room: string | null;
  }[];
  recentStudents: {
    id: string;
    fullName: string;
    studentCode: string;
    courseName: string | null;
    batchName: string | null;
    attendancePercent: number | null;
  }[];
}) {
  const { t, locale } = useI18n();

  const quickActions = [
    { href: "/teacher/attendance", label: t.stage2.teacherPortal.attendance, icon: ClipboardCheck, color: "bg-[#ECFDF5] text-[#047857]" },
    { href: "/teacher/assignments", label: t.stage3.assignmentsNav, icon: FileText, color: "bg-[#EDE9FE] text-[#6D28D9]" },
    { href: "/teacher/exams", label: t.phase5b.examsNav, icon: GraduationCap, color: "bg-[#E0E7FF] text-[#0B1B5B]" },
    { href: "/teacher/questions", label: t.phase5b.questionsNav, icon: HelpCircle, color: "bg-[#FEF3C7] text-[#B45309]" },
    { href: "/teacher/chapters", label: t.phase5b.chaptersNav, icon: BookMarked, color: "bg-[#EFF6FF] text-[#1D4ED8]" },
    { href: "/teacher/documents", label: t.stage3.documentsNav, icon: FolderOpen, color: "bg-[#F1F5F9] text-[#334155]" },
    { href: "/teacher/timetable", label: t.nav.student.timetable, icon: Clock, color: "bg-[#E0E7FF] text-[#0B1B5B]" },
    { href: "/teacher/students", label: t.stage2.teacherPortal.myStudents, icon: Users, color: "bg-[#ECFDF5] text-[#047857]" },
  ];

  const todayMarked = metrics.todayPresent + metrics.todayAbsent;
  const todayPresentPct =
    todayMarked > 0 ? Math.round((metrics.todayPresent / todayMarked) * 100) : 0;

  const todayFormatted = new Intl.DateTimeFormat(
    locale === "gu" ? "gu-IN" : locale === "hi" ? "hi-IN" : "en-IN",
    { weekday: "short", day: "numeric", month: "short" }
  ).format(new Date());

  return (
    <div className="space-y-6">
      <PortalHero
        accent="teacher"
        eyebrow={
          <>
            <Sparkles className="h-3 w-3 text-[#7DD3FC]" aria-hidden="true" />
            <span>{t.stage2.teacherPortal.dashboardTitle} • {todayFormatted}</span>
          </>
        }
        title={fullName}
        subtitle={t.stage2.teacherPortal.dashboardSubtitle}
        avatar={
          <div className="flex h-14 w-14 sm:h-16 sm:w-16 items-center justify-center rounded-2xl border-2 border-[#38BDF8]/70 bg-white/12 text-lg sm:text-xl font-extrabold text-[#BAE6FD]">
            {getInitials(fullName)}
          </div>
        }
        actions={
          <div className="flex flex-wrap items-center justify-center gap-2.5">
            <Link
              href="/teacher/timetable"
              className="inline-flex min-h-[44px] items-center justify-center gap-2 rounded-xl border border-white/25 bg-white/10 px-4 py-2 text-xs font-bold text-white hover:bg-white/18 transition-colors svc-focus"
            >
              <Clock className="h-4 w-4 text-[#BAE6FD]" aria-hidden="true" />
              <span>{t.nav.student.timetable}</span>
            </Link>
            <Link
              href="/teacher/attendance"
              className="inline-flex min-h-[44px] items-center justify-center gap-2 rounded-xl bg-gradient-to-b from-[#FDE047] via-[#F4B400] to-[#E5A400] px-4 py-2 text-sm font-bold text-[#0B1B5B] ring-1 ring-inset ring-white/40 shadow-sm hover:brightness-105 transition-all svc-focus"
            >
              <ClipboardCheck className="h-4 w-4" aria-hidden="true" />
              <span>{t.stage2.teacherPortal.attendance}</span>
            </Link>
          </div>
        }
        meta={
          todayMarked > 0 ? (
            <div className="w-full max-w-md space-y-2">
              <div className="flex flex-wrap items-center justify-center gap-2 text-xs sm:justify-start">
                <span className="rounded-lg border border-[#34D399]/35 bg-[#059669]/20 px-3 py-1 font-semibold text-[#A7F3D0]">
                  {t.p2.attendance.present}: <strong className="svc-num">{metrics.todayPresent}</strong>
                </span>
                <span className="rounded-lg border border-[#F87171]/35 bg-[#DC2626]/20 px-3 py-1 font-semibold text-[#FECACA]">
                  {t.p2.attendance.absent}: <strong className="svc-num">{metrics.todayAbsent}</strong>
                </span>
                <span className="rounded-lg border border-white/15 bg-white/10 px-2.5 py-1 font-bold text-[#FDE68A] svc-num">
                  {todayPresentPct}%
                </span>
              </div>
              <div className="flex h-2 w-full overflow-hidden rounded-full bg-white/12">
                <div
                  className="h-full bg-[#10B981] transition-all duration-500"
                  style={{ width: `${todayPresentPct}%` }}
                />
                <div
                  className="h-full bg-[#EF4444] transition-all duration-500"
                  style={{ width: `${100 - todayPresentPct}%` }}
                />
              </div>
            </div>
          ) : undefined
        }
      />

      <StaggerReveal className="grid grid-cols-2 gap-3.5 sm:gap-4 lg:grid-cols-4">
        <StatCard
          label={t.stage2.teacherPortal.assignedCourses}
          value={<AnimatedNumber value={metrics.assignedCourses} locale={locale} />}
          icon={<GraduationCap className="h-5 w-5" />}
          accent="indigo"
        />
        <StatCard
          label={t.stage2.teacherPortal.assignedSubjects}
          value={<AnimatedNumber value={metrics.assignedSubjects} locale={locale} />}
          icon={<BookOpen className="h-5 w-5" />}
          accent="purple"
        />
        <StatCard
          label={t.stage2.teacherPortal.assignedBatches}
          value={<AnimatedNumber value={metrics.assignedBatches} locale={locale} />}
          icon={<Layers className="h-5 w-5" />}
          accent="gold"
        />
        <StatCard
          label={t.stage2.teacherPortal.authorizedStudents}
          value={<AnimatedNumber value={metrics.authorizedStudents} locale={locale} />}
          icon={<Users className="h-5 w-5" />}
          accent="success"
        />
      </StaggerReveal>

      <RevealOnScroll className="grid grid-cols-1 gap-5 lg:grid-cols-3">
        <Card accent="gold" className="lg:col-span-2 p-5 sm:p-6">
          <div className="mb-4 flex items-center justify-between gap-2 border-b border-[#E2E8F0]/80 pb-3">
            <div className="flex items-center gap-2.5">
              <span className="flex h-9 w-9 items-center justify-center rounded-xl bg-[#FEF3C7] text-[#B45309]">
                <Clock className="h-4 w-4" aria-hidden="true" />
              </span>
              <h2 className="text-base font-extrabold text-[#0B1B5B]">
                {t.stage2.teacherPortal.todayClasses}
              </h2>
              {todayClasses.length > 0 && (
                <Badge variant="gold">{todayClasses.length}</Badge>
              )}
            </div>
            <Link
              href="/teacher/classes"
              className="inline-flex min-h-[34px] items-center gap-1 rounded-full border border-[#E2E8F0] bg-[#F8FAFC] px-3 text-[11px] font-bold text-[#0B1B5B] hover:bg-[#E0E7FF]/50 svc-focus"
            >
              <span>{t.common.viewAll}</span>
              <ArrowRight className="h-3 w-3" aria-hidden="true" />
            </Link>
          </div>
          {todayClasses.length === 0 ? (
            <EmptyState
              icon={<Clock className="h-5 w-5" />}
              title={t.stage2.teacherPortal.todayClasses}
              description={t.stage2.teacherPortal.noTodayClasses}
              className="py-8"
            />
          ) : (
            <ul className="space-y-2.5">
              {todayClasses.map((c) => (
                <li key={c.id}>
                  <Link
                    href="/teacher/attendance"
                    className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-[#E2E8F0] border-l-4 border-l-[#0B1B5B] bg-[#F8FAFC] px-4 py-3 transition-colors hover:border-[#0B1B5B]/30 hover:bg-white svc-focus"
                  >
                    <div className="min-w-0">
                      <p className="text-sm font-extrabold text-[#0B1B5B] truncate">{c.subject_name}</p>
                      <p className="text-xs text-[#64748B] truncate">
                        {c.course_name}
                        {c.batch_name ? ` • ${c.batch_name}` : ""}
                        {c.room ? ` • ${c.room}` : ""}
                      </p>
                    </div>
                    <Badge variant="gold">
                      <span className="svc-num">{c.start_time} – {c.end_time}</span>
                    </Badge>
                  </Link>
                </li>
              ))}
            </ul>
          )}
        </Card>

        <Card accent="indigo" className="p-5 sm:p-6">
          <div className="mb-4 flex flex-col items-center gap-2 text-center">
            <span className="flex h-10 w-10 items-center justify-center rounded-2xl border border-[#C7D2FE] bg-gradient-to-br from-[#E0E7FF] to-white text-[#0B1B5B] shadow-xs">
              <CalendarDays className="h-4.5 w-4.5" aria-hidden="true" />
            </span>
            <h2 className="text-base font-extrabold tracking-tight text-[#0B1B5B]">
              {t.student.quickLinks}
            </h2>
            <span
              className="h-0.5 w-10 rounded-full bg-gradient-to-r from-[#0B1B5B] via-[#F4B400] to-[#8B5CF6]"
              aria-hidden="true"
            />
          </div>
          <div className="grid grid-cols-2 gap-2.5">
            {quickActions.map((item) => {
              const Icon = item.icon;
              return (
                <Link
                  key={item.href}
                  href={item.href}
                  className="group flex min-h-[82px] flex-col items-center justify-center gap-2 rounded-2xl border border-[#E2E8F0] bg-gradient-to-b from-white to-[#F8FAFC] p-3 text-center shadow-xs transition-all duration-200 hover:-translate-y-0.5 hover:border-[#0B1B5B]/30 hover:shadow-[0_10px_24px_-10px_rgba(11,27,91,0.18)] svc-focus"
                >
                  <span className={`flex h-9 w-9 items-center justify-center rounded-xl shadow-xs transition-transform duration-200 group-hover:scale-110 ${item.color}`}>
                    <Icon className="h-4 w-4" aria-hidden="true" />
                  </span>
                  <span className="text-[11px] font-bold text-[#0F172A] leading-tight group-hover:text-[#0B1B5B]">
                    {item.label}
                  </span>
                </Link>
              );
            })}
          </div>
        </Card>
      </RevealOnScroll>

      <RevealOnScroll>
        <Card accent="purple" className="p-5 sm:p-6">
          <div className="mb-4 flex items-center justify-between gap-2 border-b border-[#E2E8F0]/80 pb-3">
            <div className="flex items-center gap-2.5">
              <span className="flex h-9 w-9 items-center justify-center rounded-xl bg-[#ECFDF5] text-[#047857]">
                <Users className="h-4 w-4" aria-hidden="true" />
              </span>
              <h2 className="text-base font-extrabold text-[#0B1B5B]">
                {t.stage2.teacherPortal.recentStudents}
              </h2>
            </div>
            <Link
              href="/teacher/students"
              className="inline-flex min-h-[34px] items-center gap-1 rounded-full border border-[#E2E8F0] bg-[#F8FAFC] px-3 text-[11px] font-bold text-[#0B1B5B] hover:bg-[#E0E7FF]/50 svc-focus"
            >
              <span>{t.common.viewAll}</span>
              <ArrowRight className="h-3 w-3" aria-hidden="true" />
            </Link>
          </div>
          {recentStudents.length === 0 ? (
            <EmptyState
              icon={<Users className="h-5 w-5" />}
              title={t.stage2.teacherPortal.noStudentsTitle}
              description={t.stage2.teacherPortal.noStudentsBody}
              className="py-8"
            />
          ) : (
            <div className="grid grid-cols-1 gap-2.5 md:grid-cols-2 lg:grid-cols-3">
              {recentStudents.map((s) => (
                <div
                  key={s.id}
                  className="flex items-center justify-between gap-3 rounded-xl border border-[#E2E8F0] bg-[#F8FAFC] p-3.5 hover:border-[#0B1B5B]/25 hover:bg-white transition-colors"
                >
                  <div className="flex items-center gap-3 min-w-0">
                    <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-[#0B1B5B] text-[11px] font-bold text-[#F4B400]">
                      {getInitials(s.fullName)}
                    </div>
                    <div className="min-w-0">
                      <p className="truncate text-sm font-bold text-[#0F172A]">{s.fullName}</p>
                      <p className="truncate font-mono text-[11px] text-[#64748B]">
                        {s.studentCode} • {s.courseName || "—"}
                      </p>
                    </div>
                  </div>
                  <Badge
                    variant={
                      s.attendancePercent !== null && s.attendancePercent >= 75
                        ? "success"
                        : s.attendancePercent !== null
                        ? "warning"
                        : "neutral"
                    }
                  >
                    <span className="svc-num">
                      {s.attendancePercent !== null ? `${s.attendancePercent}%` : "—"}
                    </span>
                  </Badge>
                </div>
              ))}
            </div>
          )}
        </Card>
      </RevealOnScroll>
    </div>
  );
}
