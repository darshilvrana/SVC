"use client";

import React from "react";
import Link from "next/link";
import { ArrowLeft, BookOpen } from "lucide-react";
import { useI18n } from "@/components/providers/I18nProvider";
import { Badge, Card, EmptyState } from "@/components/ui/primitives";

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
      <Link
        href="/courses"
        className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#0B1B5B] hover:underline"
      >
        <ArrowLeft className="h-4 w-4" />
        <span>{t.pub.sections.backToCourses}</span>
      </Link>

      <Card className="p-6 sm:p-8 bg-svc-gradient text-white border-none space-y-3">
        <div className="flex flex-wrap gap-2">
          <Badge variant="gold">{course.code}</Badge>
          <Badge variant="indigo">{cat}</Badge>
        </div>
        <h1 className="text-2xl font-extrabold sm:text-3xl">{name}</h1>
        <p className="text-sm text-[#E0E7FF] max-w-2xl leading-relaxed">{desc}</p>
        {course.level_label && (
          <p className="text-xs font-semibold text-[#FDE68A]">
            {t.pub.courses.levelLabel}: {course.level_label}
          </p>
        )}
      </Card>

      <Card className="p-6">
        <h2 className="mb-4 text-base font-bold text-[#0B1B5B]">{t.pub.courses.subjectsHeading}</h2>
        {subjects.length === 0 ? (
          <EmptyState
            icon={<BookOpen className="h-5 w-5" />}
            title={t.pub.courses.subjectsHeading}
            description={t.pub.courses.noSubjects}
          />
        ) : (
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-3">
            {subjects.map((s) => (
              <div key={s.id} className="rounded-xl border border-[#E2E8F0] bg-[#F8FAFC] p-4">
                <Badge variant="indigo">{s.code}</Badge>
                <p className="mt-2 text-sm font-bold text-[#0F172A]">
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
