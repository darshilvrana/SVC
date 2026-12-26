"use client";

import React, { useMemo, useState } from "react";
import { ChevronLeft, ChevronRight } from "lucide-react";
import { useI18n } from "@/components/providers/I18nProvider";
import { computeAttendancePercentage } from "@/lib/finance";
import { Button, Card, PageHeader } from "@/components/ui/primitives";

interface AttRecord {
  date: string; // YYYY-MM-DD
  present: number;
  absent: number;
}

export function AttendanceCalendarView({ records }: { records: AttRecord[] }) {
  const { t } = useI18n();
  const [cursor, setCursor] = useState(() => {
    const d = new Date();
    return new Date(d.getFullYear(), d.getMonth(), 1);
  });

  const year = cursor.getFullYear();
  const month = cursor.getMonth();
  const daysInMonth = new Date(year, month + 1, 0).getDate();
  const firstWeekday = new Date(year, month, 1).getDay(); // 0=Sun

  const byDate = useMemo(() => {
    const map = new Map<string, AttRecord>();
    for (const r of records) map.set(r.date.slice(0, 10), r);
    return map;
  }, [records]);

  const monthTotals = useMemo(() => {
    let present = 0;
    let absent = 0;
    for (let d = 1; d <= daysInMonth; d++) {
      const key = `${year}-${String(month + 1).padStart(2, "0")}-${String(d).padStart(2, "0")}`;
      const rec = byDate.get(key);
      if (rec) {
        present += rec.present;
        absent += rec.absent;
      }
    }
    return { present, absent, pct: computeAttendancePercentage(present, absent) };
  }, [byDate, daysInMonth, year, month]);

  const monthLabel = cursor.toLocaleString("en-IN", { month: "long", year: "numeric" });

  return (
    <div className="space-y-6">
      <PageHeader
        title={t.phase5c.calendar.title}
        subtitle={t.phase5c.calendar.subtitle}
        action={
          <div className="mx-auto flex w-full max-w-[260px] items-center justify-between gap-2 rounded-2xl border border-[#E2E8F0] bg-white p-1.5 shadow-xs sm:mx-0">
            <Button
              variant="outline"
              size="sm"
              className="h-9 w-9 shrink-0 rounded-xl p-0"
              aria-label="Previous month"
              onClick={() => setCursor(new Date(year, month - 1, 1))}
            >
              <ChevronLeft className="h-4 w-4" />
            </Button>
            <span className="flex-1 text-center text-sm font-extrabold text-[#0B1B5B] whitespace-nowrap">
              {monthLabel}
            </span>
            <Button
              variant="outline"
              size="sm"
              className="h-9 w-9 shrink-0 rounded-xl p-0"
              aria-label="Next month"
              onClick={() => setCursor(new Date(year, month + 1, 1))}
            >
              <ChevronRight className="h-4 w-4" />
            </Button>
          </div>
        }
      />

      <div className="grid grid-cols-3 gap-3 text-center">
        <Card className="p-4">
          <p className="text-xl font-extrabold text-[#059669]">{monthTotals.present}</p>
          <p className="text-xs text-[#64748B]">{t.phase5c.calendar.present}</p>
        </Card>
        <Card className="p-4">
          <p className="text-xl font-extrabold text-[#DC2626]">{monthTotals.absent}</p>
          <p className="text-xs text-[#64748B]">{t.phase5c.calendar.absent}</p>
        </Card>
        <Card className="p-4">
          <p className="text-xl font-extrabold text-[#0B1B5B]">
            {monthTotals.pct !== null ? `${monthTotals.pct}%` : "—"}
          </p>
          <p className="text-xs text-[#64748B]">{t.phase5c.calendar.percentage}</p>
        </Card>
      </div>

      <Card className="p-4 sm:p-6">
        <div className="grid grid-cols-7 gap-1.5 text-center text-[11px] font-bold text-[#64748B] mb-2">
          {["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"].map((d) => (
            <div key={d}>{d}</div>
          ))}
        </div>
        <div className="grid grid-cols-7 gap-1.5">
          {Array.from({ length: firstWeekday }).map((_, i) => (
            <div key={`pad-${i}`} className="h-14 sm:h-16 rounded-xl bg-transparent" />
          ))}
          {Array.from({ length: daysInMonth }).map((_, idx) => {
            const day = idx + 1;
            const key = `${year}-${String(month + 1).padStart(2, "0")}-${String(day).padStart(2, "0")}`;
            const rec = byDate.get(key);
            const hasPresent = rec && rec.present > 0;
            const hasAbsent = rec && rec.absent > 0;
            return (
              <div
                key={key}
                className={`flex h-14 sm:h-16 flex-col items-center justify-center rounded-xl border text-xs ${
                  hasPresent && !hasAbsent
                    ? "border-[#059669]/40 bg-[#ECFDF5] text-[#065F46]"
                    : hasAbsent && !hasPresent
                    ? "border-[#DC2626]/40 bg-[#FEF2F2] text-[#991B1B]"
                    : hasPresent && hasAbsent
                    ? "border-[#F4B400]/50 bg-[#FFFBEB] text-[#92400E]"
                    : "border-[#E2E8F0] bg-[#F8FAFC] text-[#475569]"
                }`}
              >
                <span className="font-bold">{day}</span>
                {rec && (
                  <span className="text-[10px]">
                    {rec.present}P/{rec.absent}A
                  </span>
                )}
              </div>
            );
          })}
        </div>
      </Card>
    </div>
  );
}
