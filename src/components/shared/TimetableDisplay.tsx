"use client";

import React, { useEffect, useMemo, useState } from "react";
import {
  Clock,
  MapPin,
  User,
  AlertTriangle,
  LayoutGrid,
  Table2,
  CalendarDays,
  BookOpen,
} from "lucide-react";
import { cn } from "@/lib/utils";
import { useI18n } from "@/components/providers/I18nProvider";
import {
  DAY_LABELS,
  SESSION_LABELS,
  WEEKDAY_NUMBERS,
  formatTimeRange,
  getSessionBadgeVariant,
  getTimetableSubjectLabel,
  getTodayWeekday,
  getTomorrowWeekday,
  type TimetableEntry,
  type TimetableSessionWindow,
} from "@/lib/timetable";
import { Badge, Card, EmptyState } from "@/components/ui/primitives";

type DayFilter = "WEEKLY" | "TODAY" | "TOMORROW" | "WEEKEND" | 1 | 2 | 3 | 4 | 5 | 6 | 7;
type ViewMode = "table" | "cards";

export function TimetableSessionWindowsBar({
  windows,
}: {
  windows: TimetableSessionWindow[];
}) {
  const { locale } = useI18n();

  // Deduplicate identical windows across courses when viewing multiple standards
  const unique = useMemo(() => {
    const map = new Map<string, TimetableSessionWindow>();
    for (const w of windows) {
      const key = `${w.session_type}-${w.day_scope}-${w.start_time}-${w.end_time}-${w.needs_verification}`;
      if (!map.has(key)) map.set(key, w);
    }
    return [...map.values()];
  }, [windows]);

  if (windows.length === 0) return null;

  const scopeLabels: Record<string, string> = {
    MON_THU: locale === "gu" ? "સોમ–ગુરુ" : locale === "hi" ? "सोम–गुरु" : "Mon–Thu",
    MON_FRI: locale === "gu" ? "સોમ–શુક્ર" : locale === "hi" ? "सोम–शुक्र" : "Mon–Fri",
    MON_SAT: locale === "gu" ? "સોમ–શનિ" : locale === "hi" ? "सोम–शनि" : "Mon–Sat",
    ALL_DAYS: locale === "gu" ? "દરરોજ" : locale === "hi" ? "प्रतिदिन" : "Mon–Sun",
    SATURDAY: DAY_LABELS[locale][6].full,
    SUNDAY: DAY_LABELS[locale][7].full,
  };

  return (
    <div className="rounded-2xl border border-[#C7D2FE]/80 bg-gradient-to-r from-[#EEF2FF]/75 via-white to-[#FFFBEB]/65 p-4 shadow-xs">
      <div className="mb-2.5 flex flex-wrap items-center justify-center gap-2 text-center sm:justify-start">
        <span className="inline-flex items-center gap-1.5 text-[11px] font-bold uppercase tracking-[0.09em] text-[#0B1B5B]">
          <Clock className="h-3.5 w-3.5 text-[#F4B400]" aria-hidden="true" />
          {locale === "gu"
            ? "સંદર્ભ સત્ર સમય"
            : locale === "hi"
            ? "संदर्भ सत्र समय"
            : "Reference Session Timings"}
        </span>
      </div>
      <div className="flex flex-wrap items-center justify-center gap-2 sm:justify-start">
        {unique.map((w) => (
          <div
            key={w.id}
            title={w.verification_note ?? undefined}
            className={cn(
              "inline-flex flex-wrap items-center gap-1.5 rounded-xl border px-3 py-1.5 text-xs",
              w.needs_verification
                ? "border-[#FDE68A] bg-[#FFFBEB] text-[#92400E]"
                : "border-[#E2E8F0] bg-white text-[#0F172A]"
            )}
          >
            <Badge variant={getSessionBadgeVariant(w.session_type)}>
              {SESSION_LABELS[locale][w.session_type]}
            </Badge>
            <span className="font-semibold text-[#64748B]">
              {scopeLabels[w.day_scope] ?? w.day_scope}:
            </span>
            <span className="font-bold tabular-nums">
              {formatTimeRange(w.start_time, w.end_time, "—")}
            </span>
            {w.needs_verification && (
              <AlertTriangle className="h-3.5 w-3.5 text-[#D97706]" aria-hidden="true" />
            )}
          </div>
        ))}
      </div>
    </div>
  );
}

