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
import { AnimatedNumber, StaggerReveal } from "@/components/animation/MotionPrimitives";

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
  ];

  const todayMarked = metrics.todayPresent + metrics.todayAbsent;

  return (
    <div className="space-y-6">
      <PortalHero
        accent="teacher"
        eyebrow={
          <>
            <Sparkles className="h-3 w-3 text-[#7DD3FC]" aria-hidden="true" />
            <span>{t.stage2.teacherPortal.dashboardTitle}</span>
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
          <Link
            href="/teacher/attendance"
            className="inline-flex min-h-[44px] items-center justify-center gap-2 rounded-xl bg-[#F4B400] px-4 py-2 text-sm font-bold text-[#0B1B5B] shadow-sm hover:bg-[#E0A500] transition-colors svc-focus"
          >
            <ClipboardCheck className="h-4 w-4" aria-hidden="true" />
            <span>{t.stage2.teacherPortal.attendance}</span>
          </Link>
        }
        meta={
          todayMarked > 0 ? (
            <div className="flex flex-wrap items-center gap-2 text-xs">
              <span className="rounded-lg border border-white/12 bg-white/10 px-3 py-1.5 font-semibold text-[#A7F3D0]">
                {t.p2.attendance.present}: <strong className="tabular-nums">{metrics.todayPresent}</strong>
              </span>
              <span className="rounded-lg border border-white/12 bg-white/10 px-3 py-1.5 font-semibold text-[#FECACA]">
                {t.p2.attendance.absent}: <strong className="tabular-nums">{metrics.todayAbsent}</strong>
              </span>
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

      <div className="grid grid-cols-1 gap-5 lg:grid-cols-3">
        <Card accent="gold" className="lg:col-span-2 p-5 sm:p-6">
          <div className="mb-4 flex items-center justify-between gap-2">
            <div className="flex items-center gap-2.5">
              <span className="flex h-8 w-8 items-center justify-center rounded-lg bg-[#FEF3C7] text-[#B45309]">
                <Clock className="h-4 w-4" aria-hidden="true" />
              </span>
              <h2 className="text-base font-extrabold text-[#0B1B5B]">
                {t.stage2.teacherPortal.todayClasses}
              </h2>
            </div>
            <Link
              href="/teacher/classes"
              className="inline-flex min-h-[36px] items-center gap-1 rounded-lg px-2 text-xs font-bold text-[#0B1B5B] hover:bg-[#E0E7FF]/50"
            >
              <span>{t.common.viewAll}</span>
              <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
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
                <li
                  key={c.id}
                  className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-[#E2E8F0] border-l-4 border-l-[#0B1B5B] bg-[#F8FAFC] px-4 py-3"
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
                    {c.start_time} – {c.end_time}
                  </Badge>
                </li>
              ))}
            </ul>
          )}
        </Card>

        <Card accent="indigo" className="p-5 sm:p-6">
          <div className="mb-5 flex flex-col items-center gap-2 text-center">
            <span className="flex h-10 w-10 items-center justify-center rounded-2xl border border-[#C7D2FE] bg-gradient-to-br from-[#E0E7FF] to-white text-[#0B1B5B] shadow-xs">
              <CalendarDays className="h-4.5 w-4.5" aria-hidden="true" />
            </span>
            <h2 className="text-lg font-extrabold tracking-tight text-[#0B1B5B]">Quick Actions</h2>
            <span
              className="h-0.5 w-10 rounded-full bg-gradient-to-r from-[#0B1B5B] via-[#F4B400] to-[#8B5CF6]"
              aria-hidden="true"
            />
          </div>
          <div className="grid grid-cols-2 gap-3">
            {quickActions.map((item) => {
              const Icon = item.icon;
              return (
                <Link
                  key={item.href}
                  href={item.href}
                  className="group flex min-h-[92px] flex-col items-center justify-center gap-2.5 rounded-2xl border border-[#E2E8F0] bg-gradient-to-b from-white to-[#F8FAFC] p-3.5 text-center shadow-xs transition-all duration-200 hover:-translate-y-0.5 hover:border-[#0B1B5B]/30 hover:shadow-[0_10px_24px_-10px_rgba(11,27,91,0.18)] svc-focus"
                >
                  <span className={`flex h-10 w-10 items-center justify-center rounded-2xl shadow-xs transition-transform duration-200 group-hover:scale-110 ${item.color}`}>
                    <Icon className="h-5 w-5" aria-hidden="true" />
                  </span>
                  <span className="text-xs font-bold text-[#0F172A] leading-tight group-hover:text-[#0B1B5B]">
                    {item.label}
                  </span>
                </Link>
              );
            })}
          </div>
        </Card>
      </div>

      <Card className="p-5 sm:p-6">
        <div className="mb-4 flex items-center justify-between gap-2">
          <div className="flex items-center gap-2.5">
            <span className="flex h-8 w-8 items-center justify-center rounded-lg bg-[#ECFDF5] text-[#047857]">
              <Users className="h-4 w-4" aria-hidden="true" />
            </span>
            <h2 className="text-base font-extrabold text-[#0B1B5B]">
              {t.stage2.teacherPortal.recentStudents}
            </h2>
          </div>
          <Link
            href="/teacher/students"
            className="inline-flex min-h-[36px] items-center gap-1 rounded-lg px-2 text-xs font-bold text-[#0B1B5B] hover:bg-[#E0E7FF]/50"
          >
            <span>{t.common.viewAll}</span>
            <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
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
                  {s.attendancePercent !== null ? `${s.attendancePercent}%` : "—"}
                </Badge>
              </div>
            ))}
          </div>
        )}
      </Card>
    </div>
  );
}
