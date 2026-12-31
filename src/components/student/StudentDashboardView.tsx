"use client";

import React from "react";
import Link from "next/link";
import {
  Clock,
  CalendarDays,
  Wallet,
  Megaphone,
  ClipboardCheck,
  BookOpen,
  GraduationCap,
  FolderOpen,
  ArrowRight,
  UserCheck,
  Sparkles,
  FileText,
  BarChart3,
  User,
} from "lucide-react";
import type { FeeSummary, SessionUser } from "@/lib/types";
import { useI18n } from "@/components/providers/I18nProvider";
import { formatCurrencyINR, getInitials } from "@/lib/utils";
import { Badge, Card, EmptyState, ProgressBar } from "@/components/ui/primitives";
import { ProgressRing } from "@/components/ui/ProgressRing";
import { PortalHero } from "@/components/shared/PortalHero";
import {
  AnimatedNumber,
  RevealOnScroll,
  StaggerReveal,
} from "@/components/animation/MotionPrimitives";

export function StudentDashboardView({
  user,
  feeSummary,
  attendance = { present: 0, absent: 0, total: 0, percentage: 0 },
  todayTimetable = [],
  schedules = [],
  announcements = [],
}: {
  user: SessionUser;
  feeSummary: FeeSummary;
  attendance?: { present: number; absent: number; total: number; percentage: number };
  todayTimetable?: { id: string; start_time: string; end_time: string; subject_en: string; room: string | null }[];
  schedules?: { id: string; title_en: string; event_type: string; event_date: string }[];
  announcements?: { id: string; title_en: string; is_important: number; published_at: string }[];
}) {
  const { t, locale } = useI18n();

  const feeStatusLabel =
    feeSummary.status === "PAID"
      ? t.student.feeStatusPaid
      : feeSummary.status === "PARTIAL"
      ? t.student.feeStatusPartial
      : feeSummary.status === "UNPAID"
      ? t.student.feeStatusUnpaid
      : t.student.feeStatusNotSet;

  const feeStatusVariant =
    feeSummary.status === "PAID"
      ? "success"
      : feeSummary.status === "PARTIAL"
      ? "warning"
      : feeSummary.status === "UNPAID"
      ? "danger"
      : "neutral";

  const quickLinks = [
    { href: "/student/my-class", label: t.nav.student.myClass, icon: BookOpen, color: "bg-[#E0E7FF] text-[#0B1B5B]" },
    { href: "/student/attendance", label: t.nav.student.attendance, icon: ClipboardCheck, color: "bg-[#F3E8FF] text-[#6D28D9]" },
    { href: "/student/assignments", label: t.stage3.assignmentsNav, icon: FileText, color: "bg-[#EDE9FE] text-[#6D28D9]" },
    { href: "/student/exams", label: t.phase5b.examsNav, icon: GraduationCap, color: "bg-[#EFF6FF] text-[#1D4ED8]" },
    { href: "/student/analytics", label: t.phase5b.analyticsNav, icon: BarChart3, color: "bg-[#ECFDF5] text-[#047857]" },
    { href: "/student/materials", label: t.nav.student.materials, icon: FolderOpen, color: "bg-[#FFFBEB] text-[#B45309]" },
    { href: "/student/fees", label: t.nav.student.fees, icon: Wallet, color: "bg-[#FEF3C7] text-[#92400E]" },
    { href: "/student/profile", label: t.nav.student.profile, icon: User, color: "bg-[#F1F5F9] text-[#334155]" },
  ];

  const todayFormatted = new Intl.DateTimeFormat(
    locale === "gu" ? "gu-IN" : locale === "hi" ? "hi-IN" : "en-IN",
    { weekday: "short", day: "numeric", month: "short" }
  ).format(new Date());

  return (
    <div className="space-y-6">
      {/* Learning-Focused Student Hero (GPU-free crisp surfaces) */}
      <PortalHero
        accent="student"
        eyebrow={
          <>
            <Sparkles className="h-3 w-3 text-[#F4B400]" aria-hidden="true" />
            <span>{t.student.welcome} • {todayFormatted}</span>
          </>
        }
        title={user.fullName}
        subtitle={t.student.dashboardSubtitle}
        avatar={
          <div className="relative flex h-16 w-16 sm:h-[72px] sm:w-[72px] items-center justify-center rounded-2xl border-2 border-[#F4B400]/80 bg-gradient-to-br from-white/18 to-white/6 text-xl sm:text-2xl font-extrabold text-[#FDE68A] shadow-[0_0_28px_-6px_rgba(244,180,0,0.45)] ring-4 ring-[#F4B400]/12">
            {getInitials(user.fullName)}
          </div>
        }
        actions={
          <div className="grid grid-cols-2 gap-2.5 sm:gap-3 w-full max-w-xs sm:max-w-sm">
            <div className="rounded-2xl border border-white/16 bg-white/10 px-4 py-2.5 text-center shadow-inner">
              <span className="block text-[10px] font-bold uppercase tracking-[0.12em] text-[#FDE68A]">
                {t.student.studentId}
              </span>
              <span className="mt-0.5 block font-mono text-xs sm:text-sm font-bold text-white svc-num">
                {user.studentCode || user.username}
              </span>
            </div>
            <div className="rounded-2xl border border-white/16 bg-white/10 px-4 py-2.5 text-center shadow-inner">
              <span className="block text-[10px] font-bold uppercase tracking-[0.12em] text-[#FDE68A]">
                {t.common.academicYear}
              </span>
              <span className="mt-0.5 block text-xs sm:text-sm font-bold text-white svc-num">
                {user.academicYear || "2026-27"}
              </span>
            </div>
          </div>
        }
        meta={
          <div className="grid w-full grid-cols-1 gap-2.5 sm:grid-cols-3 text-center">
            <div className="rounded-xl bg-white/9 px-3.5 py-2.5 border border-white/14">
              <span className="block text-[10px] font-bold uppercase tracking-[0.1em] text-[#FDE68A]/90">
                {t.common.category}
              </span>
              <span className="mt-0.5 block text-xs font-bold text-white">
                {user.categoryName || t.common.notAssigned}
              </span>
            </div>
            <div className="rounded-xl bg-white/9 px-3.5 py-2.5 border border-white/14">
              <span className="block text-[10px] font-bold uppercase tracking-[0.1em] text-[#FDE68A]/90">
                {t.common.course}
              </span>
              <span className="mt-0.5 block text-xs font-bold text-white">
                {user.courseName || t.common.notAssigned}
              </span>
            </div>
            <div className="rounded-xl bg-white/9 px-3.5 py-2.5 border border-white/14">
              <span className="block text-[10px] font-bold uppercase tracking-[0.1em] text-[#FDE68A]/90">
                {t.common.batch}
              </span>
              <span className="mt-0.5 block text-xs font-bold text-white">
                {user.batchName || t.common.notAssigned}
              </span>
            </div>
          </div>
        }
      />

      {/* Compact Real-Data Pulse Strip */}
      <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
        <Link
          href="/student/attendance"
          className="group svc-card svc-card-hover flex flex-col items-center gap-1 p-3.5 text-center svc-focus"
        >
          <span className="flex h-8 w-8 items-center justify-center rounded-xl bg-[#EDE9FE] text-[#6D28D9] transition-transform group-hover:scale-105">
            <ClipboardCheck className="h-4 w-4" aria-hidden="true" />
          </span>
          <span className="svc-num text-lg font-black text-[#0B1B5B]">{attendance.percentage}%</span>
          <span className="text-[10.5px] font-semibold text-[#64748B] truncate max-w-full">
            {t.student.attendancePercent}
          </span>
        </Link>

        <Link
          href="/student/fees"
          className="group svc-card svc-card-hover flex flex-col items-center gap-1 p-3.5 text-center svc-focus"
        >
          <span className="flex h-8 w-8 items-center justify-center rounded-xl bg-[#FEF3C7] text-[#B45309] transition-transform group-hover:scale-105">
            <Wallet className="h-4 w-4" aria-hidden="true" />
          </span>
          <span className="svc-num text-lg font-black text-[#0B1B5B]">{feeSummary.progressPercent}%</span>
          <span className="text-[10.5px] font-semibold text-[#64748B] truncate max-w-full">
            {t.student.feeProgress}
          </span>
        </Link>

        <Link
          href="/student/timetable"
          className="group svc-card svc-card-hover flex flex-col items-center gap-1 p-3.5 text-center svc-focus"
        >
          <span className="flex h-8 w-8 items-center justify-center rounded-xl bg-[#E0E7FF] text-[#0B1B5B] transition-transform group-hover:scale-105">
            <Clock className="h-4 w-4" aria-hidden="true" />
          </span>
          <span className="svc-num text-lg font-black text-[#0B1B5B]">{todayTimetable.length}</span>
          <span className="text-[10.5px] font-semibold text-[#64748B] truncate max-w-full">
            {t.student.todaysTimetable}
          </span>
        </Link>

        <Link
          href="/student/announcements"
          className="group svc-card svc-card-hover flex flex-col items-center gap-1 p-3.5 text-center svc-focus"
        >
          <span className="flex h-8 w-8 items-center justify-center rounded-xl bg-[#ECFDF5] text-[#047857] transition-transform group-hover:scale-105">
            <Megaphone className="h-4 w-4" aria-hidden="true" />
          </span>
          <span className="svc-num text-lg font-black text-[#0B1B5B]">{announcements.length}</span>
          <span className="text-[10.5px] font-semibold text-[#64748B] truncate max-w-full">
            {t.student.recentAnnouncements}
          </span>
        </Link>
      </div>

      {/* Main Summary Grid */}
      <StaggerReveal className="grid grid-cols-1 gap-5 lg:grid-cols-3">
        {/* Fee Summary Card */}
        <Card data-svc-stagger accent="gold" className="lg:col-span-2 flex flex-col justify-between gap-6">
          <div className="flex flex-col items-center gap-2.5 text-center">
            <div className="space-y-1 max-w-lg">
              <h2 className="text-lg font-extrabold tracking-tight text-[#0B1B5B]">
                {t.student.feeProgress}
              </h2>
              <p className="text-xs leading-relaxed text-[#64748B]">
                {t.student.feeNote}
              </p>
            </div>
            <Badge variant={feeStatusVariant} className="px-3 py-1 text-xs shadow-xs">
              {feeStatusLabel}
            </Badge>
          </div>

          <div className="grid grid-cols-1 gap-3 sm:grid-cols-3 text-center">
            <div className="relative overflow-hidden rounded-2xl border border-[#CBD5E1]/70 bg-gradient-to-b from-[#F8FAFC] to-white p-4 shadow-xs transition-all hover:-translate-y-0.5 hover:border-[#0B1B5B]/25 hover:shadow-md">
              <span className="pointer-events-none absolute inset-x-0 top-0 h-1 bg-gradient-to-r from-[#0B1B5B]/70 via-[#3B82F6]/60 to-[#0B1B5B]/70" aria-hidden="true" />
              <p className="text-[11px] font-bold tracking-wide text-[#475569]">
                {t.student.totalFees}
              </p>
              <p className="mt-1.5 text-2xl font-black tracking-tight text-[#0B1B5B] svc-num">
                <AnimatedNumber
                  value={feeSummary.totalFees}
                  locale={locale}
                  formatter={(v) => formatCurrencyINR(v, locale)}
                />
              </p>
            </div>
            <div className="relative overflow-hidden rounded-2xl border border-[#A7F3D0] bg-gradient-to-b from-[#ECFDF5] to-white p-4 shadow-xs transition-all hover:-translate-y-0.5 hover:shadow-md">
              <span className="pointer-events-none absolute inset-x-0 top-0 h-1 bg-gradient-to-r from-[#059669] via-[#10B981] to-[#059669]" aria-hidden="true" />
              <p className="text-[11px] font-bold tracking-wide text-[#065F46]">
                {t.student.paidFees}
              </p>
              <p className="mt-1.5 text-2xl font-black tracking-tight text-[#047857] svc-num">
                <AnimatedNumber
                  value={feeSummary.paidFees}
                  locale={locale}
                  formatter={(v) => formatCurrencyINR(v, locale)}
                />
              </p>
            </div>
            <div className="relative overflow-hidden rounded-2xl border border-[#FDE68A] bg-gradient-to-b from-[#FFFBEB] to-white p-4 shadow-xs transition-all hover:-translate-y-0.5 hover:shadow-md">
              <span className="pointer-events-none absolute inset-x-0 top-0 h-1 bg-gradient-to-r from-[#F4B400] via-[#FBBF24] to-[#D97706]" aria-hidden="true" />
              <p className="text-[11px] font-bold tracking-wide text-[#92400E]">
                {t.student.remainingFees}
              </p>
              <p className="mt-1.5 text-2xl font-black tracking-tight text-[#B45309] svc-num">
                <AnimatedNumber
                  value={feeSummary.remainingFees}
                  locale={locale}
                  formatter={(v) => formatCurrencyINR(v, locale)}
                />
              </p>
            </div>
          </div>

          <div className="space-y-3">
            <ProgressBar value={feeSummary.progressPercent} tone="gold" className="h-3" />
            <div className="flex flex-col items-center gap-2.5 sm:flex-row sm:justify-between">
              <span className="inline-flex items-center rounded-full border border-[#FDE68A] bg-[#FFFBEB] px-3 py-1 text-xs font-extrabold text-[#92400E] svc-num">
                {feeSummary.progressPercent}% {t.student.paidFees}
              </span>
              <Link
                href="/student/fees"
                className="group inline-flex min-h-[40px] items-center gap-1.5 rounded-full border border-[#E2E8F0] bg-[#F8FAFC] px-4 text-xs font-bold text-[#0B1B5B] transition-all hover:border-[#0B1B5B]/30 hover:bg-[#E0E7FF]/50 svc-focus"
              >
                <span>{t.common.viewAll}</span>
                <ArrowRight className="h-3.5 w-3.5 transition-transform group-hover:translate-x-0.5" aria-hidden="true" />
              </Link>
            </div>
          </div>
        </Card>

        {/* Attendance Overview Card */}
        <Card data-svc-stagger accent="purple" className="flex flex-col items-center justify-between text-center gap-4">
          <div className="flex flex-col items-center gap-2">
            <Link
              href="/student/attendance"
              className="flex h-10 w-10 items-center justify-center rounded-2xl border border-[#DDD6FE] bg-[#EDE9FE] text-[#6D28D9] shadow-xs hover:bg-[#DDD6FE] transition-colors svc-focus"
              aria-label={t.student.attendanceOverview}
            >
              <ClipboardCheck className="h-4.5 w-4.5" aria-hidden="true" />
            </Link>
            <h2 className="text-lg font-extrabold tracking-tight text-[#0B1B5B]">
              {t.student.attendanceOverview}
            </h2>
          </div>

          <ProgressRing
            value={attendance.percentage}
            size={152}
            strokeWidth={12}
            color="#8B5CF6"
            colorEnd="#F4B400"
            label={t.student.attendancePercent}
          />

          <div className="w-full grid grid-cols-2 gap-2.5 text-xs">
            <div className="rounded-xl border border-[#A7F3D0] bg-[#ECFDF5] py-2.5 px-3">
              <span className="block text-[#065F46] font-semibold">{t.student.presentDays}</span>
              <span className="mt-0.5 block text-base font-extrabold text-[#047857] svc-num">{attendance.present}</span>
            </div>
            <div className="rounded-xl border border-[#FECACA] bg-[#FEF2F2] py-2.5 px-3">
              <span className="block text-[#991B1B] font-semibold">{t.student.absentDays}</span>
              <span className="mt-0.5 block text-base font-extrabold text-[#B91C1C] svc-num">{attendance.absent}</span>
            </div>
          </div>

          <div className="w-full flex items-center justify-between gap-2 border-t border-[#E2E8F0] pt-3">
            <span className="text-[11px] font-medium text-[#64748B] truncate">
              {attendance.total > 0 ? `${t.p2.attendance.totalSessions}: ${attendance.total}` : t.student.noAttendanceBody}
            </span>
            <Link
              href="/student/attendance-calendar"
              className="shrink-0 text-[11px] font-bold text-[#6D28D9] hover:underline svc-focus rounded"
            >
              {t.common.viewAll}
            </Link>
          </div>
        </Card>
      </StaggerReveal>

      {/* Secondary Panels: Today's Timetable & Upcoming Schedules */}
      <RevealOnScroll className="grid grid-cols-1 gap-5 lg:grid-cols-2">
        <Card accent="indigo">
          <div className="mb-4 flex items-center justify-between gap-2 border-b border-[#E2E8F0]/80 pb-3">
            <div className="flex items-center gap-2.5">
              <span className="flex h-9 w-9 items-center justify-center rounded-xl bg-[#E0E7FF] text-[#0B1B5B]">
                <Clock className="h-4 w-4" aria-hidden="true" />
              </span>
              <h2 className="text-base font-extrabold text-[#0B1B5B]">{t.student.todaysTimetable}</h2>
            </div>
            <Link
              href="/student/timetable"
              className="inline-flex min-h-[32px] items-center gap-1 rounded-full border border-[#E2E8F0] bg-[#F8FAFC] px-3 text-[11px] font-bold text-[#0B1B5B] hover:bg-[#E0E7FF]/50 svc-focus"
            >
              <span>{t.common.viewAll}</span>
              <ArrowRight className="h-3 w-3" aria-hidden="true" />
            </Link>
          </div>
          {todayTimetable.length === 0 ? (
            <EmptyState
              icon={<Clock className="h-5 w-5" />}
              title={t.student.noTimetableTitle}
              description={t.student.noTimetableBody}
              className="py-8"
            />
          ) : (
            <ul className="space-y-2">
              {todayTimetable.map((item) => (
                <li
                  key={item.id}
                  className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-[#E2E8F0] border-l-4 border-l-[#0B1B5B] bg-[#F8FAFC] px-3.5 py-3 text-xs transition-colors hover:bg-[#E0E7FF]/25"
                >
                  <span className="font-bold text-[#0B1B5B] truncate">{item.subject_en}</span>
                  <span className="shrink-0 font-semibold text-[#475569] svc-num">
                    {item.start_time} – {item.end_time}{item.room ? ` • ${item.room}` : ""}
                  </span>
                </li>
              ))}
            </ul>
          )}
        </Card>

        <Card accent="purple">
          <div className="mb-4 flex items-center justify-between gap-2 border-b border-[#E2E8F0]/80 pb-3">
            <div className="flex items-center gap-2.5">
              <span className="flex h-9 w-9 items-center justify-center rounded-xl bg-[#EDE9FE] text-[#6D28D9]">
                <CalendarDays className="h-4 w-4" aria-hidden="true" />
              </span>
              <h2 className="text-base font-extrabold text-[#0B1B5B]">{t.student.upcomingSchedules}</h2>
            </div>
            <Link
              href="/student/schedule"
              className="inline-flex min-h-[32px] items-center gap-1 rounded-full border border-[#E2E8F0] bg-[#F8FAFC] px-3 text-[11px] font-bold text-[#0B1B5B] hover:bg-[#EDE9FE]/50 svc-focus"
            >
              <span>{t.common.viewAll}</span>
              <ArrowRight className="h-3 w-3" aria-hidden="true" />
            </Link>
          </div>
          {schedules.length === 0 ? (
            <EmptyState
              icon={<CalendarDays className="h-5 w-5" />}
              title={t.student.noSchedulesTitle}
              description={t.student.noSchedulesBody}
              className="py-8"
            />
          ) : (
            <ul className="space-y-2">
              {schedules.map((ev) => (
                <li
                  key={ev.id}
                  className="flex items-center justify-between gap-3 rounded-xl border border-[#E2E8F0] border-l-4 border-l-[#8B5CF6] bg-[#F8FAFC] px-3.5 py-3 text-xs transition-colors hover:bg-[#F5F3FF]"
                >
                  <span className="font-semibold text-[#0F172A] truncate">{ev.title_en}</span>
                  <Badge variant="purple">{ev.event_date}</Badge>
                </li>
              ))}
            </ul>
          )}
        </Card>
      </RevealOnScroll>

      {/* Announcements & Quick Access */}
      <RevealOnScroll className="grid grid-cols-1 gap-5 lg:grid-cols-3">
        <Card accent="gold" className="lg:col-span-2">
          <div className="mb-4 flex items-center justify-between gap-2 border-b border-[#E2E8F0]/80 pb-3">
            <div className="flex items-center gap-2.5">
              <span className="flex h-9 w-9 items-center justify-center rounded-xl bg-[#FEF3C7] text-[#B45309]">
                <Megaphone className="h-4 w-4" aria-hidden="true" />
              </span>
              <h2 className="text-base font-extrabold text-[#0B1B5B]">{t.student.recentAnnouncements}</h2>
            </div>
            <Link
              href="/student/announcements"
              className="inline-flex min-h-[32px] items-center gap-1 rounded-full border border-[#E2E8F0] bg-[#F8FAFC] px-3 text-[11px] font-bold text-[#0B1B5B] hover:bg-[#FEF3C7]/60 svc-focus"
            >
              <span>{t.common.viewAll}</span>
              <ArrowRight className="h-3 w-3" aria-hidden="true" />
            </Link>
          </div>
          {announcements.length === 0 ? (
            <EmptyState
              icon={<Megaphone className="h-5 w-5" />}
              title={t.student.noAnnouncementsTitle}
              description={t.student.noAnnouncementsBody}
              className="py-8"
            />
          ) : (
            <ul className="space-y-2">
              {announcements.map((a) => (
                <li key={a.id}>
                  <Link
                    href="/student/announcements"
                    className={`flex items-center justify-between gap-2 rounded-xl border px-3.5 py-3 text-xs transition-colors svc-focus ${
                      a.is_important === 1
                        ? "border-[#FDE68A] border-l-4 border-l-[#F4B400] bg-[#FFFBEB]/60 hover:bg-[#FFFBEB]"
                        : "border-[#E2E8F0] bg-[#F8FAFC] hover:bg-white"
                    }`}
                  >
                    <span className="font-semibold text-[#0F172A] truncate">{a.title_en}</span>
                    {a.is_important === 1 && <Badge variant="gold">{t.p2.important}</Badge>}
                  </Link>
                </li>
              ))}
            </ul>
          )}
        </Card>

        <Card accent="indigo">
          <div className="mb-4 flex flex-col items-center gap-2 text-center">
            <span className="flex h-10 w-10 items-center justify-center rounded-2xl border border-[#C7D2FE] bg-gradient-to-br from-[#E0E7FF] to-white text-[#0B1B5B] shadow-xs">
              <UserCheck className="h-4.5 w-4.5" aria-hidden="true" />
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
            {quickLinks.map((item) => {
              const Icon = item.icon;
              return (
                <Link
                  key={item.href}
                  href={item.href}
                  className="group flex min-h-[84px] flex-col items-center justify-center gap-2 rounded-2xl border border-[#E2E8F0] bg-gradient-to-b from-white to-[#F8FAFC] p-3 text-center shadow-xs transition-all duration-200 hover:-translate-y-0.5 hover:border-[#0B1B5B]/30 hover:shadow-[0_10px_24px_-10px_rgba(11,27,91,0.18)] svc-focus"
                >
                  <span
                    className={`flex h-9 w-9 items-center justify-center rounded-xl shadow-xs transition-transform duration-200 group-hover:scale-110 ${item.color}`}
                  >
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
    </div>
  );
}
