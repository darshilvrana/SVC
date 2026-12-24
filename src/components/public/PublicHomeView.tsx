"use client";

import React from "react";
import Link from "next/link";
import {
  ArrowRight,
  BookOpen,
  Briefcase,
  Cpu,
  GraduationCap,
  Layers,
  ShieldCheck,
  Globe,
  CheckCircle2,
  Megaphone,
  CalendarDays,
  LogIn,
} from "lucide-react";
import type { EducationCategoryItem, UserRole } from "@/lib/types";
import type { PublicSiteContentMap } from "@/lib/db/public";
import { useI18n } from "@/components/providers/I18nProvider";
import { formatDate } from "@/lib/utils";
import { Badge, Card, EmptyState } from "@/components/ui/primitives";
import { SvcMark } from "@/components/brand/SvcLogo";

const CAT_ICON = {
  school: BookOpen,
  commerce: Briefcase,
  diploma: Cpu,
  layers: Layers,
};

export function PublicHomeView({
  categories,
  announcements,
  events,
  siteContent,
  sessionRole,
}: {
  categories: EducationCategoryItem[];
  announcements: {
    id: string;
    title_en: string;
    title_gu: string;
    title_hi: string;
    body_en: string;
    body_gu: string;
    body_hi: string;
    is_important: number;
    published_at: string;
  }[];
  events: {
    id: string;
    title_en: string;
    title_gu: string;
    title_hi: string;
    event_type: string;
    event_date: string;
    start_time: string | null;
  }[];
  siteContent: PublicSiteContentMap;
  sessionRole: UserRole | null;
}) {
  const { t, locale } = useI18n();

  const heroTitle =
    siteContent.heroTitle?.[locale] || siteContent.heroTitle?.en || t.pub.hero.defaultTitle;
  const heroSubtitle =
    siteContent.heroSubtitle?.[locale] || siteContent.heroSubtitle?.en || t.pub.hero.defaultSubtitle;

  const authHref =
    sessionRole === "ADMIN" ? "/admin" : sessionRole === "STUDENT" ? "/student" : "/login";
  const authLabel =
    sessionRole === "ADMIN"
      ? t.pub.nav.adminDashboard
      : sessionRole === "STUDENT"
      ? t.pub.nav.studentDashboard
      : t.pub.hero.studentLogin;

  const benefits = [
    { icon: BookOpen, title: t.pub.benefits.oneTitle, body: t.pub.benefits.oneBody, tone: "bg-[#E0E7FF] text-[#0B1B5B]" },
    { icon: Layers, title: t.pub.benefits.twoTitle, body: t.pub.benefits.twoBody, tone: "bg-[#EDE9FE] text-[#6D28D9]" },
    { icon: ShieldCheck, title: t.pub.benefits.threeTitle, body: t.pub.benefits.threeBody, tone: "bg-[#FEF3C7] text-[#B45309]" },
    { icon: Globe, title: t.pub.benefits.fourTitle, body: t.pub.benefits.fourBody, tone: "bg-[#ECFDF5] text-[#047857]" },
  ];

  return (
    <div>
      {/* Hero Section */}
      <section className="relative overflow-hidden bg-svc-gradient-deep text-white">
        <div className="svc-dot-pattern absolute inset-0 opacity-45" aria-hidden="true" />
        <div className="animate-svc-pulse-soft pointer-events-none absolute -top-24 right-0 h-96 w-96 rounded-full bg-[#8B5CF6]/20 blur-3xl" aria-hidden="true" />
        <div className="animate-svc-float pointer-events-none absolute -bottom-28 -left-20 h-80 w-80 rounded-full bg-[#F4B400]/15 blur-3xl" aria-hidden="true" />

        <div className="relative z-10 mx-auto max-w-7xl px-4 py-16 sm:px-6 sm:py-24 lg:px-8">
          <div className="grid grid-cols-1 items-center gap-12 lg:grid-cols-12">
            <div className="lg:col-span-7 space-y-6 animate-svc-enter">
              <div className="inline-flex items-center gap-2 rounded-full border border-[#F4B400]/45 bg-[#F4B400]/15 px-3.5 py-1.5 text-xs font-semibold text-[#FDE68A]">
                <GraduationCap className="h-4 w-4" aria-hidden="true" />
                <span>{t.pub.hero.badge}</span>
              </div>

              <h1 className="text-3xl font-extrabold tracking-tight leading-tight sm:text-4xl lg:text-5xl">
                {heroTitle}
              </h1>

              <p className="max-w-2xl text-sm leading-relaxed text-[#E0E7FF]/90 sm:text-base lg:text-lg">
                {heroSubtitle}
              </p>

              <div className="flex flex-col gap-3 pt-2 sm:flex-row sm:items-center">
                <Link
                  href="/courses"
                  className="inline-flex min-h-[48px] items-center justify-center gap-2 rounded-xl bg-[#F4B400] px-6 py-3 text-sm font-bold text-[#0B1B5B] shadow-[0_6px_20px_-4px_rgba(244,180,0,0.45)] transition-colors hover:bg-[#E0A500] svc-focus"
                >
                  <span>{t.pub.hero.exploreCourses}</span>
                  <ArrowRight className="h-4 w-4" aria-hidden="true" />
                </Link>
                <Link
                  href={authHref}
                  className="inline-flex min-h-[48px] items-center justify-center gap-2 rounded-xl border border-white/25 bg-white/10 px-6 py-3 text-sm font-semibold text-white backdrop-blur-xs transition-colors hover:bg-white/15 svc-focus"
                >
                  <LogIn className="h-4 w-4 text-[#FDE68A]" aria-hidden="true" />
                  <span>{authLabel}</span>
                </Link>
              </div>
            </div>

            {/* Right Visual Identity Card */}
            <div className="lg:col-span-5 hidden sm:block animate-svc-scale">
              <div className="svc-glass-indigo rounded-3xl p-6 sm:p-8 shadow-2xl">
                <div className="mb-5 flex items-center gap-4">
                  <SvcMark size={56} />
                  <div>
                    <p className="text-lg font-extrabold tracking-tight text-white">
                      {t.brand.shortName}
                    </p>
                    <p className="text-xs font-medium text-[#FDE68A]">{t.brand.name}</p>
                  </div>
                </div>
                <div className="grid grid-cols-1 gap-3">
                  {categories.map((cat) => (
                    <Link
                      key={cat.id}
                      href="/courses"
                      className="flex items-center justify-between gap-3 rounded-2xl border border-white/12 bg-white/8 px-4 py-3 text-sm transition-colors hover:bg-white/14"
                    >
                      <span className="font-semibold text-white truncate">
                        {cat.name[locale] || cat.name.en}
                      </span>
                      <span className="shrink-0 rounded-full bg-[#F4B400]/20 px-2.5 py-0.5 text-[11px] font-bold text-[#FDE68A]">
                        {cat.courses.length}
                      </span>
                    </Link>
                  ))}
                </div>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* Educational Categories */}
      <section className="mx-auto max-w-7xl px-4 py-14 sm:px-6 lg:px-8">
        <div className="mb-8 flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
          <div>
            <h2 className="text-2xl font-bold tracking-tight text-[#0B1B5B] sm:text-3xl">
              {t.pub.sections.categoriesTitle}
            </h2>
            <p className="mt-1.5 text-sm text-[#64748B] max-w-2xl">
              {t.pub.sections.categoriesSubtitle}
            </p>
          </div>
          <Link
            href="/courses"
            className="inline-flex items-center gap-1.5 text-sm font-bold text-[#0B1B5B] hover:underline"
          >
            <span>{t.pub.sections.viewAllCourses}</span>
            <ArrowRight className="h-4 w-4" aria-hidden="true" />
          </Link>
        </div>

        <div className="grid grid-cols-1 gap-5 md:grid-cols-3">
          {categories.map((cat) => {
            const Icon = CAT_ICON[cat.icon] ?? GraduationCap;
            return (
              <Card key={cat.id} hoverable className="flex flex-col justify-between gap-5 p-6">
                <div className="space-y-3">
                  <div className="flex items-center justify-between">
                    <div className="flex h-12 w-12 items-center justify-center rounded-2xl bg-[#0B1B5B] text-[#F4B400]">
                      <Icon className="h-6 w-6" aria-hidden="true" />
                    </div>
                    <Badge variant="gold">
                      {cat.courses.length} {t.student.coursesCount}
                    </Badge>
                  </div>
                  <h3 className="text-lg font-bold text-[#0B1B5B]">
                    {cat.name[locale] || cat.name.en}
                  </h3>
                  <p className="text-sm leading-relaxed text-[#64748B]">
                    {cat.description[locale] || cat.description.en}
                  </p>
                </div>
                <Link
                  href="/courses"
                  className="inline-flex items-center gap-1.5 text-xs font-bold text-[#0B1B5B] hover:text-[#8B5CF6]"
                >
                  <span>{t.pub.courses.viewDetails}</span>
                  <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
                </Link>
              </Card>
            );
          })}
        </div>
      </section>

      {/* Why Choose SVC */}
      <section className="border-y border-[#E2E8F0] bg-white">
        <div className="mx-auto max-w-7xl px-4 py-14 sm:px-6 lg:px-8">
          <div className="mb-8 text-center">
            <h2 className="text-2xl font-bold tracking-tight text-[#0B1B5B] sm:text-3xl">
              {t.pub.sections.whyTitle}
            </h2>
            <p className="mt-1.5 text-sm text-[#64748B]">{t.pub.sections.whySubtitle}</p>
          </div>
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
            {benefits.map((b) => {
              const Icon = b.icon;
              return (
                <div key={b.title} className="svc-card svc-card-hover p-5 space-y-3">
                  <div className={`flex h-11 w-11 items-center justify-center rounded-xl ${b.tone}`}>
                    <Icon className="h-5 w-5" aria-hidden="true" />
                  </div>
                  <h3 className="text-sm font-bold text-[#0F172A]">{b.title}</h3>
                  <p className="text-xs leading-relaxed text-[#64748B]">{b.body}</p>
                </div>
              );
            })}
          </div>
        </div>
      </section>

      {/* Public Announcements & Events */}
      <section className="mx-auto max-w-7xl px-4 py-14 sm:px-6 lg:px-8">
        <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
          <Card className="p-6">
            <div className="mb-4 flex items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                <Megaphone className="h-5 w-5 text-[#D97706]" aria-hidden="true" />
                <h2 className="text-base font-bold text-[#0B1B5B]">
                  {t.pub.sections.announcementsTitle}
                </h2>
              </div>
              <Link href="/announcements" className="text-xs font-semibold text-[#0B1B5B] hover:underline">
                {t.common.viewAll}
              </Link>
            </div>
            {announcements.length === 0 ? (
              <EmptyState
                icon={<Megaphone className="h-5 w-5" />}
                title={t.pub.sections.announcementsTitle}
                description={t.pub.empty.announcements}
              />
            ) : (
              <ul className="divide-y divide-[#E2E8F0]">
                {announcements.map((a) => (
                  <li key={a.id} className="py-3 space-y-1">
                    <div className="flex items-center gap-2">
                      {a.is_important === 1 && <Badge variant="gold">{t.p2.important}</Badge>}
                      <span className="text-[11px] text-[#64748B]">
                        {formatDate(a.published_at, locale)}
                      </span>
                    </div>
                    <p className="text-sm font-bold text-[#0F172A]">
                      {locale === "gu" ? a.title_gu || a.title_en : locale === "hi" ? a.title_hi || a.title_en : a.title_en}
                    </p>
                  </li>
                ))}
              </ul>
            )}
          </Card>

          <Card className="p-6">
            <div className="mb-4 flex items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                <CalendarDays className="h-5 w-5 text-[#8B5CF6]" aria-hidden="true" />
                <h2 className="text-base font-bold text-[#0B1B5B]">
                  {t.pub.sections.eventsTitle}
                </h2>
              </div>
              <Link href="/events" className="text-xs font-semibold text-[#0B1B5B] hover:underline">
                {t.common.viewAll}
              </Link>
            </div>
            {events.length === 0 ? (
              <EmptyState
                icon={<CalendarDays className="h-5 w-5" />}
                title={t.pub.sections.eventsTitle}
                description={t.pub.empty.events}
              />
            ) : (
              <ul className="divide-y divide-[#E2E8F0]">
                {events.map((ev) => (
                  <li key={ev.id} className="flex items-center justify-between gap-3 py-3">
                    <div className="min-w-0">
                      <p className="truncate text-sm font-bold text-[#0F172A]">
                        {locale === "gu" ? ev.title_gu || ev.title_en : locale === "hi" ? ev.title_hi || ev.title_en : ev.title_en}
                      </p>
                      <p className="text-xs text-[#64748B]">
                        {formatDate(ev.event_date, locale)}
                        {ev.start_time ? ` • ${ev.start_time}` : ""}
                      </p>
                    </div>
                    <Badge variant="purple">
                      {(t.p2.schedules.types as Record<string, string>)[ev.event_type] ?? ev.event_type}
                    </Badge>
                  </li>
                ))}
              </ul>
            )}
          </Card>
        </div>
      </section>

      {/* Portal CTA Band */}
      <section className="mx-auto max-w-7xl px-4 pb-16 sm:px-6 lg:px-8">
        <div className="rounded-3xl bg-svc-gradient px-6 py-10 text-white sm:px-10 sm:py-12 flex flex-col gap-6 lg:flex-row lg:items-center lg:justify-between shadow-lg">
          <div className="max-w-xl space-y-2">
            <h2 className="text-2xl font-bold tracking-tight">{t.pub.sections.ctaTitle}</h2>
            <p className="text-sm text-[#E0E7FF]/90">{t.pub.sections.ctaSubtitle}</p>
            <div className="flex flex-wrap gap-4 pt-2 text-xs text-[#FDE68A]">
              <span className="inline-flex items-center gap-1.5">
                <CheckCircle2 className="h-3.5 w-3.5" /> {t.auth.featurePoints.one}
              </span>
              <span className="inline-flex items-center gap-1.5">
                <CheckCircle2 className="h-3.5 w-3.5" /> {t.auth.featurePoints.two}
              </span>
            </div>
          </div>
          <Link
            href={authHref}
            className="inline-flex min-h-[48px] shrink-0 items-center justify-center gap-2 rounded-xl bg-[#F4B400] px-7 py-3 text-sm font-bold text-[#0B1B5B] hover:bg-[#E0A500]"
          >
            <LogIn className="h-4 w-4" aria-hidden="true" />
            <span>{authLabel}</span>
          </Link>
        </div>
      </section>
    </div>
  );
}