export function TimetableDisplay({
  entries,
  windows = [],
  showCourse = false,
  emptyTitle,
  emptyBody,
  defaultView = "table",
}: {
  entries: TimetableEntry[];
  windows?: TimetableSessionWindow[];
  showCourse?: boolean;
  emptyTitle: string;
  emptyBody: string;
  defaultView?: ViewMode;
}) {
  const { locale } = useI18n();
  const [dayFilter, setDayFilter] = useState<DayFilter>("WEEKLY");
  const [viewMode, setViewMode] = useState<ViewMode>(defaultView);

  const [today, setToday] = useState<number>(0);
  const [tomorrow, setTomorrow] = useState<number>(0);

  useEffect(() => {
    setToday(getTodayWeekday());
    setTomorrow(getTomorrowWeekday());
  }, []);

  const visibleEntries = useMemo(() => {
    if (dayFilter === "WEEKLY") return entries;
    if (dayFilter === "TODAY") return entries.filter((e) => e.weekday === today);
    if (dayFilter === "TOMORROW") return entries.filter((e) => e.weekday === tomorrow);
    if (dayFilter === "WEEKEND") return entries.filter((e) => e.weekday === 6 || e.weekday === 7);
    return entries.filter((e) => e.weekday === dayFilter);
  }, [entries, dayFilter, today, tomorrow]);

  const timePendingLabel =
    locale === "gu"
      ? "સમય ચકાસણી બાકી"
      : locale === "hi"
      ? "समय पुष्टि लंबित"
      : "Timing Pending";

  const quickTabs: { id: DayFilter; label: string }[] = [
    { id: "WEEKLY", label: locale === "gu" ? "સાપ્તાહિક" : locale === "hi" ? "साप्ताहिक" : "Weekly" },
    { id: "TODAY", label: locale === "gu" ? "આજે" : locale === "hi" ? "आज" : "Today" },
    { id: "TOMORROW", label: locale === "gu" ? "આવતીકાલે" : locale === "hi" ? "कल" : "Tomorrow" },
    { id: "WEEKEND", label: locale === "gu" ? "શનિ–રવિ" : locale === "hi" ? "सप्ताहांत" : "Weekend" },
  ];

  // Build day-grouped columns for weekly table view
  const activeDays = useMemo(() => {
    if (dayFilter === "TODAY") return [today];
    if (dayFilter === "TOMORROW") return [tomorrow];
    if (dayFilter === "WEEKEND") return [6, 7];
    if (typeof dayFilter === "number") return [dayFilter];
    return [...WEEKDAY_NUMBERS];
  }, [dayFilter, today, tomorrow]);

  // Group entries by weekday for the structured horizontal matrix
  const byDay = useMemo(() => {
    const map = new Map<number, TimetableEntry[]>();
    for (const d of WEEKDAY_NUMBERS) map.set(d, []);
    for (const e of visibleEntries) {
      const list = map.get(e.weekday) ?? [];
      list.push(e);
      map.set(e.weekday, list);
    }
    return map;
  }, [visibleEntries]);

  return (
    <div className="space-y-4">
      <TimetableSessionWindowsBar windows={windows} />

      {/* Controls Bar */}
      <div className="flex flex-col items-center gap-3 rounded-2xl border border-[#E2E8F0] bg-white p-3 shadow-xs lg:flex-row lg:justify-between">
        {/* Quick Day Scope Tabs */}
        <div className="flex flex-wrap items-center justify-center gap-1.5">
          {quickTabs.map((tab) => {
            const active = dayFilter === tab.id;
            return (
              <button
                key={String(tab.id)}
                type="button"
                onClick={() => setDayFilter(tab.id)}
                className={cn(
                  "min-h-[36px] rounded-full border px-3.5 text-xs font-bold transition-all cursor-pointer svc-focus whitespace-nowrap",
                  active
                    ? "border-[#0B1B5B] bg-[#0B1B5B] text-white shadow-xs"
                    : "border-transparent bg-[#F8FAFC] text-[#475569] hover:border-[#0B1B5B]/25 hover:text-[#0B1B5B]"
                )}
              >
                {tab.label}
              </button>
            );
          })}
          <span className="hidden h-5 w-px bg-[#E2E8F0] sm:inline-block mx-1" aria-hidden="true" />
          {WEEKDAY_NUMBERS.map((d) => {
            const active = dayFilter === d;
            const isWeekend = d >= 6;
            return (
              <button
                key={d}
                type="button"
                onClick={() => setDayFilter(d)}
                className={cn(
                  "min-h-[36px] min-w-[46px] rounded-full border px-2.5 text-xs font-bold transition-all cursor-pointer svc-focus whitespace-nowrap",
                  active
                    ? "border-[#0B1B5B] bg-[#0B1B5B] text-white shadow-xs"
                    : isWeekend
                    ? "border-[#FDE68A]/70 bg-[#FFFBEB] text-[#92400E] hover:border-[#F4B400]"
                    : "border-transparent bg-[#F8FAFC] text-[#475569] hover:border-[#0B1B5B]/25 hover:text-[#0B1B5B]"
                )}
              >
                {DAY_LABELS[locale][d].short}
              </button>
            );
          })}
        </div>

        {/* Table vs Cards Toggle */}
        <div className="inline-flex shrink-0 items-center rounded-xl border border-[#E2E8F0] bg-[#F8FAFC] p-1">
          <button
            type="button"
            onClick={() => setViewMode("table")}
            className={cn(
              "inline-flex min-h-[32px] items-center gap-1.5 rounded-lg px-3 text-xs font-bold transition-all cursor-pointer svc-focus",
              viewMode === "table"
                ? "bg-white text-[#0B1B5B] shadow-xs"
                : "text-[#64748B] hover:text-[#0B1B5B]"
            )}
          >
            <Table2 className="h-3.5 w-3.5" aria-hidden="true" />
            <span>{locale === "gu" ? "ટેબલ" : locale === "hi" ? "तालिका" : "Table"}</span>
          </button>
          <button
            type="button"
            onClick={() => setViewMode("cards")}
            className={cn(
              "inline-flex min-h-[32px] items-center gap-1.5 rounded-lg px-3 text-xs font-bold transition-all cursor-pointer svc-focus",
              viewMode === "cards"
                ? "bg-white text-[#0B1B5B] shadow-xs"
                : "text-[#64748B] hover:text-[#0B1B5B]"
            )}
          >
            <LayoutGrid className="h-3.5 w-3.5" aria-hidden="true" />
            <span>{locale === "gu" ? "કાર્ડ" : locale === "hi" ? "कार्ड" : "Cards"}</span>
          </button>
        </div>
      </div>

      {visibleEntries.length === 0 ? (
        <EmptyState
          icon={<CalendarDays className="h-6 w-6" />}
          title={emptyTitle}
          description={emptyBody}
        />
      ) : viewMode === "table" ? (
        <Card className="overflow-hidden p-0 border-[#CBD5E1]/80 shadow-[0_12px_30px_-16px_rgba(11,27,91,0.18)]">
          <table className="w-full table-fixed border-collapse text-left text-xs">
            <thead>
              <tr className="bg-svc-gradient text-white">
                <th className="w-[92px] sm:w-[148px] px-2.5 sm:px-4 py-3 text-center font-bold uppercase tracking-wider text-[10.5px] sm:text-[11px] border-r border-white/12">
                  {locale === "gu" ? "દિવસ" : locale === "hi" ? "दिन" : "Day"}
                </th>
                <th className="px-3 sm:px-5 py-3 text-center sm:text-left font-bold uppercase tracking-wider text-[10.5px] sm:text-[11px]">
                  {locale === "gu" ? "વિષય અને સમય" : locale === "hi" ? "विषय और समय" : "Classes & Subjects"}
                </th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#E2E8F0]">
              {activeDays.map((dayNum) => {
                const dayEntries = byDay.get(dayNum) ?? [];
                const isToday = dayNum === today;
                const isWeekend = dayNum >= 6;
                return (
                  <tr
                    key={dayNum}
                    className={cn(
                      "transition-colors",
                      isToday
                        ? "bg-[#EEF2FF]/65"
                        : isWeekend
                        ? "bg-[#FFFBEB]/45"
                        : "bg-white hover:bg-[#F8FAFC]/70"
                    )}
                  >
                    <td className="border-r border-[#E2E8F0] px-2 sm:px-4 py-3.5 align-middle text-center">
                      <div className="flex flex-col items-center gap-1">
                        <span className="hidden sm:inline text-sm font-extrabold text-[#0B1B5B]">
                          {DAY_LABELS[locale][dayNum].full}
                        </span>
                        <span className="sm:hidden text-[13px] font-extrabold text-[#0B1B5B]">
                          {DAY_LABELS[locale][dayNum].short}
                        </span>
                        {isToday && (
                          <Badge variant="gold" className="px-2 py-0.5 text-[10px]">
                            {locale === "gu" ? "આજે" : locale === "hi" ? "आज" : "Today"}
                          </Badge>
                        )}
                        {isWeekend && !isToday && (
                          <Badge variant="warning" className="px-1.5 sm:px-2 py-0.5 text-[9.5px] sm:text-[10px]">
                            {locale === "gu" ? "રવિ/શનિ" : locale === "hi" ? "सप्ताहांत" : "Wknd"}
                          </Badge>
                        )}
                      </div>
                    </td>
                    <td className="px-2.5 sm:px-4 py-2.5 sm:py-3 align-middle">
                      {dayEntries.length === 0 ? (
                        <div className="py-1 text-center text-xs font-medium text-[#94A3B8]">—</div>
                      ) : (
                        <div
                          className={cn(
                            "grid gap-2",
                            dayEntries.length > 1 ? "grid-cols-1 md:grid-cols-2" : "grid-cols-1"
                          )}
                        >
                          {dayEntries.map((entry) => {
                            const hasMeta =
                              showCourse ||
                              Boolean(entry.teacher_name) ||
                              Boolean(entry.room) ||
                              entry.needs_verification;
                            return (
                              <div
                                key={entry.id}
                                className="flex flex-col gap-1.5 rounded-xl border border-[#E2E8F0] bg-gradient-to-br from-white to-[#F8FAFC] p-2.5 sm:px-4 sm:py-3 shadow-xs transition-all hover:border-[#0B1B5B]/25"
                              >
                                <div className="flex flex-wrap items-center justify-between gap-1.5">
                                  <div className="flex min-w-0 items-center gap-2">
                                    <span
                                      className={cn(
                                        "h-2 w-2 shrink-0 rounded-full",
                                        isToday
                                          ? "bg-[#F4B400]"
                                          : isWeekend
                                          ? "bg-[#D97706]"
                                          : "bg-[#0B1B5B]"
                                      )}
                                      aria-hidden="true"
                                    />
                                    <Badge variant={getSessionBadgeVariant(entry.session_type)}>
                                      {SESSION_LABELS[locale][entry.session_type]}
                                    </Badge>
                                  </div>
                                  <span className="inline-flex max-w-full items-center gap-1 rounded-full border border-[#FDE68A] bg-[#FFFBEB] px-2 py-0.5 text-[10.5px] sm:text-[11px] font-bold text-[#92400E] tabular-nums">
                                    <Clock className="h-3 w-3 shrink-0" aria-hidden="true" />
                                    <span className="truncate">
                                      {formatTimeRange(
                                        entry.start_time,
                                        entry.end_time,
                                        entry.printed_time_note || timePendingLabel
                                      )}
                                    </span>
                                  </span>
                                </div>

                                <div className="flex flex-col sm:flex-row sm:items-baseline sm:justify-between gap-0.5 sm:gap-3 pl-4">
                                  <p className="text-[13.5px] sm:text-[15px] font-extrabold tracking-tight text-[#0B1B5B] leading-snug break-words">
                                    {getTimetableSubjectLabel(entry, locale)}
                                  </p>
                                  {entry.original_label_gu && locale === "en" && (
                                    <p className="shrink-0 text-[11px] font-medium text-[#64748B]">
                                      {entry.original_label_gu}
                                    </p>
                                  )}
                                </div>

                                {hasMeta && (
                                  <div className="flex flex-wrap items-center gap-x-3 gap-y-1 border-t border-[#E2E8F0]/75 pt-1.5 pl-4 text-[11px] text-[#64748B]">
                                    {showCourse && (
                                      <span className="inline-flex items-center gap-1 font-semibold text-[#0B1B5B]">
                                        <BookOpen className="h-3 w-3" aria-hidden="true" />
                                        {entry.course_en}
                                        {entry.batch_name ? ` • ${entry.batch_name}` : ""}
                                      </span>
                                    )}
                                    {entry.teacher_name && (
                                      <span className="inline-flex items-center gap-1">
                                        <User className="h-3 w-3" aria-hidden="true" />
                                        {entry.teacher_name}
                                      </span>
                                    )}
                                    {entry.room && (
                                      <span className="inline-flex items-center gap-1">
                                        <MapPin className="h-3 w-3 text-[#8B5CF6]" aria-hidden="true" />
                                        {entry.room}
                                      </span>
                                    )}
                                    {entry.needs_verification && (
                                      <Badge variant="warning">
                                        <AlertTriangle className="h-3 w-3" aria-hidden="true" />
                                        {locale === "gu" ? "ચકાસો" : locale === "hi" ? "पुष्टि करें" : "Verify"}
                                      </Badge>
                                    )}
                                  </div>
                                )}
                              </div>
                            );
                          })}
                        </div>
                      )}
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </Card>
      ) : (
        <div className="grid grid-cols-1 gap-3.5 sm:grid-cols-2 lg:grid-cols-3">
          {visibleEntries.map((entry) => (
            <Card key={entry.id} hoverable className="border-l-4 border-l-[#0B1B5B] space-y-3">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="flex items-center gap-1.5">
                  <Badge variant={entry.weekday >= 6 ? "warning" : "indigo"}>
                    {DAY_LABELS[locale][entry.weekday]?.full ?? entry.weekday}
                  </Badge>
                  <Badge variant={getSessionBadgeVariant(entry.session_type)}>
                    {SESSION_LABELS[locale][entry.session_type]}
                  </Badge>
                </div>
                <span className="inline-flex items-center gap-1 rounded-full border border-[#FDE68A] bg-[#FFFBEB] px-2.5 py-0.5 text-[11px] font-bold text-[#92400E] tabular-nums">
                  <Clock className="h-3 w-3" aria-hidden="true" />
                  {formatTimeRange(
                    entry.start_time,
                    entry.end_time,
                    timePendingLabel
                  )}
                </span>
              </div>

              <div>
                <h3 className="text-base font-extrabold text-[#0B1B5B]">
                  {getTimetableSubjectLabel(entry, locale)}
                </h3>
                {entry.original_label_gu && locale === "en" && (
                  <p className="mt-0.5 text-xs text-[#64748B]">{entry.original_label_gu}</p>
                )}
              </div>

              <div className="flex flex-wrap items-center gap-3 border-t border-[#E2E8F0] pt-2.5 text-xs text-[#64748B]">
                {showCourse && (
                  <span className="inline-flex items-center gap-1 font-semibold text-[#0B1B5B]">
                    <BookOpen className="h-3.5 w-3.5" aria-hidden="true" />
                    {entry.course_en}
                    {entry.batch_name ? ` • ${entry.batch_name}` : ""}
                  </span>
                )}
                {entry.teacher_name && (
                  <span className="inline-flex items-center gap-1">
                    <User className="h-3.5 w-3.5 text-[#0B1B5B]" aria-hidden="true" />
                    {entry.teacher_name}
                  </span>
                )}
                {entry.room && (
                  <span className="inline-flex items-center gap-1">
                    <MapPin className="h-3.5 w-3.5 text-[#8B5CF6]" aria-hidden="true" />
                    {entry.room}
                  </span>
                )}
              </div>
            </Card>
          ))}
        </div>
      )}
    </div>
  );
}
