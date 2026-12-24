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
} from "lucide-react";
import { useI18n } from "@/components/providers/I18nProvider";
import { formatCurrencyINR, formatDate } from "@/lib/utils";
import { Badge, Card, EmptyState, PageHeader, ProgressBar, StatCard } from "@/components/ui/primitives";
import { AnimatedNumber, StaggerReveal } from "@/components/animation/MotionPrimitives";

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
}: {
  stats: AdminStats;
  recentLogs: AuditItem[];
}) {
  const { t, locale } = useI18n();

  const collectionRate =
    stats.totalExpectedFees > 0
      ? Math.min(100, Math.round((stats.totalCollectedFees / stats.totalExpectedFees) * 100))
      : 0;

  return (
    <div className="space-y-6">
      <PageHeader
        title={t.admin.welcome}
        subtitle={t.admin.dashboardSubtitle}
        badge={<Badge variant="gold">{t.brand.shortName} • {t.brand.tagline}</Badge>}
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
          sublabel={`${collectionRate}%`}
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

      {/* Secondary Stats Row */}
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
        <Link href="/admin/schedules" className="block svc-focus rounded-2xl">
          <Card hoverable className="flex items-center justify-between gap-4">
            <div className="flex items-center gap-3">
              <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-[#EDE9FE] text-[#6D28D9]">
                <CalendarDays className="h-5 w-5" aria-hidden="true" />
              </div>
              <div>
                <p className="text-xs font-medium text-[#64748B]">{t.admin.stats.upcomingEvents}</p>
                <p className="text-xl font-bold text-[#0F172A]">{stats.upcomingEventsCount}</p>
              </div>
            </div>
            <ArrowRight className="h-4 w-4 text-[#64748B]" aria-hidden="true" />
          </Card>
        </Link>
        <Link href="/admin/announcements" className="block svc-focus rounded-2xl">
          <Card hoverable className="flex items-center justify-between gap-4">
            <div className="flex items-center gap-3">
              <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-[#FEF3C7] text-[#B45309]">
                <Megaphone className="h-5 w-5" aria-hidden="true" />
              </div>
              <div>
                <p className="text-xs font-medium text-[#64748B]">{t.admin.stats.announcements}</p>
                <p className="text-xl font-bold text-[#0F172A]">{stats.announcementsCount}</p>
              </div>
            </div>
            <ArrowRight className="h-4 w-4 text-[#64748B]" aria-hidden="true" />
          </Card>
        </Link>
      </div>

      {/* Category Distribution & Audit Activity */}
      <div className="grid grid-cols-1 gap-5 lg:grid-cols-2">
        <Card>
          <div className="mb-4 flex items-center justify-between">
            <div className="flex items-center gap-2">
              <Layers className="h-4 w-4 text-[#0B1B5B]" aria-hidden="true" />
              <h2 className="text-base font-bold text-[#0B1B5B]">
                {t.admin.categoryDistribution}
              </h2>
            </div>
            <Link href="/admin/classes" className="text-xs font-semibold text-[#0B1B5B] hover:underline">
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
                    <span className="font-semibold text-[#0F172A]">{name}</span>
                    <span className="text-[#64748B]">
                      {cat.student_count} ({pct}%)
                    </span>
                  </div>
                  <ProgressBar value={pct} tone="indigo" />
                </div>
              );
            })}
          </div>
        </Card>

        <Card>
          <div className="mb-4 flex items-center justify-between">
            <div className="flex items-center gap-2">
              <ShieldCheck className="h-4 w-4 text-[#0B1B5B]" aria-hidden="true" />
              <h2 className="text-base font-bold text-[#0B1B5B]">{t.admin.recentActivity}</h2>
            </div>
            <Link href="/admin/settings" className="text-xs font-semibold text-[#0B1B5B] hover:underline">
              {t.common.viewAll}
            </Link>
          </div>

          {recentLogs.length === 0 ? (
            <EmptyState
              icon={<ShieldCheck className="h-5 w-5" />}
              title={t.admin.noActivityTitle}
              description={t.admin.noActivityBody}
            />
          ) : (
            <ul className="divide-y divide-[#E2E8F0]">
              {recentLogs.map((log) => (
                <li key={log.id} className="flex items-center justify-between gap-3 py-2.5 text-xs">
                  <div className="min-w-0">
                    <p className="font-semibold text-[#0F172A] truncate">{log.action}</p>
                    <p className="text-[#64748B] truncate">
                      {log.actor_name || t.brand.shortName} • {log.entity_type}
                    </p>
                  </div>
                  <span className="shrink-0 text-[11px] text-[#64748B]">
                    {formatDate(log.created_at, locale)}
                  </span>
                </li>
              ))}
            </ul>
          )}
        </Card>
      </div>
    </div>
  );
}
