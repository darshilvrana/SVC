"use client";

import React, { useMemo, useState } from "react";
import { CalendarDays, Clock } from "lucide-react";
import { useI18n } from "@/components/providers/I18nProvider";
import { cn, formatDate } from "@/lib/utils";
import { Badge, Card, EmptyState, PageHeader } from "@/components/ui/primitives";
import { RevealOnScroll } from "@/components/animation/MotionPrimitives";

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
  const [selectedType, setSelectedType] = useState<string>("ALL");

  const types = useMemo(() => {
    const map = new Map<string, number>();
    for (const ev of items) {
      map.set(ev.event_type, (map.get(ev.event_type) ?? 0) + 1);
    }
    return Array.from(map.entries());
  }, [items]);

  const visible = useMemo(
    () => (selectedType === "ALL" ? items : items.filter((ev) => ev.event_type === selectedType)),
    [items, selectedType]
  );

  return (
    <div className="space-y-5 animate-svc-enter">
      <PageHeader
        title={t.student.scheduleTitle}
        subtitle={t.student.scheduleSubtitle}
        badge={
          items.length > 0 ? (
            <Badge variant="purple">
              <CalendarDays className="h-3 w-3" aria-hidden="true" />
              <span className="svc-num">{items.length}</span>
            </Badge>
          ) : undefined
        }
      />

      {types.length > 1 && (
        <div className="flex flex-wrap gap-2" role="group" aria-label={t.student.scheduleTitle}>
          <button
            type="button"
            aria-pressed={selectedType === "ALL"}
            onClick={() => setSelectedType("ALL")}
            className={cn(
              "inline-flex min-h-[38px] items-center gap-1.5 rounded-xl border px-3.5 text-xs font-bold transition-colors cursor-pointer svc-focus",
              selectedType === "ALL"
                ? "border-[#0B1B5B] bg-svc-gradient text-white shadow-xs"
                : "border-[#E2E8F0] bg-white text-[#475569] hover:border-[#0B1B5B]/30 hover:text-[#0B1B5B]"
            )}
          >
            <span>{t.common.all}</span>
            <span className={cn("svc-num rounded-full px-1.5 py-0.5 text-[10px]", selectedType === "ALL" ? "bg-[#F4B400]/25 text-[#FDE68A]" : "bg-[#E2E8F0] text-[#475569]")}>
              {items.length}
            </span>
          </button>
          {types.map(([typeKey, count]) => {
            const active = selectedType === typeKey;
            const label = (t.p2.schedules.types as Record<string, string>)[typeKey] ?? typeKey;
            return (
              <button
                key={typeKey}
                type="button"
                aria-pressed={active}
                onClick={() => setSelectedType(typeKey)}
                className={cn(
                  "inline-flex min-h-[38px] items-center gap-1.5 rounded-xl border px-3.5 text-xs font-bold transition-colors cursor-pointer svc-focus",
                  active
                    ? "border-[#0B1B5B] bg-svc-gradient text-white shadow-xs"
                    : "border-[#E2E8F0] bg-white text-[#475569] hover:border-[#0B1B5B]/30 hover:text-[#0B1B5B]"
                )}
              >
                <span>{label}</span>
                <span className={cn("svc-num rounded-full px-1.5 py-0.5 text-[10px]", active ? "bg-[#F4B400]/25 text-[#FDE68A]" : "bg-[#E2E8F0] text-[#475569]")}>
                  {count}
                </span>
              </button>
            );
          })}
        </div>
      )}

      {visible.length === 0 ? (
        <EmptyState
          icon={<CalendarDays className="h-6 w-6" />}
          title={t.student.noSchedulesTitle}
          description={t.student.noSchedulesBody}
        />
      ) : (
        <RevealOnScroll className="space-y-3">
          {visible.map((ev) => {
            const parsed = new Date(ev.event_date);
            const valid = !Number.isNaN(parsed.getTime());
            const day = valid ? String(parsed.getDate()).padStart(2, "0") : "—";
            const intlLocale = locale === "gu" ? "gu-IN" : locale === "hi" ? "hi-IN" : "en-IN";
            const month = valid ? parsed.toLocaleString(intlLocale, { month: "short" }) : "";
            const weekday = valid ? parsed.toLocaleString(intlLocale, { weekday: "short" }) : "";

            return (
              <Card
                key={ev.id}
                hoverable
                accent="purple"
                className="flex flex-col sm:flex-row sm:items-center gap-4 p-4 sm:p-5"
              >
                <div className="flex h-16 w-16 shrink-0 flex-col items-center justify-center rounded-2xl bg-svc-gradient-deep text-white shadow-xs ring-1 ring-[#F4B400]/25">
                  <span className="text-[10px] font-bold uppercase tracking-wider text-[#FDE68A]">
                    {month}
                  </span>
                  <span className="text-xl font-black leading-none svc-num">{day}</span>
                  {weekday && (
                    <span className="mt-0.5 text-[9.5px] font-semibold text-[#CBD5E1]">{weekday}</span>
                  )}
                </div>
                <div className="min-w-0 flex-1 space-y-1.5">
                  <div className="flex flex-wrap items-center gap-2">
                    <Badge variant="purple">
                      {(t.p2.schedules.types as Record<string, string>)[ev.event_type] ?? ev.event_type}
                    </Badge>
                    <span className="inline-flex items-center gap-1 rounded-full border border-[#E2E8F0] bg-[#F8FAFC] px-2.5 py-0.5 text-[11px] font-semibold text-[#64748B]">
                      <Clock className="h-3 w-3" aria-hidden="true" />
                      {formatDate(ev.event_date, locale)}
                      {ev.start_time ? ` • ${ev.start_time}` : ""}
                      {ev.end_time ? ` – ${ev.end_time}` : ""}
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
                    <p className="text-xs sm:text-sm text-[#475569] leading-relaxed whitespace-pre-line">
                      {ev.description_en}
                    </p>
                  )}
                </div>
              </Card>
            );
          })}
        </RevealOnScroll>
      )}
    </div>
  );
}
