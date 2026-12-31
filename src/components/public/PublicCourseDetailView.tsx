"use client";

import React from "react";
import Link from "next/link";
import { ArrowRight, BookOpen, Wallet } from "lucide-react";
import { useI18n } from "@/components/providers/I18nProvider";
import { BackPill, Badge, Card, EmptyState } from "@/components/ui/primitives";

export function PublicCourseDetailView({
  course,
  subjects,
}: {
  course: {
    code: string;
    name_en: string;
    name_gu: string;
    name_hi: string;
    description_en: string;
    description_gu: string;
    description_hi: string;
    level_label: string;
    category_en: string;
    category_gu: string;
    category_hi: string;
  };
  subjects: { id: string; code: string; name_en: string; name_gu: string; name_hi: string }[];
}) {
  const { t, locale } = useI18n();

  const name = locale === "gu" ? course.name_gu || course.name_en : locale === "hi" ? course.name_hi || course.name_en : course.name_en;
  const desc = locale === "gu" ? course.description_gu || course.description_en : locale === "hi" ? course.description_hi || course.description_en : course.description_en;
  const cat = locale === "gu" ? course.category_gu || course.category_en : locale === "hi" ? course.category_hi || course.category_en : course.category_en;

  return (
    <div className="mx-auto max-w-5xl px-4 py-12 sm:px-6 lg:px-8 space-y-6">
      <BackPill href="/courses" label={t.pub.sections.backToCourses} />

      <div className="relative overflow-hidden rounded-3xl bg-svc-gradient-deep p-6 text-white sm:p-9 shadow-[0_18px_42px_-16px_rgba(11,27,91,0.45)] animate-svc-enter">
        <span
          className="pointer-events-none absolute inset-x-0 top-0 h-[2px] bg-gradient-to-r from-transparent via-[#F4B400]/80 to-transparent"
          aria-hidden="true"
        />
        <div
          className="svc-glow-gold pointer-events-none absolute -right-14 -top-14 h-56 w-56 rounded-full opacity-55"
          aria-hidden="true"
        />

        <div className="relative z-10 flex flex-col gap-6 lg:flex-row lg:items-end lg:justify-between">
          <div className="space-y-3 max-w-2xl">
            <div className="flex flex-wrap gap-2">
              <Badge variant="gold">{course.code}</Badge>
              <Badge variant="indigo">{cat}</Badge>
            </div>
            <h1 className="svc-h1 text-white">{name}</h1>
            <p className="text-sm text-[#E0E7FF]/90 leading-relaxed sm:text-base">{desc}</p>
            {course.level_label && (
              <p className="text-xs font-semibold text-[#FDE68A]">
                {t.pub.courses.levelLabel}: {course.level_label}
              </p>
            )}
          </div>

          <div className="flex flex-wrap gap-2.5 shrink-0">
            <Link
              href="/fees"
              className="inline-flex min-h-[44px] items-center justify-center gap-2 rounded-xl border border-white/25 bg-white/10 px-4 text-xs font-bold text-white transition-colors hover:bg-white/18 svc-focus"
            >
              <Wallet className="h-4 w-4 text-[#FDE68A]" aria-hidden="true" />
              <span>{t.phase5c.feesNav}</span>
            </Link>
            <Link
              href="/admission"
              className="inline-flex min-h-[44px] items-center justify-center gap-2 rounded-xl bg-gradient-to-b from-[#FDE047] via-[#F4B400] to-[#E5A400] px-5 text-xs font-bold text-[#0B1B5B] ring-1 ring-inset ring-white/40 transition-all hover:brightness-105 svc-focus"
            >
              <span>{t.admission.title}</span>
              <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
            </Link>
          </div>
        </div>
      </div>

      <Card accent="indigo" className="p-6 sm:p-7 space-y-5">
        <div className="flex items-center justify-between gap-3 border-b border-[#E2E8F0] pb-3.5">
          <div className="flex items-center gap-2.5">
            <span className="flex h-9 w-9 items-center justify-center rounded-xl bg-[#E0E7FF] text-[#0B1B5B]">
              <BookOpen className="h-4 w-4" aria-hidden="true" />
            </span>
            <h2 className="text-base font-extrabold text-[#0B1B5B]">{t.pub.courses.subjectsHeading}</h2>
          </div>
          {subjects.length > 0 && (
            <Badge variant="gold">{subjects.length}</Badge>
          )}
        </div>

        {subjects.length === 0 ? (
          <EmptyState
            icon={<BookOpen className="h-5 w-5" />}
            title={t.pub.courses.subjectsHeading}
            description={t.pub.courses.noSubjects}
          />
        ) : (
          <div className="grid grid-cols-1 gap-3.5 sm:grid-cols-2 lg:grid-cols-3">
            {subjects.map((s, idx) => (
              <div
                key={s.id}
                className="group relative overflow-hidden rounded-2xl border border-[#E2E8F0] bg-gradient-to-b from-white to-[#F8FAFC] p-4 transition-all hover:border-[#0B1B5B]/25 hover:shadow-sm"
              >
                <div className="flex items-center justify-between gap-2">
                  <Badge variant="indigo">{s.code}</Badge>
                  <span className="svc-num text-xs font-black text-[#CBD5E1] transition-colors group-hover:text-[#F4B400]">
                    {String(idx + 1).padStart(2, "0")}
                  </span>
                </div>
                <p className="mt-2.5 text-sm font-bold text-[#0F172A] group-hover:text-[#0B1B5B]">
                  {locale === "gu" ? s.name_gu || s.name_en : locale === "hi" ? s.name_hi || s.name_en : s.name_en}
                </p>
              </div>
            ))}
          </div>
        )}
      </Card>
    </div>
  );
}
