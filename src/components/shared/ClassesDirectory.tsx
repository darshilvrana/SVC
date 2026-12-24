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
      {/* Category filter tabs */}
      <div className="flex flex-wrap items-center gap-2">
        <button
          type="button"
          onClick={() => setSelectedSlug("all")}
          className={cn(
            "min-h-[40px] rounded-full border px-4 text-xs font-semibold transition-all svc-focus cursor-pointer",
            selectedSlug === "all"
              ? "border-[#0B1B5B] bg-[#0B1B5B] text-white"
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
              "min-h-[40px] rounded-full border px-4 text-xs font-semibold transition-all svc-focus cursor-pointer",
              selectedSlug === cat.slug
                ? "border-[#0B1B5B] bg-[#0B1B5B] text-white"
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
          <section key={cat.id} className="space-y-3 animate-svc-fade">
            <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2">
              <div className="flex items-center gap-3">
                <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-[#0B1B5B] text-[#F4B400]">
                  <Icon className="h-5 w-5" aria-hidden="true" />
                </div>
                <div>
                  <h2 className="text-base font-bold text-[#0B1B5B] sm:text-lg">
                    {pickLocalized(cat.name, locale)}
                  </h2>
                  <p className="text-xs text-[#64748B]">
                    {pickLocalized(cat.description, locale)}
                  </p>
                </div>
              </div>
              <Badge variant="gold">
                {cat.courses.length} {t.student.coursesCount}
              </Badge>
            </div>

            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4">
              {cat.courses.map((course) => (
                <Card key={course.id} hoverable className="flex flex-col gap-2.5 p-4">
                  <div className="flex items-center justify-between gap-2">
                    <Badge variant="indigo">{course.code}</Badge>
                    <span className="text-[11px] font-medium text-[#64748B]">
                      {course.levelLabel}
                    </span>
                  </div>
                  <h3 className="text-sm font-bold text-[#0F172A]">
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
