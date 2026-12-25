"use client";

import React from "react";
import { CalendarDays, Clock } from "lucide-react";
import { useI18n } from "@/components/providers/I18nProvider";
import { formatDate } from "@/lib/utils";
import { Badge, Card, EmptyState, PageHeader } from "@/components/ui/primitives";

interface ScheduleItem {
  id: string;
  title_en: string;
  title_gu: string;
  title_hi: string;
  event_type: string;
  event_date: string;
  start_time: string | null;
  end_time: string | null;
  description_en: string;
}

export function StudentScheduleView({ items }: { items: ScheduleItem[] }) {
  const { t, locale } = useI18n();

  return (
    <div className="space-y-5">
      <PageHeader title={t.student.scheduleTitle} subtitle={t.student.scheduleSubtitle} />
      {items.length === 0 ? (
        <EmptyState
          icon={<CalendarDays className="h-6 w-6" />}
          title={t.student.noSchedulesTitle}
          description={t.student.noSchedulesBody}
        />
      ) : (
        <div className="space-y-3">
          {items.map((ev) => {
            const parsed = new Date(ev.event_date);
            const day = Number.isNaN(parsed.getTime()) ? "—" : String(parsed.getDate()).padStart(2, "0");
            const month = Number.isNaN(parsed.getTime())
              ? ""
              : parsed.toLocaleString(locale === "gu" ? "gu-IN" : locale === "hi" ? "hi-IN" : "en-IN", {
                  month: "short",
                });

            return (
              <Card key={ev.id} hoverable className="flex flex-col sm:flex-row sm:items-center gap-4 p-4 sm:p-5">
                <div className="flex h-14 w-14 shrink-0 flex-col items-center justify-center rounded-2xl bg-gradient-to-br from-[#0B1B5B] to-[#1D3B94] text-white shadow-xs">
                  <span className="text-[10px] font-bold uppercase tracking-wider text-[#FDE68A]">
                    {month}
                  </span>
                  <span className="text-xl font-extrabold leading-none tabular-nums">{day}</span>
                </div>
                <div className="min-w-0 flex-1 space-y-1">
                  <div className="flex flex-wrap items-center gap-2">
                    <Badge variant="purple">
                      {(t.p2.schedules.types as Record<string, string>)[ev.event_type] ?? ev.event_type}
                    </Badge>
                    <span className="inline-flex items-center gap-1 text-xs font-medium text-[#64748B]">
                      <Clock className="h-3.5 w-3.5" aria-hidden="true" />
                      {formatDate(ev.event_date, locale)}
                      {ev.start_time ? ` • ${ev.start_time}` : ""}
                    </span>
                  </div>
                  <h3 className="text-sm sm:text-base font-extrabold text-[#0B1B5B]">
                    {locale === "gu"
                      ? ev.title_gu || ev.title_en
                      : locale === "hi"
                      ? ev.title_hi || ev.title_en
                      : ev.title_en}
                  </h3>
                  {ev.description_en && (
                    <p className="text-xs sm:text-sm text-[#475569] leading-relaxed">
                      {ev.description_en}
                    </p>
                  )}
                </div>
              </Card>
            );
          })}
        </div>
      )}
    </div>
  );
}
