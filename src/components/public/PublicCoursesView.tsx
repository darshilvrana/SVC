"use client";

import React, { useState } from "react";
import Link from "next/link";
import { ArrowRight, BookOpen, GraduationCap } from "lucide-react";
import type { EducationCategoryItem } from "@/lib/types";
import { useI18n } from "@/components/providers/I18nProvider";
import { cn } from "@/lib/utils";
import { Badge, Card, EmptyState, PageHeader } from "@/components/ui/primitives";
import { RevealOnScroll } from "@/components/animation/MotionPrimitives";

const CAT_ACCENT: Record<string, { bar: string; radial: string }> = {
  "school-education": {
    bar: "from-[#0B1B5B] via-[#2563EB] to-[#8B5CF6]",
    radial: "radial-gradient(circle, rgba(96,165,250,0.18) 0%, transparent 72%)",
  },
  "college-commerce": {
    bar: "from-[#0B1B5B] via-[#F4B400] to-[#D97706]",
    radial: "radial-gradient(circle, rgba(244,180,0,0.18) 0%, transparent 72%)",
  },
  diploma: {
    bar: "from-[#4C1D95] via-[#8B5CF6] to-[#0B1B5B]",
    radial: "radial-gradient(circle, rgba(139,92,246,0.18) 0%, transparent 72%)",
  },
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
  const totalCount = categories.reduce((sum, c) => sum + c.courses.length, 0);

  return (
    <div className="mx-auto max-w-7xl px-4 py-12 sm:px-6 lg:px-8 space-y-9">
      <PageHeader
        title={t.pub.courses.title}
        subtitle={t.pub.courses.subtitle}
        badge={
          <Badge variant="gold">
            <BookOpen className="h-3 w-3" aria-hidden="true" />
            <span className="svc-num">
              {totalCount} {t.student.coursesCount}
            </span>
          </Badge>
        }
      />

      {/* Refined Category Filter Pills */}
      <div
        className="flex flex-wrap items-center justify-center gap-2 rounded-2xl border border-[#E2E8F0] bg-white p-2 shadow-xs sm:inline-flex"
        role="group"
        aria-label={t.pub.courses.title}
      >
        <button
          type="button"
          onClick={() => setSelected("all")}
          aria-pressed={selected === "all"}
          className={cn(
            "inline-flex min-h-[42px] items-center gap-2 rounded-xl px-4 text-xs font-semibold transition-all duration-150 cursor-pointer svc-focus",
            selected === "all"
              ? "bg-svc-gradient text-white shadow-[0_6px_14px_-4px_rgba(11,27,91,0.38)]"
              : "text-[#334155] hover:bg-[#F1F5F9] hover:text-[#0B1B5B]"
          )}
        >
          <span>{t.common.all}</span>
          <span
            className={cn(
              "svc-num rounded-full px-1.5 py-0.5 text-[10px] font-bold",
              selected === "all" ? "bg-[#F4B400]/25 text-[#FDE68A]" : "bg-[#E2E8F0] text-[#475569]"
            )}
          >
            {totalCount}
          </span>
        </button>
        {categories.map((cat) => {
          const active = selected === cat.slug;
          return (
            <button
              key={cat.id}
              type="button"
              onClick={() => setSelected(cat.slug)}
              aria-pressed={active}
              className={cn(
                "inline-flex min-h-[42px] items-center gap-2 rounded-xl px-4 text-xs font-semibold transition-all duration-150 cursor-pointer svc-focus",
                active
                  ? "bg-svc-gradient text-white shadow-[0_6px_14px_-4px_rgba(11,27,91,0.38)]"
                  : "text-[#334155] hover:bg-[#F1F5F9] hover:text-[#0B1B5B]"
              )}
            >
              <span>{cat.name[locale] || cat.name.en}</span>
              <span
                className={cn(
                  "svc-num rounded-full px-1.5 py-0.5 text-[10px] font-bold",
                  active ? "bg-[#F4B400]/25 text-[#FDE68A]" : "bg-[#E2E8F0] text-[#475569]"
                )}
              >
                {cat.courses.length}
              </span>
            </button>
          );
        })}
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
          const accent = CAT_ACCENT[cat.slug] ?? {
            bar: "from-[#0B1B5B] via-[#F4B400] to-[#8B5CF6]",
            radial: "radial-gradient(circle, rgba(224,231,255,0.45) 0%, transparent 72%)",
          };
          return (
            <section key={cat.id} className="space-y-5 animate-svc-fade">
              <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[#E2E8F0] pb-3.5">
                <div className="space-y-1">
                  <div className="flex items-center gap-2">
                    <span
                      className={`h-5 w-1.5 rounded-full bg-gradient-to-b ${accent.bar}`}
                      aria-hidden="true"
                    />
                    <h2 className="text-xl font-extrabold tracking-tight text-[#0B1B5B]">
                      {cat.name[locale] || cat.name.en}
                    </h2>
                  </div>
                  <p className="text-xs text-[#64748B] pl-3.5">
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
                      className={`absolute inset-x-0 top-0 h-[3px] bg-gradient-to-r ${accent.bar} opacity-80 transition-opacity duration-300 group-hover:opacity-100`}
                      aria-hidden="true"
                    />
                    {/* GPU-free Soft Corner Glow */}
                    <span
                      className="pointer-events-none absolute -right-10 -top-10 h-32 w-32 rounded-full opacity-90 transition-opacity duration-300 group-hover:opacity-100"
                      style={{ background: accent.radial }}
                      aria-hidden="true"
                    />

                    <div className="relative z-10 space-y-2.5">
                      <div className="flex items-center justify-between gap-2">
                        <Badge variant="indigo">{co.code}</Badge>
                        <span className="text-[11px] font-semibold text-[#64748B]">
                          {co.levelLabel}
                        </span>
                      </div>
                      <h3 className="text-sm font-extrabold text-[#0F172A] transition-colors group-hover:text-[#0B1B5B]">
                        {co.name[locale] || co.name.en}
                      </h3>
                      <p className="text-xs leading-relaxed text-[#64748B] line-clamp-3">
                        {co.description[locale] || co.description.en}
                      </p>
                    </div>

                    <div className="relative z-10 mt-4 flex items-center justify-between border-t border-[#E2E8F0]/80 pt-3 text-xs font-bold text-[#0B1B5B]">
                      <span className="transition-colors group-hover:text-[#7C3AED]">
                        {t.pub.courses.viewDetails}
                      </span>
                      <span className="flex h-7 w-7 items-center justify-center rounded-full bg-[#E0E7FF]/75 text-[#0B1B5B] transition-all duration-200 group-hover:bg-[#0B1B5B] group-hover:text-[#F4B400]">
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

      {/* Admission CTA Strip */}
      <RevealOnScroll>
        <div className="flex flex-col items-center justify-between gap-4 rounded-2xl border border-[#E2E8F0] bg-svc-gradient-deep px-6 py-7 text-center text-white sm:flex-row sm:text-left shadow-[0_14px_34px_-16px_rgba(11,27,91,0.45)]">
          <div className="space-y-1">
            <p className="text-base font-extrabold">{t.admission.title}</p>
            <p className="text-xs text-[#E0E7FF]/90">{t.admission.subtitle}</p>
          </div>
          <Link
            href="/admission"
            className="inline-flex min-h-[44px] shrink-0 items-center gap-2 rounded-xl bg-gradient-to-b from-[#FDE047] via-[#F4B400] to-[#E5A400] px-6 text-xs font-bold text-[#0B1B5B] ring-1 ring-inset ring-white/40 transition-all hover:brightness-105 svc-focus"
          >
            <span>{t.admission.title}</span>
            <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
          </Link>
        </div>
      </RevealOnScroll>
    </div>
  );
}
