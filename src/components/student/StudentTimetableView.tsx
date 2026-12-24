"use client";

import React, { useState } from "react";
import { Clock } from "lucide-react";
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
  const [selectedDay, setSelectedDay] = useState<number>(0); // 0 = all (weekly)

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
    <div>
      <PageHeader title={t.student.timetableTitle} subtitle={t.student.timetableSubtitle} />

      <div className="mb-5 flex flex-wrap gap-2">
        <button
          type="button"
          onClick={() => setSelectedDay(0)}
          className={cn(
            "min-h-[38px] rounded-full border px-4 text-xs font-semibold cursor-pointer",
            selectedDay === 0 ? "border-[#0B1B5B] bg-[#0B1B5B] text-white" : "border-[#E2E8F0] bg-white text-[#475569]"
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
              "min-h-[38px] rounded-full border px-3.5 text-xs font-semibold cursor-pointer",
              selectedDay === idx + 1 ? "border-[#0B1B5B] bg-[#0B1B5B] text-white" : "border-[#E2E8F0] bg-white text-[#475569]"
            )}
          >
            {day}
          </button>
        ))}
      </div>

      {visible.length === 0 ? (
        <Card>
          <EmptyState
            icon={<Clock className="h-5 w-5" />}
            title={t.student.noTimetableTitle}
            description={t.student.noTimetableBody}
          />
        </Card>
      ) : (
        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-3">
          {visible.map((e) => (
            <Card key={e.id} hoverable className="space-y-2">
              <div className="flex items-center justify-between gap-2">
                <Badge variant="indigo">{days[(e.weekday - 1) % 6]}</Badge>
                <span className="text-xs font-bold text-[#B45309]">
                  {e.start_time} – {e.end_time}
                </span>
              </div>
              <h3 className="text-sm font-bold text-[#0B1B5B]">
                {locale === "gu" ? e.subject_gu || e.subject_en : locale === "hi" ? e.subject_hi || e.subject_en : e.subject_en}
              </h3>
              <p className="text-xs text-[#64748B]">
                {e.teacher_name || t.common.notSet}{e.room ? ` • ${e.room}` : ""}
              </p>
            </Card>
          ))}
        </div>
      )}
    </div>
  );
}
