"use client";

import React from "react";
import { CalendarDays, Clock } from "lucide-react";
import { useI18n } from "@/components/providers/I18nProvider";
import { formatDate } from "@/lib/utils";
import { Badge, Card, EmptyState, PageHeader } from "@/components/ui/primitives";
import { RevealOnScroll } from "@/components/animation/MotionPrimitives";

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
    <div className="mx-auto max-w-5xl px-4 py-12 sm:px-6 lg:px-8 space-y-7">
      <PageHeader
        title={t.pub.sections.eventsTitle}
        subtitle={t.pub.sections.eventsSubtitle}
        badge={
          <Badge variant="purple">
            <CalendarDays className="h-3 w-3" aria-hidden="true" />
            <span>{items.length}</span>
          </Badge>
        }
      />
      {items.length === 0 ? (
        <Card>
          <EmptyState
            icon={<CalendarDays className="h-5 w-5" />}
            title={t.pub.sections.eventsTitle}
            description={t.pub.empty.events}
          />
        </Card>
      ) : (
        <RevealOnScroll className="space-y-4">
          {items.map((ev) => {
            const dateObj = new Date(ev.event_date);
            const validDate = !Number.isNaN(dateObj.getTime());
            const day = validDate ? dateObj.getDate() : "";
            const month = validDate
              ? dateObj.toLocaleString(
                  locale === "gu" ? "gu-IN" : locale === "hi" ? "hi-IN" : "en-IN",
                  { month: "short" }
                )
              : "";
            const year = validDate ? dateObj.getFullYear() : "";
            const title =
              locale === "gu"
                ? ev.title_gu || ev.title_en
                : locale === "hi"
                ? ev.title_hi || ev.title_en
                : ev.title_en;
            const desc =
              locale === "gu"
                ? ev.description_gu || ev.description_en
                : locale === "hi"
                ? ev.description_hi || ev.description_en
                : ev.description_en;

            return (
              <article
                key={ev.id}
                className="group svc-card-artistic flex flex-col gap-4 p-5 sm:flex-row sm:items-start sm:p-6"
              >
                <span
                  className="absolute inset-x-0 top-0 h-[3px] bg-gradient-to-r from-[#8B5CF6] via-[#C4B5FD] to-[#0B1B5B] opacity-75 transition-opacity group-hover:opacity-100"
                  aria-hidden="true"
                />
                {validDate && (
                  <div className="flex h-16 w-16 shrink-0 flex-col items-center justify-center rounded-2xl border border-[#DDD6FE] bg-gradient-to-b from-[#F5F3FF] to-[#EDE9FE] text-[#6D28D9] leading-none shadow-xs">
                    <span className="text-[10px] font-bold uppercase tracking-wider">{month}</span>
                    <span className="svc-num mt-0.5 text-xl font-black text-[#0B1B5B]">{day}</span>
                    <span className="svc-num mt-0.5 text-[9.5px] font-semibold text-[#7C3AED]">{year}</span>
                  </div>
                )}

                <div className="min-w-0 flex-1 space-y-2">
                  <div className="flex flex-wrap items-center gap-2">
                    <Badge variant="purple">
                      {(t.p2.schedules.types as Record<string, string>)[ev.event_type] ?? ev.event_type}
                    </Badge>
                    <span className="inline-flex items-center gap-1 rounded-full bg-[#F8FAFC] border border-[#E2E8F0] px-2.5 py-0.5 text-[11px] font-semibold text-[#64748B]">
                      <Clock className="h-3 w-3" aria-hidden="true" />
                      <span>
                        {formatDate(ev.event_date, locale)}
                        {ev.start_time ? ` • ${ev.start_time}` : ""}
                        {ev.end_time ? ` – ${ev.end_time}` : ""}
                      </span>
                    </span>
                  </div>
                  <h2 className="text-base font-extrabold text-[#0B1B5B] sm:text-lg">{title}</h2>
                  {desc && (
                    <p className="text-sm leading-relaxed text-[#334155] whitespace-pre-line">{desc}</p>
                  )}
                </div>
              </article>
            );
          })}
        </RevealOnScroll>
      )}
    </div>
  );
}
