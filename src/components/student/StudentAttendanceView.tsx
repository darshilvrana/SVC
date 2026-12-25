"use client";

import React from "react";
import {
  CheckCircle2,
  ClipboardCheck,
  Clock,
  Sparkles,
  XCircle,
  CalendarDays,
} from "lucide-react";
import { useI18n } from "@/components/providers/I18nProvider";
import { formatDate } from "@/lib/utils";
import { Badge, Card, EmptyState, PageHeader } from "@/components/ui/primitives";
import { ProgressRing } from "@/components/ui/ProgressRing";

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

  const standing =
    summary.total === 0
      ? { label: "No Data", tone: "bg-white/15 text-[#E0E7FF] border-white/25" }
      : summary.percentage >= 85
      ? { label: "Excellent Standing", tone: "bg-[#10B981]/20 text-[#A7F3D0] border-[#34D399]/40" }
      : summary.percentage >= 75
      ? { label: "On Track", tone: "bg-[#F4B400]/20 text-[#FDE68A] border-[#F4B400]/40" }
      : { label: "Needs Attention", tone: "bg-[#EF4444]/20 text-[#FECACA] border-[#F87171]/40" };

  const ringColor =
    summary.percentage >= 85 ? "#10B981" : summary.percentage >= 75 ? "#8B5CF6" : "#F59E0B";
  const ringEnd =
    summary.percentage >= 85 ? "#34D399" : summary.percentage >= 75 ? "#F4B400" : "#EF4444";

  return (
    <div className="space-y-6 animate-svc-enter">
      <PageHeader
        title={t.student.attendanceTitle}
        subtitle={t.student.attendanceSubtitle}
      />

      {/* Premium Royal Indigo & Gold Hero Overview */}
      <div className="relative overflow-hidden rounded-3xl bg-svc-gradient-deep p-6 text-white shadow-[0_20px_44px_-16px_rgba(11,27,91,0.45)] sm:p-8">
        <div className="svc-dot-pattern absolute inset-0 opacity-35 pointer-events-none" aria-hidden="true" />
        <div className="animate-svc-pulse-soft pointer-events-none absolute -top-20 -right-16 h-64 w-64 rounded-full bg-[#8B5CF6]/25 blur-3xl" aria-hidden="true" />
        <div className="animate-svc-float pointer-events-none absolute -bottom-20 -left-16 h-56 w-56 rounded-full bg-[#F4B400]/18 blur-3xl" aria-hidden="true" />

        <div className="relative z-10 grid grid-cols-1 items-center gap-8 lg:grid-cols-12">
          {/* Glowing Gradient Progress Ring */}
          <div className="flex flex-col items-center justify-center lg:col-span-4">
            <div className="rounded-full bg-white/5 p-3 ring-1 ring-white/12 backdrop-blur-xs">
              <ProgressRing
                value={summary.percentage}
                size={156}
                strokeWidth={12}
                color={ringColor}
                colorEnd={ringEnd}
                variant="dark"
                label={t.student.attendancePercent}
              />
            </div>
            <span
              className={`mt-4 inline-flex items-center gap-1.5 rounded-full border px-3.5 py-1 text-[11px] font-bold tracking-wide ${standing.tone}`}
            >
              <Sparkles className="h-3 w-3" aria-hidden="true" />
              {standing.label}
            </span>
          </div>

          {/* Crisp KPI Breakdown Tiles */}
          <div className="grid grid-cols-1 gap-3.5 sm:grid-cols-3 lg:col-span-8">
            <div className="group rounded-2xl border border-white/14 bg-white/8 p-5 backdrop-blur-xs transition-all duration-200 hover:-translate-y-0.5 hover:border-[#34D399]/50 hover:bg-white/12">
              <div className="flex items-center justify-between">
                <span className="flex h-10 w-10 items-center justify-center rounded-xl bg-[#10B981]/20 text-[#6EE7B7]">
                  <CheckCircle2 className="h-5 w-5" aria-hidden="true" />
                </span>
                <span className="text-[10px] font-bold uppercase tracking-wider text-[#A7F3D0]">
                  {t.p2.attendance.present}
                </span>
              </div>
              <p className="mt-4 tabular-nums text-3xl font-extrabold text-white">
                {summary.present}
              </p>
              <p className="mt-0.5 text-xs text-[#CBD5E1]">{t.student.presentDays}</p>
            </div>

            <div className="group rounded-2xl border border-white/14 bg-white/8 p-5 backdrop-blur-xs transition-all duration-200 hover:-translate-y-0.5 hover:border-[#F87171]/50 hover:bg-white/12">
              <div className="flex items-center justify-between">
                <span className="flex h-10 w-10 items-center justify-center rounded-xl bg-[#EF4444]/20 text-[#FCA5A5]">
                  <XCircle className="h-5 w-5" aria-hidden="true" />
                </span>
                <span className="text-[10px] font-bold uppercase tracking-wider text-[#FECACA]">
                  {t.p2.attendance.absent}
                </span>
              </div>
              <p className="mt-4 tabular-nums text-3xl font-extrabold text-white">
                {summary.absent}
              </p>
              <p className="mt-0.5 text-xs text-[#CBD5E1]">{t.student.absentDays}</p>
            </div>

            <div className="group rounded-2xl border border-white/14 bg-white/8 p-5 backdrop-blur-xs transition-all duration-200 hover:-translate-y-0.5 hover:border-[#F4B400]/55 hover:bg-white/12">
              <div className="flex items-center justify-between">
                <span className="flex h-10 w-10 items-center justify-center rounded-xl bg-[#F4B400]/20 text-[#FDE68A]">
                  <Clock className="h-5 w-5" aria-hidden="true" />
                </span>
                <span className="text-[10px] font-bold uppercase tracking-wider text-[#FDE68A]">
                  Total
                </span>
              </div>
              <p className="mt-4 tabular-nums text-3xl font-extrabold text-white">
                {summary.total}
              </p>
              <p className="mt-0.5 text-xs text-[#CBD5E1]">{t.p2.attendance.totalSessions}</p>
            </div>
          </div>
        </div>
      </div>

      {/* Artistic Attendance History Card */}
      <Card className="svc-card-artistic p-6">
        <div className="mb-4 flex items-center justify-between gap-2">
          <div className="flex items-center gap-2.5">
            <span className="flex h-9 w-9 items-center justify-center rounded-xl bg-[#E0E7FF] text-[#0B1B5B]">
              <CalendarDays className="h-4 w-4" aria-hidden="true" />
            </span>
            <h2 className="text-base font-bold text-[#0B1B5B]">{t.p2.attendance.history}</h2>
          </div>
          {history.length > 0 && (
            <Badge variant="indigo">{history.length}</Badge>
          )}
        </div>

        {history.length === 0 ? (
          <EmptyState
            icon={<ClipboardCheck className="h-5 w-5" />}
            title={t.student.noAttendanceTitle}
            description={t.student.noAttendanceBody}
          />
        ) : (
          <div className="space-y-2.5">
            {history.map((h) => {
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
