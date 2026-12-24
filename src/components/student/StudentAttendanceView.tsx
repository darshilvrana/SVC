"use client";

import React from "react";
import { ClipboardCheck } from "lucide-react";
import { useI18n } from "@/components/providers/I18nProvider";
import { formatDate } from "@/lib/utils";
import { Badge, Card, EmptyState, PageHeader } from "@/components/ui/primitives";
import { ProgressRing } from "@/components/ui/ProgressRing";

export function StudentAttendanceView({
  summary,
  history,
}: {
  summary: { present: number; absent: number; total: number; percentage: number };
  history: { id: string; attendance_date: string; session_label: string; status: "PRESENT" | "ABSENT" }[];
}) {
  const { t, locale } = useI18n();

  return (
    <div className="space-y-5">
      <PageHeader title={t.student.attendanceTitle} subtitle={t.student.attendanceSubtitle} />

      <div className="grid grid-cols-1 gap-4 sm:grid-cols-4">
        <Card className="flex items-center justify-center sm:col-span-1">
          <ProgressRing value={summary.percentage} color="#8B5CF6" label={t.student.attendancePercent} />
        </Card>
        <Card className="sm:col-span-3 grid grid-cols-3 gap-3 items-center">
          <div className="rounded-xl bg-[#ECFDF5] p-4 text-center">
            <p className="text-xs font-medium text-[#065F46]">{t.student.presentDays}</p>
            <p className="mt-1 text-2xl font-bold text-[#047857]">{summary.present}</p>
          </div>
          <div className="rounded-xl bg-[#FEF2F2] p-4 text-center">
            <p className="text-xs font-medium text-[#991B1B]">{t.student.absentDays}</p>
            <p className="mt-1 text-2xl font-bold text-[#B91C1C]">{summary.absent}</p>
          </div>
          <div className="rounded-xl bg-[#E0E7FF]/60 p-4 text-center">
            <p className="text-xs font-medium text-[#0B1B5B]">{t.p2.attendance.totalSessions}</p>
            <p className="mt-1 text-2xl font-bold text-[#0B1B5B]">{summary.total}</p>
          </div>
        </Card>
      </div>

      <Card>
        <h2 className="mb-3 text-base font-bold text-[#0B1B5B]">{t.p2.attendance.history}</h2>
        {history.length === 0 ? (
          <EmptyState
            icon={<ClipboardCheck className="h-5 w-5" />}
            title={t.student.noAttendanceTitle}
            description={t.student.noAttendanceBody}
          />
        ) : (
          <div className="divide-y divide-[#E2E8F0]">
            {history.map((h) => (
              <div key={h.id} className="flex items-center justify-between py-3 text-xs">
                <span className="font-medium">
                  {formatDate(h.attendance_date, locale)} • {h.session_label}
                </span>
                <Badge variant={h.status === "PRESENT" ? "success" : "danger"}>
                  {h.status === "PRESENT" ? t.p2.attendance.present : t.p2.attendance.absent}
                </Badge>
              </div>
            ))}
          </div>
        )}
      </Card>
    </div>
  );
}
