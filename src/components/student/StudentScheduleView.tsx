"use client";

import React from "react";
import { CalendarDays } from "lucide-react";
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
    <div>
      <PageHeader title={t.student.scheduleTitle} subtitle={t.student.scheduleSubtitle} />
      {items.length === 0 ? (
        <Card>
          <EmptyState
            icon={<CalendarDays className="h-5 w-5" />}
            title={t.student.noSchedulesTitle}
            description={t.student.noSchedulesBody}
          />
        </Card>
      ) : (
        <div className="space-y-3">
          {items.map((ev) => (
            <Card key={ev.id} hoverable className="space-y-1.5">
              <div className="flex flex-wrap items-center gap-2">
                <Badge variant="purple">
                  {(t.p2.schedules.types as Record<string, string>)[ev.event_type] ?? ev.event_type}
                </Badge>
                <span className="text-xs font-semibold text-[#64748B]">
                  {formatDate(ev.event_date, locale)}
                  {ev.start_time ? ` • ${ev.start_time}` : ""}
                </span>
              </div>
              <h3 className="text-sm font-bold text-[#0B1B5B]">
                {locale === "gu" ? ev.title_gu || ev.title_en : locale === "hi" ? ev.title_hi || ev.title_en : ev.title_en}
              </h3>
              {ev.description_en && <p className="text-xs text-[#475569]">{ev.description_en}</p>}
            </Card>
          ))}
        </div>
      )}
    </div>
  );
}
