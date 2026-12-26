"use client";

import React, { useState } from "react";
import { Clock, MapPin, User } from "lucide-react";
import { useI18n } from "@/components/providers/I18nProvider";
import { cn } from "@/lib/utils";
import { Badge, Card, EmptyState, PageHeader } from "@/components/ui/primitives";

interface Entry {
  id: string;
  weekday: number;
  start_time: string;
  end_time: string;
  teacher_name: string | null;
  room: string | null;
  subject_en: string;
  subject_gu: string;
  subject_hi: string;
  course_en: string;
  batch_name: string | null;
}

export function StudentTimetableView({ entries }: { entries: Entry[] }) {
  const { t, locale } = useI18n();
  const [selectedDay, setSelectedDay] = useState<number>(0);

  const days = [
    t.student.days.mon,
    t.student.days.tue,
    t.student.days.wed,
    t.student.days.thu,
    t.student.days.fri,
    t.student.days.sat,
  ];

  const visible = selectedDay === 0 ? entries : entries.filter((e) => e.weekday === selectedDay);

  return (
    <div className="space-y-5">
      <PageHeader title={t.student.timetableTitle} subtitle={t.student.timetableSubtitle} />

      {/* Centered day filter pills — all days visible without clipping */}
      <div className="flex flex-wrap items-center justify-center gap-2 rounded-2xl border border-[#E2E8F0] bg-white p-2 shadow-xs sm:inline-flex sm:justify-start">
        <button
          type="button"
          onClick={() => setSelectedDay(0)}
          className={cn(
            "min-h-[38px] shrink-0 whitespace-nowrap rounded-full border px-4 text-xs font-bold transition-all cursor-pointer svc-focus",
            selectedDay === 0
              ? "border-[#0B1B5B] bg-[#0B1B5B] text-white shadow-xs"
              : "border-transparent bg-[#F8FAFC] text-[#475569] hover:border-[#0B1B5B]/25 hover:text-[#0B1B5B]"
          )}
        >
          {t.student.weeklyView}
        </button>
        {days.map((day, idx) => (
          <button
            key={day}
            type="button"
            onClick={() => setSelectedDay(idx + 1)}
            className={cn(
              "min-h-[38px] min-w-[54px] shrink-0 whitespace-nowrap rounded-full border px-3.5 text-xs font-bold transition-all cursor-pointer svc-focus",
              selectedDay === idx + 1
                ? "border-[#0B1B5B] bg-[#0B1B5B] text-white shadow-xs"
                : "border-transparent bg-[#F8FAFC] text-[#475569] hover:border-[#0B1B5B]/25 hover:text-[#0B1B5B]"
            )}
          >
            {day}
          </button>
        ))}
      </div>

      {visible.length === 0 ? (
        <EmptyState
          icon={<Clock className="h-6 w-6" />}
          title={t.student.noTimetableTitle}
          description={t.student.noTimetableBody}
        />
      ) : (
        <div className="grid grid-cols-1 gap-3.5 sm:grid-cols-2 lg:grid-cols-3">
          {visible.map((e) => (
            <Card key={e.id} hoverable className="border-l-4 border-l-[#0B1B5B] space-y-3">
              <div className="flex items-center justify-between gap-2">
                <Badge variant="indigo">{days[(e.weekday - 1) % 6]}</Badge>
                <span className="inline-flex items-center gap-1 rounded-full bg-[#FFFBEB] border border-[#FDE68A] px-2.5 py-0.5 text-[11px] font-bold text-[#92400E] tabular-nums">
                  <Clock className="h-3 w-3" aria-hidden="true" />
                  {e.start_time} – {e.end_time}
                </span>
              </div>
              <h3 className="text-base font-extrabold text-[#0B1B5B]">
                {locale === "gu"
                  ? e.subject_gu || e.subject_en
                  : locale === "hi"
                  ? e.subject_hi || e.subject_en
                  : e.subject_en}
              </h3>
              <div className="flex flex-wrap items-center gap-3 text-xs text-[#64748B] border-t border-[#E2E8F0] pt-2.5">
                <span className="inline-flex items-center gap-1">
                  <User className="h-3.5 w-3.5 text-[#0B1B5B]" aria-hidden="true" />
                  {e.teacher_name || t.common.notSet}
                </span>
                {e.room && (
                  <span className="inline-flex items-center gap-1">
                    <MapPin className="h-3.5 w-3.5 text-[#8B5CF6]" aria-hidden="true" />
                    {e.room}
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
