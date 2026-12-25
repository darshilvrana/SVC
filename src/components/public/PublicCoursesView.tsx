"use client";

import React, { useState } from "react";
import Link from "next/link";
import { ArrowRight, GraduationCap } from "lucide-react";
import type { EducationCategoryItem } from "@/lib/types";
import { useI18n } from "@/components/providers/I18nProvider";
import { cn } from "@/lib/utils";
import { Badge, Card, EmptyState, PageHeader } from "@/components/ui/primitives";

const CAT_ACCENT: Record<string, string> = {
  "school-education": "from-[#0B1B5B] via-[#2563EB] to-[#8B5CF6]",
  "college-commerce": "from-[#0B1B5B] via-[#F4B400] to-[#D97706]",
  diploma: "from-[#4C1D95] via-[#8B5CF6] to-[#0B1B5B]",
};

export function PublicCoursesView({
  categories,
  initialCategory = "all",
}: {
  categories: EducationCategoryItem[];
  initialCategory?: string;
}) {
  const { t, locale } = useI18n();
  const validInitial =
    initialCategory !== "all" && categories.some((c) => c.slug === initialCategory)
      ? initialCategory
      : "all";
  const [selected, setSelected] = useState(validInitial);

  const visible = selected === "all" ? categories : categories.filter((c) => c.slug === selected);

  return (
    <div className="mx-auto max-w-7xl px-4 py-12 sm:px-6 lg:px-8 space-y-9">
      <PageHeader title={t.pub.courses.title} subtitle={t.pub.courses.subtitle} />

      <div className="flex flex-wrap gap-2">
        <button
          type="button"
          onClick={() => setSelected("all")}
          className={cn(
            "min-h-[40px] rounded-full border px-4 text-xs font-semibold transition-all duration-200 cursor-pointer svc-focus",
            selected === "all"
              ? "border-[#0B1B5B] bg-svc-gradient text-white shadow-[0_4px_12px_-2px_rgba(11,27,91,0.3)]"
              : "border-[#E2E8F0] bg-white text-[#334155] hover:border-[#0B1B5B]/35 hover:text-[#0B1B5B]"
          )}
        >
          {t.common.all}
        </button>
        {categories.map((cat) => (
          <button
            key={cat.id}
            type="button"
            onClick={() => setSelected(cat.slug)}
            className={cn(
              "min-h-[40px] rounded-full border px-4 text-xs font-semibold transition-all duration-200 cursor-pointer svc-focus",
              selected === cat.slug
                ? "border-[#0B1B5B] bg-svc-gradient text-white shadow-[0_4px_12px_-2px_rgba(11,27,91,0.3)]"
                : "border-[#E2E8F0] bg-white text-[#334155] hover:border-[#0B1B5B]/35 hover:text-[#0B1B5B]"
            )}
          >
            {cat.name[locale] || cat.name.en}
          </button>
        ))}
      </div>

      {visible.length === 0 ? (
        <Card>
          <EmptyState
            icon={<GraduationCap className="h-5 w-5" />}
            title={t.pub.courses.title}
            description={t.pub.empty.courses}
          />
        </Card>
      ) : (
        visible.map((cat) => {
          const bar = CAT_ACCENT[cat.slug] ?? "from-[#0B1B5B] via-[#F4B400] to-[#8B5CF6]";
          return (
            <section key={cat.id} className="space-y-4 animate-svc-fade">
              <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[#E2E8F0] pb-3">
                <div>
                  <h2 className="text-xl font-bold text-[#0B1B5B]">
                    {cat.name[locale] || cat.name.en}
                  </h2>
                  <p className="text-xs text-[#64748B]">
                    {cat.description[locale] || cat.description.en}
                  </p>
                </div>
                <Badge variant="gold">
                  {cat.courses.length} {t.student.coursesCount}
                </Badge>
              </div>

              <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4">
                {cat.courses.map((co) => (
                  <Link
                    key={co.id}
                    href={`/courses/${encodeURIComponent(co.code.toLowerCase())}`}
                    className="group svc-card-artistic flex h-full flex-col justify-between p-5 svc-focus"
                  >
                    {/* Top Artistic Gradient Hairline */}
                    <span
                      className={`absolute inset-x-0 top-0 h-[3px] bg-gradient-to-r ${bar} opacity-75 transition-opacity duration-300 group-hover:opacity-100`}
                      aria-hidden="true"
                    />
                    {/* Soft Corner Glow */}
                    <span
                      className="pointer-events-none absolute -right-8 -top-8 h-24 w-24 rounded-full bg-[#E0E7FF]/55 blur-2xl transition-opacity duration-300 group-hover:bg-[#FDE68A]/55"
                      aria-hidden="true"
                    />

                    <div className="relative z-10 space-y-2.5">
                      <div className="flex items-center justify-between gap-2">
                        <Badge variant="indigo">{co.code}</Badge>
                        <span className="text-[11px] font-medium text-[#64748B]">
                          {co.levelLabel}
                        </span>
                      </div>
                      <h3 className="text-sm font-bold text-[#0F172A] transition-colors group-hover:text-[#0B1B5B]">
                        {co.name[locale] || co.name.en}
                      </h3>
                      <p className="text-xs leading-relaxed text-[#64748B] line-clamp-3">
                        {co.description[locale] || co.description.en}
                      </p>
                    </div>

                    <div className="relative z-10 mt-4 flex items-center justify-between border-t border-[#E2E8F0]/80 pt-3 text-xs font-bold text-[#0B1B5B]">
                      <span className="transition-colors group-hover:text-[#8B5CF6]">
                        {t.pub.courses.viewDetails}
                      </span>
                      <span className="flex h-7 w-7 items-center justify-center rounded-full bg-[#E0E7FF]/70 text-[#0B1B5B] transition-all duration-200 group-hover:bg-[#0B1B5B] group-hover:text-[#F4B400]">
                        <ArrowRight
                          className="h-3.5 w-3.5 transition-transform duration-200 group-hover:translate-x-0.5"
                          aria-hidden="true"
                        />
                      </span>
                    </div>
                  </Link>
                ))}
              </div>
            </section>
          );
        })
      )}
    </div>
  );
}
