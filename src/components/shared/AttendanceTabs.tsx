"use client";

import React from "react";
import Link from "next/link";
import { CalendarDays, ClipboardCheck } from "lucide-react";
import { useI18n } from "@/components/providers/I18nProvider";
import { cn } from "@/lib/utils";

export function AttendanceTabs({
  baseHref,
  calendarHref,
  active,
}: {
  baseHref: string;
  calendarHref: string;
  active: "list" | "calendar";
}) {
  const { t } = useI18n();

  return (
    <div className="mb-5 inline-flex items-center gap-1 rounded-xl border border-[#E2E8F0] bg-white p-1 shadow-xs">
      <Link
        href={baseHref}
        className={cn(
          "inline-flex min-h-[38px] items-center gap-2 rounded-lg px-4 text-xs font-bold transition-colors",
          active === "list"
            ? "bg-[#0B1B5B] text-white shadow-xs"
            : "text-[#475569] hover:bg-[#F8FAFC] hover:text-[#0B1B5B]"
        )}
      >
        <ClipboardCheck className={cn("h-4 w-4", active === "list" && "text-[#F4B400]")} aria-hidden="true" />
        <span>{t.nav.admin.attendance}</span>
      </Link>
      <Link
        href={calendarHref}
        className={cn(
          "inline-flex min-h-[38px] items-center gap-2 rounded-lg px-4 text-xs font-bold transition-colors",
          active === "calendar"
            ? "bg-[#0B1B5B] text-white shadow-xs"
            : "text-[#475569] hover:bg-[#F8FAFC] hover:text-[#0B1B5B]"
        )}
      >
        <CalendarDays className={cn("h-4 w-4", active === "calendar" && "text-[#F4B400]")} aria-hidden="true" />
        <span>{t.phase5c.calendarNav}</span>
      </Link>
    </div>
  );
}
