"use client";

import React from "react";
import Link from "next/link";
import {
  Users,
  UserCheck,
  Wallet,
  GraduationCap,
  CalendarDays,
  Megaphone,
  ShieldCheck,
  ArrowRight,
  Layers,
  Crown,
  BookOpen,
  ClipboardCheck,
  Award,
  IdCard,
  Settings,
  BarChart3,
  ClipboardList,
  Clock,
} from "lucide-react";
import type { UserRole } from "@/lib/types";
import { useI18n } from "@/components/providers/I18nProvider";
import { formatCurrencyINR, formatDate, getInitials } from "@/lib/utils";
import { Badge, Card, EmptyState, ProgressBar, StatCard } from "@/components/ui/primitives";
import { ProgressRing } from "@/components/ui/ProgressRing";
import { PortalHero } from "@/components/shared/PortalHero";
import {
  AnimatedNumber,
  RevealOnScroll,
  StaggerReveal,
} from "@/components/animation/MotionPrimitives";

interface AdminStats {
  totalStudents: number;
  activeStudents: number;
  totalCategories: number;
  totalCourses: number;
  totalExpectedFees: number;
  totalCollectedFees: number;
  outstandingFees: number;
  upcomingEventsCount: number;
  announcementsCount: number;
  categoryDistribution: {
    id: string;
    slug: string;
    name_en: string;
    name_gu: string;
    name_hi: string;
    student_count: number;
  }[];
}

interface AuditItem {
  id: string;
  action: string;
  entity_type: string;
  entity_id: string | null;
  created_at: string;
  actor_name: string | null;
}

