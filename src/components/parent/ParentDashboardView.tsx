"use client";

import React from "react";
import Link from "next/link";
import {
  BookOpen,
  CalendarDays,
  FolderOpen,
  Users,
  Wallet,
  GraduationCap,
  HeartHandshake,
  ArrowRight,
} from "lucide-react";
import type { LinkedChildSummary } from "@/lib/db/stage3";
import { useI18n } from "@/components/providers/I18nProvider";
import { getInitials } from "@/lib/utils";
import { Badge, Card, EmptyState } from "@/components/ui/primitives";
import { ProgressRing } from "@/components/ui/ProgressRing";
import { PortalHero } from "@/components/shared/PortalHero";

export function ParentDashboardView({
  fullName,
  childrenList,
}: {
  fullName: string;
  childrenList: LinkedChildSummary[];
}) {
  const { t } = useI18n();

  const totalPendingAssignments = childrenList.reduce((sum, c) => sum + c.pendingAssignments, 0);
  const totalPendingLeaves = childrenList.reduce((sum, c) => sum + c.pendingLeaves, 0);

  return (
    <div className="space-y-6">
      {/* Family-Oriented Parent Hero */}
      <PortalHero
        accent="parent"
        eyebrow={
          <>
            <HeartHandshake className="h-3 w-3 text-[#6EE7B7]" aria-hidden="true" />
            <span>{t.portals.parent.welcome}</span>
          </>
        }
        title={fullName}
        subtitle={t.portals.parent.subtitle}
        avatar={
          <div className="flex h-14 w-14 sm:h-16 sm:w-16 items-center justify-center rounded-2xl border-2 border-[#34D399]/70 bg-white/12 text-lg font-extrabold text-[#A7F3D0]">
            {getInitials(fullName)}
          </div>
        }
        meta={
          <div className="grid w-full grid-cols-3 gap-2.5 text-center sm:text-left text-xs">
            <div className="rounded-xl border border-white/12 bg-white/10 px-3 py-2.5">
              <span className="block text-[10px] font-semibold uppercase tracking-wide text-[#A7F3D0]">
                Children
              </span>
              <span className="text-base sm:text-lg font-extrabold text-white tabular-nums">
                {childrenList.length}
              </span>
            </div>
            <div className="rounded-xl border border-white/12 bg-white/10 px-3 py-2.5">
              <span className="block text-[10px] font-semibold uppercase tracking-wide text-[#FDE68A]">
                {t.stage3.assignmentsNav}
              </span>
              <span className="text-base sm:text-lg font-extrabold text-white tabular-nums">
                {totalPendingAssignments}
              </span>
            </div>
            <div className="rounded-xl border border-white/12 bg-white/10 px-3 py-2.5">
              <span className="block text-[10px] font-semibold uppercase tracking-wide text-[#BAE6FD]">
                {t.stage3.leavesNav}
              </span>
              <span className="text-base sm:text-lg font-extrabold text-white tabular-nums">
                {totalPendingLeaves}
              </span>
            </div>
          </div>
        }
      />

      {childrenList.length === 0 ? (
        <EmptyState
          icon={<Users className="h-6 w-6" />}
          title={t.portals.parent.emptyTitle}
          description={t.portals.parent.emptyBody}
        />
      ) : (
        <div className="grid grid-cols-1 gap-5 xl:grid-cols-2">
          {childrenList.map((child) => (
            <Card key={child.linkId} hoverable accent="gold" className="p-5 sm:p-6 space-y-5">
              <div className="flex flex-wrap items-start justify-between gap-3">
                <div className="flex items-center gap-3.5 min-w-0">
                  <div className="flex h-12 w-12 shrink-0 items-center justify-center rounded-2xl bg-gradient-to-br from-[#0B1B5B] to-[#1D3B94] text-sm font-extrabold text-[#F4B400] shadow-xs">
                    {getInitials(child.fullName)}
                  </div>
                  <div className="min-w-0">
                    <h2 className="truncate text-lg font-extrabold text-[#0B1B5B]">
                      {child.fullName}
                    </h2>
                    <p className="font-mono text-xs text-[#64748B] truncate">
                      {child.studentCode} • {child.courseName || "—"}
                      {child.batchName ? ` (${child.batchName})` : ""}
                    </p>
                  </div>
                </div>
                <Badge variant="gold">{child.relationship}</Badge>
              </div>

              <div className="flex flex-col sm:flex-row items-center gap-4 rounded-2xl border border-[#E2E8F0] bg-[#F8FAFC] p-4">
                <ProgressRing
                  value={child.attendancePercent ?? 0}
                  size={106}
                  strokeWidth={10}
                  color={
                    (child.attendancePercent ?? 0) >= 75 ? "#059669" : "#D97706"
                  }
                  colorEnd="#F4B400"
                  label={t.stage2.teacherPortal.attendance}
                />
                <div className="grid w-full grid-cols-2 gap-2.5 text-center sm:text-left">
                  <div className="rounded-xl border border-[#DDD6FE] bg-white p-3">
                    <p className="text-[11px] font-semibold text-[#5B21B6]">
                      {t.stage3.assignmentsNav}
                    </p>
                    <p className="mt-0.5 text-xl font-extrabold text-[#6D28D9] tabular-nums">
                      {child.pendingAssignments}
                    </p>
                  </div>
                  <div className="rounded-xl border border-[#FDE68A] bg-white p-3">
                    <p className="text-[11px] font-semibold text-[#92400E]">
                      {t.stage3.leavesNav}
                    </p>
                    <p className="mt-0.5 text-xl font-extrabold text-[#B45309] tabular-nums">
                      {child.pendingLeaves}
                    </p>
                  </div>
                </div>
              </div>

              <div className="grid grid-cols-2 sm:grid-cols-3 gap-2 pt-1">
                <Link
                  href="/parent/assignments"
                  className="inline-flex min-h-[44px] items-center justify-center gap-1.5 rounded-xl border border-[#E2E8F0] bg-white px-3 text-xs font-bold text-[#0B1B5B] hover:border-[#0B1B5B]/30 hover:bg-[#E0E7FF]/35 transition-colors svc-focus"
                >
                  <BookOpen className="h-3.5 w-3.5 text-[#8B5CF6]" aria-hidden="true" />
                  <span className="truncate">{t.stage3.assignmentsNav}</span>
                </Link>
                <Link
                  href="/parent/exams"
                  className="inline-flex min-h-[44px] items-center justify-center gap-1.5 rounded-xl border border-[#E2E8F0] bg-white px-3 text-xs font-bold text-[#0B1B5B] hover:border-[#0B1B5B]/30 hover:bg-[#E0E7FF]/35 transition-colors svc-focus"
                >
                  <GraduationCap className="h-3.5 w-3.5 text-[#0B1B5B]" aria-hidden="true" />
                  <span className="truncate">{t.phase5b.examsNav}</span>
                </Link>
                <Link
                  href="/parent/fees"
                  className="inline-flex min-h-[44px] items-center justify-center gap-1.5 rounded-xl border border-[#FDE68A] bg-[#FFFBEB] px-3 text-xs font-bold text-[#92400E] hover:bg-[#FEF3C7] transition-colors svc-focus"
                >
                  <Wallet className="h-3.5 w-3.5 text-[#D97706]" aria-hidden="true" />
                  <span className="truncate">{t.phase5c.feesNav}</span>
                </Link>
                <Link
                  href="/parent/leaves"
                  className="inline-flex min-h-[44px] items-center justify-center gap-1.5 rounded-xl border border-[#E2E8F0] bg-white px-3 text-xs font-bold text-[#0B1B5B] hover:border-[#0B1B5B]/30 hover:bg-[#E0E7FF]/35 transition-colors svc-focus"
                >
                  <CalendarDays className="h-3.5 w-3.5 text-[#059669]" aria-hidden="true" />
                  <span className="truncate">{t.stage3.leavesNav}</span>
                </Link>
                <Link
                  href="/parent/documents"
                  className="inline-flex min-h-[44px] items-center justify-center gap-1.5 rounded-xl border border-[#E2E8F0] bg-white px-3 text-xs font-bold text-[#0B1B5B] hover:border-[#0B1B5B]/30 hover:bg-[#E0E7FF]/35 transition-colors svc-focus"
                >
                  <FolderOpen className="h-3.5 w-3.5 text-[#2563EB]" aria-hidden="true" />
                  <span className="truncate">{t.stage3.documentsNav}</span>
                </Link>
                <Link
                  href="/parent/attendance-calendar"
                  className="inline-flex min-h-[44px] items-center justify-center gap-1.5 rounded-xl bg-[#0B1B5B] px-3 text-xs font-bold text-white hover:bg-[#132A7A] transition-colors svc-focus"
                >
                  <span className="truncate">{t.nav.student.attendance}</span>
                  <ArrowRight className="h-3.5 w-3.5 text-[#F4B400]" aria-hidden="true" />
                </Link>
              </div>
            </Card>
          ))}
        </div>
      )}
    </div>
  );
}
