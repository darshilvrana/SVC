"use client";

import React, { useState } from "react";
import { GraduationCap, BookOpen, Briefcase, Cpu, Layers } from "lucide-react";
import type { EducationCategoryItem } from "@/lib/types";
import { useI18n } from "@/components/providers/I18nProvider";
import { pickLocalized } from "@/lib/i18n";
import { Badge, Card } from "@/components/ui/primitives";
import { cn } from "@/lib/utils";

const ICON_MAP = {
  school: BookOpen,
  commerce: Briefcase,
  diploma: Cpu,
  layers: Layers,
};

export function ClassesDirectory({
  categories,
}: {
  categories: EducationCategoryItem[];
}) {
  const { locale, t } = useI18n();
  const [selectedSlug, setSelectedSlug] = useState<string>("all");

  const visibleCategories =
    selectedSlug === "all"
      ? categories
      : categories.filter((c) => c.slug === selectedSlug);

  return (
    <div className="space-y-6">
      {/* Category filter tabs — centered on mobile */}
      <div className="flex flex-wrap items-center justify-center gap-2 sm:justify-start">
        <button
          type="button"
          onClick={() => setSelectedSlug("all")}
          className={cn(
            "min-h-[38px] shrink-0 whitespace-nowrap rounded-full border px-4 text-xs font-bold transition-all svc-focus cursor-pointer",
            selectedSlug === "all"
              ? "border-[#0B1B5B] bg-[#0B1B5B] text-white shadow-xs"
              : "border-[#E2E8F0] bg-white text-[#334155] hover:border-[#0B1B5B]/40"
          )}
        >
          {t.common.all}
        </button>
        {categories.map((cat) => (
          <button
            key={cat.id}
            type="button"
            onClick={() => setSelectedSlug(cat.slug)}
            className={cn(
              "min-h-[38px] shrink-0 whitespace-nowrap rounded-full border px-4 text-xs font-bold transition-all svc-focus cursor-pointer",
              selectedSlug === cat.slug
                ? "border-[#0B1B5B] bg-[#0B1B5B] text-white shadow-xs"
                : "border-[#E2E8F0] bg-white text-[#334155] hover:border-[#0B1B5B]/40"
            )}
          >
            {pickLocalized(cat.name, locale)}
          </button>
        ))}
      </div>

      {/* Category sections */}
      {visibleCategories.map((cat) => {
        const Icon = ICON_MAP[cat.icon] ?? GraduationCap;
        return (
          <section key={cat.id} className="space-y-4 animate-svc-fade">
            <div className="flex flex-col items-center gap-2.5 text-center sm:flex-row sm:items-center sm:justify-between sm:text-left">
              <div className="flex flex-col items-center gap-2.5 sm:flex-row sm:items-center sm:gap-3.5">
                <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-2xl bg-gradient-to-br from-[#0B1B5B] to-[#1E3A8A] text-[#F4B400] shadow-[0_6px_16px_-6px_rgba(11,27,91,0.45)]">
                  <Icon className="h-5 w-5" aria-hidden="true" />
                </div>
                <div className="min-w-0">
                  <h2 className="text-base font-extrabold text-[#0B1B5B] sm:text-lg">
                    {pickLocalized(cat.name, locale)}
                  </h2>
                  <p className="mt-0.5 max-w-md text-xs text-[#64748B]">
                    {pickLocalized(cat.description, locale)}
                  </p>
                </div>
              </div>
              <Badge variant="gold" className="w-fit shrink-0 self-center sm:self-auto">
                {cat.courses.length} {t.student.coursesCount}
              </Badge>
            </div>

            <div className="grid grid-cols-1 gap-3.5 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4">
              {cat.courses.map((course) => (
                <Card
                  key={course.id}
                  hoverable
                  className="flex flex-col items-center gap-2.5 border-t-2 border-t-[#0B1B5B]/20 p-5 text-center sm:items-start sm:text-left"
                >
                  <div className="flex w-full items-center justify-between gap-2">
                    <Badge variant="indigo">{course.code}</Badge>
                    <span className="text-[11px] font-semibold text-[#64748B]">
                      {course.levelLabel}
                    </span>
                  </div>
                  <h3 className="text-sm font-extrabold text-[#0F172A]">
                    {pickLocalized(course.name, locale)}
                  </h3>
                  <p className="text-xs leading-relaxed text-[#64748B] line-clamp-3">
                    {pickLocalized(course.description, locale)}
                  </p>
                </Card>
              ))}
            </div>
          </section>
        );
      })}
    </div>
  );
}