export function AdminDashboardView({
  stats,
  recentLogs,
  userRole = "ADMIN",
  userName = "Administrator",
}: {
  stats: AdminStats;
  recentLogs: AuditItem[];
  userRole?: UserRole;
  userName?: string;
}) {
  const { t, locale } = useI18n();
  const isOwner = userRole === "OWNER";

  const collectionRate =
    stats.totalExpectedFees > 0
      ? Math.min(100, Math.round((stats.totalCollectedFees / stats.totalExpectedFees) * 100))
      : 0;

  const quickActions = isOwner
    ? [
        { href: "/admin/fees", label: t.nav.admin.fees, icon: Wallet, color: "bg-[#FEF3C7] text-[#B45309]" },
        { href: "/admin/admissions", label: t.admission.adminNav, icon: ClipboardList, color: "bg-[#FFFBEB] text-[#92400E]" },
        { href: "/admin/analytics", label: t.phase5b.analyticsNav, icon: BarChart3, color: "bg-[#EDE9FE] text-[#6D28D9]" },
        { href: "/admin/audit", label: t.phase5c.auditNav, icon: ShieldCheck, color: "bg-[#E0E7FF] text-[#0B1B5B]" },
        { href: "/admin/teachers", label: t.stage2.teachersNav, icon: BookOpen, color: "bg-[#EFF6FF] text-[#1D4ED8]" },
        { href: "/admin/students", label: t.nav.admin.students, icon: Users, color: "bg-[#ECFDF5] text-[#047857]" },
        { href: "/admin/timetable", label: t.nav.student.timetable, icon: Clock, color: "bg-[#E0E7FF] text-[#0B1B5B]" },
        { href: "/admin/settings", label: t.nav.admin.settings, icon: Settings, color: "bg-[#F1F5F9] text-[#334155]" },
      ]
    : [
        { href: "/admin/students", label: t.nav.admin.students, icon: Users, color: "bg-[#E0E7FF] text-[#0B1B5B]" },
        { href: "/admin/admissions", label: t.admission.adminNav, icon: ClipboardList, color: "bg-[#FFFBEB] text-[#92400E]" },
        { href: "/admin/teachers", label: t.stage2.teachersNav, icon: BookOpen, color: "bg-[#EFF6FF] text-[#1D4ED8]" },
        { href: "/admin/attendance", label: t.nav.admin.attendance, icon: ClipboardCheck, color: "bg-[#ECFDF5] text-[#047857]" },
        { href: "/admin/fees", label: t.nav.admin.fees, icon: Wallet, color: "bg-[#FEF3C7] text-[#B45309]" },
        { href: "/admin/announcements", label: t.nav.admin.announcements, icon: Megaphone, color: "bg-[#FEF3C7] text-[#B45309]" },
        { href: "/admin/certificates", label: t.phase5c.certificatesNav, icon: Award, color: "bg-[#EDE9FE] text-[#6D28D9]" },
        { href: "/admin/id-cards", label: t.phase5c.idCardsNav, icon: IdCard, color: "bg-[#F1F5F9] text-[#334155]" },
      ];

  const todayFormatted = new Intl.DateTimeFormat(
    locale === "gu" ? "gu-IN" : locale === "hi" ? "hi-IN" : "en-IN",
    { weekday: "short", day: "numeric", month: "short" }
  ).format(new Date());

  return (
    <div className="space-y-6">
      <PortalHero
        accent={isOwner ? "owner" : "admin"}
        eyebrow={
          isOwner ? (
            <>
              <Crown className="h-3.5 w-3.5 text-[#F4B400]" aria-hidden="true" />
              <span>OWNER • {t.brand.shortName} • {todayFormatted}</span>
            </>
          ) : (
            <>
              <ShieldCheck className="h-3.5 w-3.5 text-[#F4B400]" aria-hidden="true" />
              <span>{t.brand.portalAdmin} • {todayFormatted}</span>
            </>
          )
        }
        title={isOwner ? `${userName} — Institute Oversight` : t.admin.welcome}
        subtitle={
          isOwner
            ? "Executive view of enrollment, fee collections, academic operations, and audit governance."
            : t.admin.dashboardSubtitle
        }
        avatar={
          <div className="flex h-14 w-14 sm:h-16 sm:w-16 items-center justify-center rounded-2xl border-2 border-[#F4B400]/75 bg-white/12 text-lg sm:text-xl font-extrabold text-[#FDE68A]">
            {getInitials(userName)}
          </div>
        }
        actions={
          <div className="flex flex-wrap items-center justify-center gap-2.5">
            <Link
              href="/admin/students"
              className="inline-flex min-h-[44px] items-center justify-center gap-2 rounded-xl border border-white/25 bg-white/10 px-4 py-2 text-xs font-bold text-white hover:bg-white/18 transition-colors svc-focus"
            >
              <Users className="h-4 w-4 text-[#FDE68A]" aria-hidden="true" />
              <span>{t.nav.admin.students}</span>
            </Link>
            <Link
              href="/admin/fees"
              className="inline-flex min-h-[44px] items-center justify-center gap-2 rounded-xl bg-gradient-to-b from-[#FDE047] via-[#F4B400] to-[#E5A400] px-4 py-2 text-sm font-bold text-[#0B1B5B] ring-1 ring-inset ring-white/40 shadow-sm hover:brightness-105 transition-all svc-focus"
            >
              <Wallet className="h-4 w-4" aria-hidden="true" />
              <span>{t.nav.admin.fees}</span>
            </Link>
          </div>
        }
        meta={
          stats.totalExpectedFees > 0 ? (
            <div className="w-full max-w-md space-y-2">
              <div className="flex flex-wrap items-center justify-center gap-2 text-xs sm:justify-start">
                <span className="rounded-lg border border-[#34D399]/35 bg-[#059669]/20 px-3 py-1 font-semibold text-[#A7F3D0] svc-num">
                  {t.admin.stats.collectedFees}: {formatCurrencyINR(stats.totalCollectedFees, locale)}
                </span>
                <span className="rounded-lg border border-[#F4B400]/40 bg-[#F4B400]/16 px-3 py-1 font-semibold text-[#FDE68A] svc-num">
                  {collectionRate}%
                </span>
              </div>
              <div className="flex h-2 w-full overflow-hidden rounded-full bg-white/12">
                <div
                  className="h-full bg-[#10B981] transition-all duration-500"
                  style={{ width: `${collectionRate}%` }}
                />
                <div
                  className="h-full bg-[#F4B400]/80 transition-all duration-500"
                  style={{ width: `${100 - collectionRate}%` }}
                />
              </div>
            </div>
          ) : undefined
        }
      />

      {/* Primary KPI Grid */}
      <StaggerReveal className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <StatCard
          label={t.admin.stats.totalStudents}
          value={<AnimatedNumber value={stats.totalStudents} locale={locale} />}
          sublabel={`${t.admin.stats.activeStudents}: ${stats.activeStudents}`}
          icon={<Users className="h-5 w-5" />}
          accent="indigo"
        />
        <StatCard
          label={t.admin.stats.collectedFees}
          value={
            <AnimatedNumber
              value={stats.totalCollectedFees}
              locale={locale}
              formatter={(v) => formatCurrencyINR(v, locale)}
            />
          }
          sublabel={`${t.admin.stats.expectedFees}: ${formatCurrencyINR(stats.totalExpectedFees, locale)}`}
          icon={<Wallet className="h-5 w-5" />}
          accent="success"
        />
        <StatCard
          label={t.admin.stats.outstandingFees}
          value={
            <AnimatedNumber
              value={stats.outstandingFees}
              locale={locale}
              formatter={(v) => formatCurrencyINR(v, locale)}
            />
          }
          sublabel={`${collectionRate}% collected`}
          icon={<UserCheck className="h-5 w-5" />}
          accent="gold"
        />
        <StatCard
          label={t.admin.stats.courses}
          value={<AnimatedNumber value={stats.totalCourses} locale={locale} />}
          sublabel={`${t.admin.stats.categories}: ${stats.totalCategories}`}
          icon={<GraduationCap className="h-5 w-5" />}
          accent="purple"
        />
      </StaggerReveal>

      {/* Collection Health Ring + Quick Actions + Secondary Counters */}
      <RevealOnScroll className="grid grid-cols-1 gap-5 lg:grid-cols-3">
        <Card accent="gold" className="flex flex-col items-center justify-between text-center gap-4 p-6">
          <div className="flex flex-col items-center gap-1.5">
            <h2 className="text-lg font-extrabold tracking-tight text-[#0B1B5B]">Fee Collection</h2>
            <Badge variant={collectionRate >= 80 ? "success" : "warning"}>{collectionRate}% Collected</Badge>
          </div>
          <ProgressRing
            value={collectionRate}
            size={148}
            strokeWidth={12}
            color="#059669"
            colorEnd="#F4B400"
            label="Collected"
          />
          <div className="w-full grid grid-cols-2 gap-2.5 text-xs">
            <div className="rounded-xl border border-[#A7F3D0] bg-gradient-to-b from-[#ECFDF5] to-white p-3">
              <span className="block text-[10px] font-bold tracking-wide text-[#065F46]">Collected</span>
              <span className="mt-0.5 block font-extrabold text-[#047857] svc-num">
                {formatCurrencyINR(stats.totalCollectedFees, locale)}
              </span>
            </div>
            <div className="rounded-xl border border-[#FDE68A] bg-gradient-to-b from-[#FFFBEB] to-white p-3">
              <span className="block text-[10px] font-bold tracking-wide text-[#92400E]">Pending</span>
              <span className="mt-0.5 block font-extrabold text-[#B45309] svc-num">
                {formatCurrencyINR(stats.outstandingFees, locale)}
              </span>
            </div>
          </div>
        </Card>

        <Card accent="indigo" className="lg:col-span-2 p-5 sm:p-6 flex flex-col justify-between gap-5">
          <div>
            <div className="mb-4 flex flex-col items-center gap-1.5 text-center">
              <h2 className="text-lg font-extrabold tracking-tight text-[#0B1B5B]">
                {isOwner ? "Executive Shortcuts" : "Quick Actions"}
              </h2>
              <span
                className="h-0.5 w-10 rounded-full bg-gradient-to-r from-[#0B1B5B] via-[#F4B400] to-[#8B5CF6]"
                aria-hidden="true"
              />
            </div>
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5 sm:gap-3">
              {quickActions.map((item) => {
                const Icon = item.icon;
                return (
                  <Link
                    key={item.href}
                    href={item.href}
                    className="group flex min-h-[88px] flex-col items-center justify-center gap-2 rounded-2xl border border-[#E2E8F0] bg-gradient-to-b from-white to-[#F8FAFC] p-3 text-center shadow-xs transition-all duration-200 hover:-translate-y-0.5 hover:border-[#0B1B5B]/30 hover:shadow-[0_10px_24px_-10px_rgba(11,27,91,0.18)] svc-focus"
                  >
                    <span className={`flex h-9 w-9 items-center justify-center rounded-xl shadow-xs transition-transform duration-200 group-hover:scale-110 ${item.color}`}>
                      <Icon className="h-4.5 w-4.5" aria-hidden="true" />
                    </span>
                    <span className="text-[11px] font-bold text-[#0F172A] leading-tight group-hover:text-[#0B1B5B]">
                      {item.label}
                    </span>
                  </Link>
                );
              })}
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 pt-2 border-t border-[#E2E8F0]">
            <Link
              href="/admin/schedules"
              className="flex items-center justify-between gap-3 rounded-xl border border-[#E2E8F0] bg-[#F8FAFC] px-4 py-3 hover:border-[#8B5CF6]/40 hover:bg-white transition-colors svc-focus"
            >
              <div className="flex items-center gap-3">
                <span className="flex h-9 w-9 items-center justify-center rounded-xl bg-[#EDE9FE] text-[#6D28D9]">
                  <CalendarDays className="h-4 w-4" aria-hidden="true" />
                </span>
                <div>
                  <p className="text-[11px] font-medium text-[#64748B]">{t.admin.stats.upcomingEvents}</p>
                  <p className="text-base font-extrabold text-[#0F172A] svc-num">{stats.upcomingEventsCount}</p>
                </div>
              </div>
              <ArrowRight className="h-4 w-4 text-[#94A3B8]" aria-hidden="true" />
            </Link>
            <Link
              href="/admin/announcements"
              className="flex items-center justify-between gap-3 rounded-xl border border-[#E2E8F0] bg-[#F8FAFC] px-4 py-3 hover:border-[#F4B400]/50 hover:bg-white transition-colors svc-focus"
            >
              <div className="flex items-center gap-3">
                <span className="flex h-9 w-9 items-center justify-center rounded-xl bg-[#FEF3C7] text-[#B45309]">
                  <Megaphone className="h-4 w-4" aria-hidden="true" />
                </span>
                <div>
                  <p className="text-[11px] font-medium text-[#64748B]">{t.admin.stats.announcements}</p>
                  <p className="text-base font-extrabold text-[#0F172A] svc-num">{stats.announcementsCount}</p>
                </div>
              </div>
              <ArrowRight className="h-4 w-4 text-[#94A3B8]" aria-hidden="true" />
            </Link>
          </div>
        </Card>
      </RevealOnScroll>

      {/* Category Distribution & Audit Activity */}
      <RevealOnScroll className="grid grid-cols-1 gap-5 lg:grid-cols-2">
        <Card className="p-5 sm:p-6">
          <div className="mb-4 flex items-center justify-between gap-3">
            <div className="flex min-w-0 items-center gap-2.5">
              <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-[#E0E7FF] text-[#0B1B5B]">
                <Layers className="h-4 w-4" aria-hidden="true" />
              </span>
              <h2 className="truncate text-sm font-extrabold text-[#0B1B5B] sm:text-base">
                {t.admin.categoryDistribution}
              </h2>
            </div>
            <Link
              href="/admin/classes"
              className="inline-flex min-h-[32px] shrink-0 whitespace-nowrap items-center gap-1 rounded-full border border-[#E2E8F0] bg-[#F8FAFC] px-3 text-[11px] font-bold text-[#0B1B5B] hover:border-[#0B1B5B]/30 hover:bg-[#E0E7FF]/50"
            >
              {t.common.viewAll}
            </Link>
          </div>
          <div className="space-y-4">
            {stats.categoryDistribution.map((cat) => {
              const name =
                locale === "gu" ? cat.name_gu : locale === "hi" ? cat.name_hi : cat.name_en;
              const pct =
                stats.totalStudents > 0
                  ? Math.round((cat.student_count / stats.totalStudents) * 100)
                  : 0;
              return (
                <div key={cat.id} className="space-y-1.5">
                  <div className="flex items-center justify-between text-xs">
                    <span className="font-bold text-[#0F172A]">{name}</span>
                    <span className="font-semibold text-[#64748B] tabular-nums">
                      {cat.student_count} ({pct}%)
                    </span>
                  </div>
                  <ProgressBar value={pct} tone="indigo" />
                </div>
              );
            })}
          </div>
        </Card>

        <Card className="p-5 sm:p-6">
          <div className="mb-4 flex items-center justify-between gap-3">
            <div className="flex min-w-0 items-center gap-2.5">
              <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-[#EDE9FE] text-[#6D28D9]">
                <ShieldCheck className="h-4 w-4" aria-hidden="true" />
              </span>
              <h2 className="truncate text-sm font-extrabold text-[#0B1B5B] sm:text-base">
                {t.admin.recentActivity}
              </h2>
            </div>
            <Link
              href="/admin/audit"
              className="inline-flex min-h-[32px] shrink-0 whitespace-nowrap items-center gap-1 rounded-full border border-[#E2E8F0] bg-[#F8FAFC] px-3 text-[11px] font-bold text-[#0B1B5B] hover:border-[#0B1B5B]/30 hover:bg-[#E0E7FF]/50"
            >
              {t.common.viewAll}
            </Link>
          </div>

          {recentLogs.length === 0 ? (
            <EmptyState
              icon={<ShieldCheck className="h-5 w-5" />}
              title={t.admin.noActivityTitle}
              description={t.admin.noActivityBody}
              className="py-8"
            />
          ) : (
            <ul className="divide-y divide-[#E2E8F0]">
              {recentLogs.map((log) => (
                <li key={log.id} className="flex items-center justify-between gap-3 py-3 text-xs">
                  <div className="min-w-0">
                    <p className="font-bold text-[#0B1B5B] truncate">{log.action}</p>
                    <p className="text-[#64748B] truncate">
                      {log.actor_name || t.brand.shortName} • {log.entity_type}
                    </p>
                  </div>
                  <span className="shrink-0 font-medium text-[11px] text-[#64748B] tabular-nums">
                    {formatDate(log.created_at, locale)}
                  </span>
                </li>
              ))}
            </ul>
          )}
        </Card>
      </RevealOnScroll>
    </div>
  );
}
