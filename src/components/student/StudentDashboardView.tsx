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
} from "lucide-react";
import type { FeeSummary, SessionUser } from "@/lib/types";
import { useI18n } from "@/components/providers/I18nProvider";
import { formatCurrencyINR, getInitials } from "@/lib/utils";
import { Badge, Card, EmptyState, ProgressBar } from "@/components/ui/primitives";
import { ProgressRing } from "@/components/ui/ProgressRing";
import { AnimatedNumber, StaggerReveal } from "@/components/animation/MotionPrimitives";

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
    { href: "/student/timetable", label: t.nav.student.timetable, icon: Clock, color: "bg-[#EDE9FE] text-[#6D28D9]" },
    { href: "/student/fees", label: t.nav.student.fees, icon: Wallet, color: "bg-[#FEF3C7] text-[#B45309]" },
    { href: "/student/classes", label: t.nav.student.classes, icon: GraduationCap, color: "bg-[#E0E7FF] text-[#0B1B5B]" },
    { href: "/student/materials", label: t.nav.student.materials, icon: FolderOpen, color: "bg-[#ECFDF5] text-[#047857]" },
    { href: "/student/announcements", label: t.nav.student.announcements, icon: Megaphone, color: "bg-[#FFFBEB] text-[#B45309]" },
  ];

  return (
    <div className="space-y-6">
      {/* Welcome Hero Banner */}
      <section className="relative overflow-hidden rounded-2xl bg-svc-gradient text-white p-5 sm:p-7 shadow-[0_12px_30px_-10px_rgba(11,27,91,0.35)] animate-svc-enter">
        <div className="svc-dot-pattern absolute inset-0 opacity-40" aria-hidden="true" />
        <div className="relative z-10 flex flex-col gap-5 sm:flex-row sm:items-center sm:justify-between">
          <div className="flex items-center gap-4 min-w-0">
            <div className="flex h-14 w-14 shrink-0 items-center justify-center rounded-2xl border-2 border-[#F4B400]/70 bg-white/15 text-lg font-extrabold text-[#FDE68A]">
              {getInitials(user.fullName)}
            </div>
            <div className="min-w-0">
              <p className="text-xs font-medium text-[#FDE68A]">{t.student.welcome},</p>
              <h1 className="truncate text-xl font-bold tracking-tight sm:text-2xl">
                {user.fullName}
              </h1>
              <p className="mt-0.5 text-xs text-[#E0E7FF]/90 sm:text-sm">
                {t.student.dashboardSubtitle}
              </p>
            </div>
          </div>

          <div className="flex flex-wrap gap-2">
            <div className="rounded-xl border border-white/15 bg-white/10 px-3 py-2 text-xs">
              <span className="block text-[10px] text-[#FDE68A] uppercase tracking-wider">
                {t.student.studentId}
              </span>
              <span className="font-bold">{user.studentCode || user.username}</span>
            </div>
            <div className="rounded-xl border border-white/15 bg-white/10 px-3 py-2 text-xs">
              <span className="block text-[10px] text-[#FDE68A] uppercase tracking-wider">
                {t.common.academicYear}
              </span>
              <span className="font-bold">{user.academicYear || "2026-27"}</span>
            </div>
          </div>
        </div>

        <div className="relative z-10 mt-5 grid grid-cols-1 gap-2.5 border-t border-white/15 pt-4 sm:grid-cols-3 text-xs">
          <div>
            <span className="text-[#CBD5E1]">{t.common.category}: </span>
            <span className="font-semibold">{user.categoryName || t.common.notAssigned}</span>
          </div>
          <div>
            <span className="text-[#CBD5E1]">{t.common.course}: </span>
            <span className="font-semibold">{user.courseName || t.common.notAssigned}</span>
          </div>
          <div>
            <span className="text-[#CBD5E1]">{t.common.batch}: </span>
            <span className="font-semibold">{user.batchName || t.common.notAssigned}</span>
          </div>
        </div>
      </section>

      {/* Main Summary Grid */}
      <StaggerReveal className="grid grid-cols-1 gap-5 lg:grid-cols-3">
        {/* Fee Summary Card */}
        <Card data-svc-stagger className="lg:col-span-2 flex flex-col justify-between gap-4">
          <div className="flex items-start justify-between gap-3">
            <div>
              <h2 className="text-base font-bold text-[#0B1B5B]">{t.student.feeProgress}</h2>
              <p className="mt-0.5 text-xs text-[#64748B]">{t.student.feeNote}</p>
            </div>
            <Badge variant={feeStatusVariant}>{feeStatusLabel}</Badge>
          </div>

          <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
            <div className="rounded-xl border border-[#E2E8F0] bg-[#F8FAFC] p-3.5">
              <p className="text-[11px] font-medium text-[#64748B]">{t.student.totalFees}</p>
              <p className="mt-1 text-lg font-bold text-[#0B1B5B]">
                <AnimatedNumber
                  value={feeSummary.totalFees}
                  locale={locale}
                  formatter={(v) => formatCurrencyINR(v, locale)}
                />
              </p>
            </div>
            <div className="rounded-xl border border-[#A7F3D0] bg-[#ECFDF5] p-3.5">
              <p className="text-[11px] font-medium text-[#065F46]">{t.student.paidFees}</p>
              <p className="mt-1 text-lg font-bold text-[#047857]">
                <AnimatedNumber
                  value={feeSummary.paidFees}
                  locale={locale}
                  formatter={(v) => formatCurrencyINR(v, locale)}
                />
              </p>
            </div>
            <div className="rounded-xl border border-[#FDE68A] bg-[#FFFBEB] p-3.5">
              <p className="text-[11px] font-medium text-[#92400E]">{t.student.remainingFees}</p>
              <p className="mt-1 text-lg font-bold text-[#B45309]">
                <AnimatedNumber
                  value={feeSummary.remainingFees}
                  locale={locale}
                  formatter={(v) => formatCurrencyINR(v, locale)}
                />
              </p>
            </div>
          </div>

          <div className="space-y-1.5">
            <div className="flex items-center justify-between text-xs font-semibold">
              <span className="text-[#475569]">{feeSummary.progressPercent}%</span>
              <Link
                href="/student/fees"
                className="inline-flex items-center gap-1 text-[#0B1B5B] hover:underline"
              >
                <span>{t.common.viewAll}</span>
                <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
              </Link>
            </div>
            <ProgressBar value={feeSummary.progressPercent} tone="gold" />
          </div>
        </Card>

        {/* Attendance Overview Card */}
        <Card data-svc-stagger className="flex flex-col items-center justify-between text-center gap-3">
          <div className="w-full flex items-center justify-between">
            <h2 className="text-base font-bold text-[#0B1B5B]">{t.student.attendanceOverview}</h2>
            <ClipboardCheck className="h-4 w-4 text-[#8B5CF6]" aria-hidden="true" />
          </div>

          <ProgressRing value={attendance.percentage} color="#8B5CF6" label={t.student.attendancePercent} />

          <div className="w-full grid grid-cols-2 gap-2 text-xs">
            <div className="rounded-xl bg-[#ECFDF5] py-2 px-3">
              <span className="block text-[#065F46] font-medium">{t.student.presentDays}</span>
              <span className="text-sm font-bold text-[#047857]">{attendance.present}</span>
            </div>
            <div className="rounded-xl bg-[#FEF2F2] py-2 px-3">
              <span className="block text-[#991B1B] font-medium">{t.student.absentDays}</span>
              <span className="text-sm font-bold text-[#B91C1C]">{attendance.absent}</span>
            </div>
          </div>
          <p className="text-[11px] text-[#64748B]">
            {attendance.total > 0 ? `${t.p2.attendance.totalSessions}: ${attendance.total}` : t.student.noAttendanceBody}
          </p>
        </Card>
      </StaggerReveal>

      {/* Secondary Panels: Today's Timetable & Upcoming Schedules */}
      <div className="grid grid-cols-1 gap-5 lg:grid-cols-2">
        <Card>
          <div className="mb-4 flex items-center justify-between">
            <div className="flex items-center gap-2">
              <Clock className="h-4 w-4 text-[#0B1B5B]" aria-hidden="true" />
              <h2 className="text-base font-bold text-[#0B1B5B]">{t.student.todaysTimetable}</h2>
            </div>
            <Link href="/student/timetable" className="text-xs font-semibold text-[#0B1B5B] hover:underline">
              {t.common.viewAll}
            </Link>
          </div>
          {todayTimetable.length === 0 ? (
            <EmptyState
              icon={<Clock className="h-5 w-5" />}
              title={t.student.noTimetableTitle}
              description={t.student.noTimetableBody}
            />
          ) : (
            <ul className="divide-y divide-[#E2E8F0]">
              {todayTimetable.map((item) => (
                <li key={item.id} className="flex items-center justify-between py-2.5 text-xs">
                  <span className="font-bold text-[#0B1B5B]">{item.subject_en}</span>
                  <span className="text-[#64748B]">
                    {item.start_time} – {item.end_time}{item.room ? ` • ${item.room}` : ""}
                  </span>
                </li>
              ))}
            </ul>
          )}
        </Card>

        <Card>
          <div className="mb-4 flex items-center justify-between">
            <div className="flex items-center gap-2">
              <CalendarDays className="h-4 w-4 text-[#8B5CF6]" aria-hidden="true" />
              <h2 className="text-base font-bold text-[#0B1B5B]">{t.student.upcomingSchedules}</h2>
            </div>
            <Link href="/student/schedule" className="text-xs font-semibold text-[#0B1B5B] hover:underline">
              {t.common.viewAll}
            </Link>
          </div>
          {schedules.length === 0 ? (
            <EmptyState
              icon={<CalendarDays className="h-5 w-5" />}
              title={t.student.noSchedulesTitle}
              description={t.student.noSchedulesBody}
            />
          ) : (
            <ul className="divide-y divide-[#E2E8F0]">
              {schedules.map((ev) => (
                <li key={ev.id} className="flex items-center justify-between gap-2 py-2.5 text-xs">
                  <span className="font-semibold text-[#0F172A] truncate">{ev.title_en}</span>
                  <Badge variant="purple">{ev.event_date}</Badge>
                </li>
              ))}
            </ul>
          )}
        </Card>
      </div>

      {/* Announcements & Quick Access */}
      <div className="grid grid-cols-1 gap-5 lg:grid-cols-3">
        <Card className="lg:col-span-2">
          <div className="mb-4 flex items-center justify-between">
            <div className="flex items-center gap-2">
              <Megaphone className="h-4 w-4 text-[#D97706]" aria-hidden="true" />
              <h2 className="text-base font-bold text-[#0B1B5B]">{t.student.recentAnnouncements}</h2>
            </div>
            <Link href="/student/announcements" className="text-xs font-semibold text-[#0B1B5B] hover:underline">
              {t.common.viewAll}
            </Link>
          </div>
          {announcements.length === 0 ? (
            <EmptyState
              icon={<Megaphone className="h-5 w-5" />}
              title={t.student.noAnnouncementsTitle}
              description={t.student.noAnnouncementsBody}
            />
          ) : (
            <ul className="divide-y divide-[#E2E8F0]">
              {announcements.map((a) => (
                <li key={a.id} className="flex items-center justify-between gap-2 py-2.5 text-xs">
                  <span className="font-semibold text-[#0F172A] truncate">{a.title_en}</span>
                  {a.is_important === 1 && <Badge variant="gold">{t.p2.important}</Badge>}
                </li>
              ))}
            </ul>
          )}
        </Card>

        <Card>
          <div className="mb-4 flex items-center gap-2">
            <UserCheck className="h-4 w-4 text-[#0B1B5B]" aria-hidden="true" />
            <h2 className="text-base font-bold text-[#0B1B5B]">{t.student.quickLinks}</h2>
          </div>
          <div className="grid grid-cols-2 gap-2.5">
            {quickLinks.map((item) => {
              const Icon = item.icon;
              return (
                <Link
                  key={item.href}
                  href={item.href}
                  className="flex flex-col items-start gap-2 rounded-xl border border-[#E2E8F0] bg-[#F8FAFC] p-3 transition-all hover:border-[#0B1B5B]/30 hover:bg-white hover:shadow-xs svc-focus"
                >
                  <span className={`flex h-9 w-9 items-center justify-center rounded-lg ${item.color}`}>
                    <Icon className="h-4 w-4" aria-hidden="true" />
                  </span>
                  <span className="text-xs font-semibold text-[#0F172A] leading-tight">
                    {item.label}
                  </span>
                </Link>
              );
            })}
          </div>
        </Card>
      </div>
    </div>
  );
}
