"use client";

import React, { useState } from "react";
import Link from "next/link";
import { ArrowRight, GraduationCap } from "lucide-react";
import type { EducationCategoryItem } from "@/lib/types";
import { useI18n } from "@/components/providers/I18nProvider";
import { cn } from "@/lib/utils";
import { Badge, Card, EmptyState, PageHeader } from "@/components/ui/primitives";

export function PublicCoursesView({ categories }: { categories: EducationCategoryItem[] }) {
  const { t, locale } = useI18n();
  const [selected, setSelected] = useState("all");

  const visible = selected === "all" ? categories : categories.filter((c) => c.slug === selected);

  return (
    <div className="mx-auto max-w-7xl px-4 py-12 sm:px-6 lg:px-8 space-y-8">
      <PageHeader title={t.pub.courses.title} subtitle={t.pub.courses.subtitle} />

      <div className="flex flex-wrap gap-2">
        <button
          type="button"
          onClick={() => setSelected("all")}
          className={cn(
            "min-h-[40px] rounded-full border px-4 text-xs font-semibold cursor-pointer svc-focus",
            selected === "all" ? "border-[#0B1B5B] bg-[#0B1B5B] text-white" : "border-[#E2E8F0] bg-white text-[#334155]"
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
              "min-h-[40px] rounded-full border px-4 text-xs font-semibold cursor-pointer svc-focus",
              selected === cat.slug ? "border-[#0B1B5B] bg-[#0B1B5B] text-white" : "border-[#E2E8F0] bg-white text-[#334155]"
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
        visible.map((cat) => (
          <section key={cat.id} className="space-y-4">
            <div className="flex items-center justify-between gap-2">
              <div>
                <h2 className="text-xl font-bold text-[#0B1B5B]">{cat.name[locale] || cat.name.en}</h2>
                <p className="text-xs text-[#64748B]">{cat.description[locale] || cat.description.en}</p>
              </div>
              <Badge variant="gold">{cat.courses.length} {t.student.coursesCount}</Badge>
            </div>

            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4">
              {cat.courses.map((co) => (
                <Link
                  key={co.id}
                  href={`/courses/${encodeURIComponent(co.code.toLowerCase())}`}
                  className="block rounded-2xl svc-focus"
                >
                  <Card hoverable className="flex h-full flex-col justify-between gap-3 p-5">
                    <div className="space-y-2">
                      <div className="flex items-center justify-between gap-2">
                        <Badge variant="indigo">{co.code}</Badge>
                        <span className="text-[11px] font-medium text-[#64748B]">{co.levelLabel}</span>
                      </div>
                      <h3 className="text-sm font-bold text-[#0F172A]">{co.name[locale] || co.name.en}</h3>
                      <p className="text-xs leading-relaxed text-[#64748B] line-clamp-3">
                        {co.description[locale] || co.description.en}
                      </p>
                    </div>
                    <span className="inline-flex items-center gap-1 text-xs font-bold text-[#0B1B5B]">
                      <span>{t.pub.courses.viewDetails}</span>
                      <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
                    </span>
                  </Card>
                </Link>
              ))}
            </div>
          </section>
        ))
      )}
    </div>
  );
}
