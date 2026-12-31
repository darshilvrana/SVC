"use client";

import React, { useMemo, useState } from "react";
import Link from "next/link";
import {
  CheckCircle2,
  ClipboardCheck,
  Clock,
  Sparkles,
  XCircle,
  CalendarDays,
  ArrowRight,
} from "lucide-react";
import { useI18n } from "@/components/providers/I18nProvider";
import { cn, formatDate } from "@/lib/utils";
import { Badge, Card, EmptyState, PageHeader } from "@/components/ui/primitives";
import { ProgressRing } from "@/components/ui/ProgressRing";

type StatusFilter = "ALL" | "PRESENT" | "ABSENT";

export function StudentAttendanceView({
  summary,
  history,
}: {
  summary: { present: number; absent: number; total: number; percentage: number };
  history: {
    id: string;
    attendance_date: string;
    session_label: string;
    status: "PRESENT" | "ABSENT";
  }[];
}) {
  const { t, locale } = useI18n();
  const [filter, setFilter] = useState<StatusFilter>("ALL");

  const standing =
    summary.total === 0
      ? { label: "—", tone: "bg-white/15 text-[#E0E7FF] border-white/25" }
      : summary.percentage >= 85
      ? { label: "85%+", tone: "bg-[#10B981]/20 text-[#A7F3D0] border-[#34D399]/40" }
      : summary.percentage >= 75
      ? { label: "75%+", tone: "bg-[#F4B400]/20 text-[#FDE68A] border-[#F4B400]/40" }
      : { label: "<75%", tone: "bg-[#EF4444]/20 text-[#FECACA] border-[#F87171]/40" };

  const ringColor =
    summary.percentage >= 85 ? "#10B981" : summary.percentage >= 75 ? "#8B5CF6" : "#F59E0B";
  const ringEnd =
    summary.percentage >= 85 ? "#34D399" : summary.percentage >= 75 ? "#F4B400" : "#EF4444";

  const presentRatio =
    summary.total > 0 ? Math.round((summary.present / summary.total) * 100) : 0;

  const filteredHistory = useMemo(
    () => (filter === "ALL" ? history : history.filter((h) => h.status === filter)),
    [filter, history]
  );

  const presentCount = useMemo(
    () => history.filter((h) => h.status === "PRESENT").length,
    [history]
  );
  const absentCount = useMemo(
    () => history.filter((h) => h.status === "ABSENT").length,
    [history]
  );

  return (
    <div className="space-y-6 animate-svc-enter">
      <PageHeader
        title={t.student.attendanceTitle}
        subtitle={t.student.attendanceSubtitle}
        action={
          <Link
            href="/student/attendance-calendar"
            className="inline-flex min-h-[42px] items-center gap-2 rounded-xl border border-[#CBD5E1] bg-white px-4 text-xs font-bold text-[#0B1B5B] shadow-xs transition-colors hover:border-[#0B1B5B]/35 hover:bg-[#E0E7FF]/35 svc-focus"
          >
            <CalendarDays className="h-4 w-4 text-[#6D28D9]" aria-hidden="true" />
            <span>{t.common.viewAll}</span>
            <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
          </Link>
        }
      />

      {/* Premium Royal Indigo & Gold Hero Overview (GPU-free) */}
      <div className="relative overflow-hidden rounded-2xl sm:rounded-3xl bg-svc-gradient-deep p-4 text-white shadow-[0_16px_36px_-14px_rgba(11,27,91,0.45)] sm:p-6 lg:p-8">
        <div className="svc-dot-pattern absolute inset-0 opacity-35 pointer-events-none" aria-hidden="true" />
        <div className="svc-glow-indigo pointer-events-none absolute -top-20 -right-16 h-64 w-64 rounded-full" aria-hidden="true" />
        <div className="svc-glow-gold pointer-events-none absolute -bottom-20 -left-16 h-56 w-56 rounded-full opacity-75" aria-hidden="true" />

        <div className="relative z-10 grid grid-cols-1 items-center gap-4 sm:gap-6 lg:grid-cols-12 lg:gap-8">
          <div className="flex flex-col items-center justify-center lg:col-span-4">
            <div className="rounded-full bg-white/8 p-2 ring-1 ring-white/15 sm:p-3">
              <ProgressRing
                value={summary.percentage}
                size={118}
                strokeWidth={10}
                color={ringColor}
                colorEnd={ringEnd}
                variant="dark"
                label={t.student.attendancePercent}
              />
            </div>
            <span
              className={`mt-2.5 inline-flex items-center gap-1 rounded-full border px-3 py-0.5 text-[10px] font-bold tracking-wide sm:mt-3.5 sm:px-3.5 sm:py-1 sm:text-[11px] svc-num ${standing.tone}`}
            >
              <Sparkles className="h-3 w-3" aria-hidden="true" />
              <span>{standing.label}</span>
            </span>
          </div>

          <div className="space-y-3 lg:col-span-8">
            <div className="grid grid-cols-3 gap-2 sm:gap-3.5">
              <div className="rounded-xl sm:rounded-2xl border border-white/14 bg-white/10 p-2.5 text-center transition-all duration-200 hover:-translate-y-0.5 hover:border-[#34D399]/50 sm:p-4 sm:text-left lg:p-5">
                <div className="flex items-center justify-center sm:justify-between">
                  <span className="flex h-7 w-7 items-center justify-center rounded-lg bg-[#10B981]/20 text-[#6EE7B7] sm:h-9 sm:w-9 sm:rounded-xl">
                    <CheckCircle2 className="h-4 w-4 sm:h-5 sm:w-5" aria-hidden="true" />
                  </span>
                  <span className="hidden text-[10px] font-bold uppercase tracking-wider text-[#A7F3D0] sm:inline">
                    {t.p2.attendance.present}
                  </span>
                </div>
                <p className="mt-2 svc-num text-xl font-extrabold text-white sm:mt-3 sm:text-2xl lg:text-3xl">
                  {summary.present}
                </p>
                <p className="mt-0.5 truncate text-[10px] text-[#CBD5E1] sm:text-xs">{t.student.presentDays}</p>
              </div>

              <div className="rounded-xl sm:rounded-2xl border border-white/14 bg-white/10 p-2.5 text-center transition-all duration-200 hover:-translate-y-0.5 hover:border-[#F87171]/50 sm:p-4 sm:text-left lg:p-5">
                <div className="flex items-center justify-center sm:justify-between">
                  <span className="flex h-7 w-7 items-center justify-center rounded-lg bg-[#EF4444]/20 text-[#FCA5A5] sm:h-9 sm:w-9 sm:rounded-xl">
                    <XCircle className="h-4 w-4 sm:h-5 sm:w-5" aria-hidden="true" />
                  </span>
                  <span className="hidden text-[10px] font-bold uppercase tracking-wider text-[#FECACA] sm:inline">
                    {t.p2.attendance.absent}
                  </span>
                </div>
                <p className="mt-2 svc-num text-xl font-extrabold text-white sm:mt-3 sm:text-2xl lg:text-3xl">
                  {summary.absent}
                </p>
                <p className="mt-0.5 truncate text-[10px] text-[#CBD5E1] sm:text-xs">{t.student.absentDays}</p>
              </div>

              <div className="rounded-xl sm:rounded-2xl border border-white/14 bg-white/10 p-2.5 text-center transition-all duration-200 hover:-translate-y-0.5 hover:border-[#F4B400]/55 sm:p-4 sm:text-left lg:p-5">
                <div className="flex items-center justify-center sm:justify-between">
                  <span className="flex h-7 w-7 items-center justify-center rounded-lg bg-[#F4B400]/20 text-[#FDE68A] sm:h-9 sm:w-9 sm:rounded-xl">
                    <Clock className="h-4 w-4 sm:h-5 sm:w-5" aria-hidden="true" />
                  </span>
                  <span className="hidden text-[10px] font-bold uppercase tracking-wider text-[#FDE68A] sm:inline">
                    {t.common.all}
                  </span>
                </div>
                <p className="mt-2 svc-num text-xl font-extrabold text-white sm:mt-3 sm:text-2xl lg:text-3xl">
                  {summary.total}
                </p>
                <p className="mt-0.5 truncate text-[10px] text-[#CBD5E1] sm:text-xs">{t.p2.attendance.totalSessions}</p>
              </div>
            </div>

            {summary.total > 0 && (
              <div className="space-y-1.5">
                <div className="flex h-2.5 w-full overflow-hidden rounded-full bg-white/12">
                  <div
                    className="h-full bg-[#10B981] transition-all duration-500"
                    style={{ width: `${presentRatio}%` }}
                  />
                  <div
                    className="h-full bg-[#EF4444] transition-all duration-500"
                    style={{ width: `${100 - presentRatio}%` }}
                  />
                </div>
                <div className="flex items-center justify-between text-[10.5px] font-semibold text-[#CBD5E1]">
                  <span className="inline-flex items-center gap-1.5">
                    <span className="h-2 w-2 rounded-full bg-[#10B981]" aria-hidden="true" />
                    {t.p2.attendance.present} ({presentRatio}%)
                  </span>
                  <span className="inline-flex items-center gap-1.5">
                    <span className="h-2 w-2 rounded-full bg-[#EF4444]" aria-hidden="true" />
                    {t.p2.attendance.absent} ({100 - presentRatio}%)
                  </span>
                </div>
              </div>
            )}
          </div>
        </div>
      </div>

      {/* Attendance History with Status Filter Pills */}
      <Card className="svc-card-artistic p-5 sm:p-6">
        <div className="mb-4 flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between border-b border-[#E2E8F0] pb-3.5">
          <div className="flex items-center gap-2.5">
            <span className="flex h-9 w-9 items-center justify-center rounded-xl bg-[#E0E7FF] text-[#0B1B5B]">
              <CalendarDays className="h-4 w-4" aria-hidden="true" />
            </span>
            <h2 className="text-base font-extrabold text-[#0B1B5B]">{t.p2.attendance.history}</h2>
            {history.length > 0 && <Badge variant="indigo">{filteredHistory.length}</Badge>}
          </div>

          {history.length > 0 && (
            <div className="flex flex-wrap gap-1.5" role="group" aria-label={t.p2.attendance.history}>
              {(
                [
                  { id: "ALL", label: t.common.all, count: history.length },
                  { id: "PRESENT", label: t.p2.attendance.present, count: presentCount },
                  { id: "ABSENT", label: t.p2.attendance.absent, count: absentCount },
                ] as { id: StatusFilter; label: string; count: number }[]
              ).map((pill) => {
                const active = filter === pill.id;
                return (
                  <button
                    key={pill.id}
                    type="button"
                    aria-pressed={active}
                    onClick={() => setFilter(pill.id)}
                    className={cn(
                      "inline-flex min-h-[36px] items-center gap-1.5 rounded-xl border px-3 text-xs font-bold transition-colors cursor-pointer svc-focus",
                      active
                        ? "border-[#0B1B5B] bg-[#0B1B5B] text-white"
                        : "border-[#E2E8F0] bg-[#F8FAFC] text-[#475569] hover:border-[#0B1B5B]/30 hover:text-[#0B1B5B]"
                    )}
                  >
                    <span>{pill.label}</span>
                    <span
                      className={cn(
                        "svc-num rounded-full px-1.5 py-0.5 text-[10px]",
                        active ? "bg-[#F4B400]/25 text-[#FDE68A]" : "bg-[#E2E8F0] text-[#475569]"
                      )}
                    >
                      {pill.count}
                    </span>
                  </button>
                );
              })}
            </div>
          )}
        </div>

        {filteredHistory.length === 0 ? (
          <EmptyState
            icon={<ClipboardCheck className="h-5 w-5" />}
            title={t.student.noAttendanceTitle}
            description={t.student.noAttendanceBody}
          />
        ) : (
          <div className="space-y-2.5">
            {filteredHistory.map((h) => {
              const isPresent = h.status === "PRESENT";
              return (
                <div
                  key={h.id}
                  className={`flex items-center justify-between gap-3 rounded-xl border border-[#E2E8F0] bg-white px-4 py-3.5 transition-all duration-200 hover:border-[#0B1B5B]/20 hover:shadow-xs border-l-4 ${
                    isPresent ? "border-l-[#059669]" : "border-l-[#DC2626]"
                  }`}
                >
                  <div className="flex items-center gap-3 min-w-0">
                    <span
                      className={`flex h-8 w-8 shrink-0 items-center justify-center rounded-lg ${
                        isPresent
                          ? "bg-[#ECFDF5] text-[#059669]"
                          : "bg-[#FEF2F2] text-[#DC2626]"
                      }`}
                    >
                      {isPresent ? (
                        <CheckCircle2 className="h-4 w-4" aria-hidden="true" />
                      ) : (
                        <XCircle className="h-4 w-4" aria-hidden="true" />
                      )}
                    </span>
                    <div className="min-w-0">
                      <p className="truncate text-sm font-bold text-[#0F172A]">
                        {formatDate(h.attendance_date, locale)}
                      </p>
                      <p className="text-[11px] font-medium text-[#64748B]">
                        {h.session_label}
                      </p>
                    </div>
                  </div>
                  <Badge variant={isPresent ? "success" : "danger"}>
                    {isPresent ? t.p2.attendance.present : t.p2.attendance.absent}
                  </Badge>
                </div>
              );
            })}
          </div>
        )}
      </Card>
    </div>
  );
}
