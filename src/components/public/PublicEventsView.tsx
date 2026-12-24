"use client";

import React from "react";
import { CalendarDays } from "lucide-react";
import { useI18n } from "@/components/providers/I18nProvider";
import { formatDate } from "@/lib/utils";
import { Badge, Card, EmptyState, PageHeader } from "@/components/ui/primitives";

export function PublicEventsView({
  items,
}: {
  items: {
    id: string;
    title_en: string;
    title_gu: string;
    title_hi: string;
    event_type: string;
    event_date: string;
    start_time: string | null;
    end_time: string | null;
    description_en: string;
    description_gu: string;
    description_hi: string;
  }[];
}) {
  const { t, locale } = useI18n();
  return (
    <div className="mx-auto max-w-5xl px-4 py-12 sm:px-6 lg:px-8 space-y-6">
      <PageHeader title={t.pub.sections.eventsTitle} subtitle={t.pub.sections.eventsSubtitle} />
      {items.length === 0 ? (
        <Card>
          <EmptyState
            icon={<CalendarDays className="h-5 w-5" />}
            title={t.pub.sections.eventsTitle}
            description={t.pub.empty.events}
          />
        </Card>
      ) : (
        <div className="space-y-4">
          {items.map((ev) => (
            <Card key={ev.id} className="p-6 space-y-2">
              <div className="flex flex-wrap items-center gap-2">
                <Badge variant="purple">
                  {(t.p2.schedules.types as Record<string, string>)[ev.event_type] ?? ev.event_type}
                </Badge>
                <span className="text-xs font-semibold text-[#64748B]">
                  {formatDate(ev.event_date, locale)}
                  {ev.start_time ? ` • ${ev.start_time}` : ""}
                  {ev.end_time ? ` – ${ev.end_time}` : ""}
                </span>
              </div>
              <h2 className="text-base font-bold text-[#0B1B5B]">
                {locale === "gu" ? ev.title_gu || ev.title_en : locale === "hi" ? ev.title_hi || ev.title_en : ev.title_en}
              </h2>
              {(ev.description_en || ev.description_gu || ev.description_hi) && (
                <p className="text-sm text-[#334155]">
                  {locale === "gu"
                    ? ev.description_gu || ev.description_en
                    : locale === "hi"
                    ? ev.description_hi || ev.description_en
                    : ev.description_en}
                </p>
              )}
            </Card>
          ))}
        </div>
      )}
    </div>
  );
}
