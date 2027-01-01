"use client";

import React from "react";
import Link from "next/link";
import {
  ArrowRight,
  BookOpen,
  Briefcase,
  GraduationCap,
  Layers,
  ShieldCheck,
  Globe,
  CheckCircle2,
  Megaphone,
  CalendarDays,
  LogIn,
  Sparkles,
} from "lucide-react";
import type { EducationCategoryItem, UserRole } from "@/lib/types";
import { getPortalHome, isAdminRole } from "@/lib/auth/permissions";
import type { PublicSiteContentMap } from "@/lib/db/public";
import { useI18n } from "@/components/providers/I18nProvider";
import { formatDate } from "@/lib/utils";
import { Badge } from "@/components/ui/primitives";
import { SvcMark } from "@/components/brand/SvcLogo";
import { LoginVisual } from "@/components/ui/LoginVisual";
import { RevealOnScroll } from "@/components/animation/MotionPrimitives";

const CAT_ICON = {
  school: BookOpen,
  commerce: Briefcase,
  layers: Layers,
};

const CAT_STYLE: Record<
  string,
  { bar: string; radial: string; iconBg: string }
> = {
  "school-education": {
    bar: "from-[#0B1B5B] via-[#2563EB] to-[#8B5CF6]",
    radial: "radial-gradient(circle, rgba(96,165,250,0.22) 0%, rgba(96,165,250,0.04) 48%, transparent 74%)",
    iconBg: "from-[#0B1B5B] to-[#1D4ED8]",
  },
  "college-commerce": {
    bar: "from-[#0B1B5B] via-[#F4B400] to-[#D97706]",
    radial: "radial-gradient(circle, rgba(244,180,0,0.22) 0%, rgba(244,180,0,0.04) 48%, transparent 74%)",
    iconBg: "from-[#0B1B5B] to-[#1E3A8A]",
  },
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

  const authHref = getPortalHome(sessionRole);
  const authLabel = isAdminRole(sessionRole)
    ? t.pub.nav.adminDashboard
    : sessionRole === "TEACHER"
    ? t.portals.teacher.dashboardLink
    : sessionRole === "PARENT"
    ? t.portals.parent.dashboardLink
    : sessionRole === "STUDENT"
    ? t.pub.nav.studentDashboard
    : t.pub.hero.studentLogin;

  const benefits = [
    { num: "01", icon: BookOpen, title: t.pub.benefits.oneTitle, body: t.pub.benefits.oneBody, tone: "bg-[#E0E7FF] text-[#0B1B5B]" },
    { num: "02", icon: Layers, title: t.pub.benefits.twoTitle, body: t.pub.benefits.twoBody, tone: "bg-[#EDE9FE] text-[#6D28D9]" },
    { num: "03", icon: ShieldCheck, title: t.pub.benefits.threeTitle, body: t.pub.benefits.threeBody, tone: "bg-[#FEF3C7] text-[#B45309]" },
    { num: "04", icon: Globe, title: t.pub.benefits.fourTitle, body: t.pub.benefits.fourBody, tone: "bg-[#ECFDF5] text-[#047857]" },
  ];

  const totalCourses = categories.reduce((sum, c) => sum + c.courses.length, 0);

  return (
    <div>
      {/* Hero Section with lazy-loaded adaptive Three.js constellation */}
      <section className="relative overflow-hidden bg-svc-gradient-deep text-white">
        <LoginVisual />
        {/* Ambient radial accents */}
        <div
          className="svc-glow-cyan pointer-events-none absolute -left-24 top-10 h-80 w-80 rounded-full"
          aria-hidden="true"
        />
        <div
          className="svc-glow-gold pointer-events-none absolute -right-16 bottom-0 h-80 w-80 rounded-full opacity-75"
          aria-hidden="true"
        />

        <div className="relative z-10 mx-auto max-w-7xl px-4 py-14 sm:px-6 sm:py-22 lg:px-8 lg:py-24">
          <div className="grid grid-cols-1 items-center gap-10 lg:grid-cols-12 lg:gap-12">
            <div className="lg:col-span-7 space-y-5 sm:space-y-6 animate-svc-enter">
              <div className="inline-flex items-center gap-2 rounded-full border border-[#F4B400]/45 bg-[#F4B400]/16 px-3.5 py-1.5 text-xs font-semibold text-[#FDE68A] shadow-[0_0_20px_-6px_rgba(244,180,0,0.35)]">
                <Sparkles className="h-3.5 w-3.5" aria-hidden="true" />
                <span>{t.pub.hero.badge}</span>
              </div>

              <h1 className="text-[clamp(1.85rem,1.25rem+2.2vw,3.25rem)] font-extrabold tracking-tight leading-[1.14] text-balance">
                {heroTitle}
              </h1>

              <blockquote className="max-w-2xl border-l-2 border-[#F4B400] pl-3.5 text-xs italic font-medium text-[#FDE68A]/95 sm:text-sm">
                &ldquo;{t.brand.slogan}&rdquo;
              </blockquote>

              <p className="max-w-2xl text-sm leading-relaxed text-[#E0E7FF]/90 sm:text-base lg:text-lg">
                {heroSubtitle}
              </p>

              <div className="flex flex-col gap-3 pt-1 sm:flex-row sm:items-center">
                <Link
                  href="/courses"
                  className="group inline-flex min-h-[48px] items-center justify-center gap-2 rounded-xl bg-gradient-to-b from-[#FDE047] via-[#F4B400] to-[#E5A400] px-6 py-3 text-sm font-bold text-[#0B1B5B] ring-1 ring-inset ring-white/40 shadow-[0_10px_24px_-8px_rgba(4,10,36,0.75),0_2px_6px_-1px_rgba(4,10,36,0.45)] transition-all hover:brightness-105 hover:-translate-y-0.5 hover:shadow-[0_14px_28px_-8px_rgba(4,10,36,0.85),0_4px_10px_-2px_rgba(4,10,36,0.5)] active:translate-y-0 svc-focus"
                >
                  <span>{t.pub.hero.exploreCourses}</span>
                  <ArrowRight className="h-4 w-4 transition-transform group-hover:translate-x-0.5" aria-hidden="true" />
                </Link>
                <Link
                  href="/admission"
                  className="inline-flex min-h-[48px] items-center justify-center gap-2 rounded-xl border border-[#F4B400]/45 bg-[#F4B400]/16 px-5 py-3 text-sm font-bold text-[#FDE68A] transition-colors hover:bg-[#F4B400]/26 hover:text-white svc-focus"
                >
                  <span>{t.admission.title}</span>
                </Link>
                <Link
                  href={authHref}
                  className="inline-flex min-h-[48px] items-center justify-center gap-2 rounded-xl border border-white/25 bg-white/12 px-6 py-3 text-sm font-semibold text-white transition-colors hover:bg-white/20 hover:border-[#F4B400]/50 svc-focus"
                >
                  <LogIn className="h-4 w-4 text-[#FDE68A]" aria-hidden="true" />
                  <span>{authLabel}</span>
                </Link>
              </div>

              {/* Compact Mobile Stream Chips */}
              <div className="flex flex-wrap gap-2 pt-1 sm:hidden">
                {categories.map((cat) => (
                  <Link
                    key={cat.id}
                    href={`/courses?category=${cat.slug}`}
                    className="inline-flex min-h-[36px] items-center gap-1.5 rounded-full border border-white/18 bg-white/10 px-3 py-1.5 text-[11px] font-semibold text-[#E0E7FF] transition-colors hover:border-[#F4B400]/45 hover:text-white"
                  >
                    <span>{cat.name[locale] || cat.name.en}</span>
                    <span className="rounded-full bg-[#F4B400]/20 px-1.5 py-0.5 text-[10px] font-bold text-[#FDE68A]">
                      {cat.courses.length}
                    </span>
                  </Link>
                ))}
              </div>
            </div>

            {/* Right Visual Identity Glass Card */}
            <div className="lg:col-span-5 hidden sm:block animate-svc-scale">
              <div className="relative svc-glass-indigo rounded-3xl p-6 sm:p-7 shadow-[0_24px_60px_-20px_rgba(0,0,0,0.55)] border border-white/18 overflow-hidden">
                <span
                  className="pointer-events-none absolute inset-x-0 top-0 h-[2px] bg-gradient-to-r from-transparent via-[#F4B400]/75 to-transparent"
                  aria-hidden="true"
                />
                <div className="mb-5 flex items-center justify-between gap-3">
                  <div className="flex items-center gap-3.5 min-w-0">
                    <SvcMark size={52} />
                    <div className="min-w-0">
                      <p className="text-lg font-extrabold tracking-tight text-white">
                        {t.brand.shortName}
                      </p>
                      <p className="truncate text-xs font-medium text-[#FDE68A]">
                        {t.brand.name}
                      </p>
                    </div>
                  </div>
                  <span className="shrink-0 rounded-full border border-[#F4B400]/35 bg-[#F4B400]/12 px-2.5 py-1 text-[10px] font-bold uppercase tracking-wider text-[#FDE68A]">
                    EN • GU • HI
                  </span>
                </div>

                <div className="grid grid-cols-1 gap-2.5">
                  {categories.map((cat) => {
                    const Icon = CAT_ICON[cat.icon] ?? GraduationCap;
                    return (
                      <Link
                        key={cat.id}
                        href={`/courses?category=${cat.slug}`}
                        className="group flex items-center justify-between gap-3 rounded-2xl border border-white/12 bg-white/7 px-4 py-3 text-sm transition-all duration-200 hover:border-[#F4B400]/50 hover:bg-white/14 hover:translate-x-0.5"
                      >
                        <div className="flex min-w-0 items-center gap-3">
                          <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-xl bg-white/10 text-[#FDE68A] transition-colors group-hover:bg-[#F4B400] group-hover:text-[#0B1B5B]">
                            <Icon className="h-4 w-4" aria-hidden="true" />
                          </span>
                          <span className="font-semibold text-white truncate">
                            {cat.name[locale] || cat.name.en}
                          </span>
                        </div>
                        <span className="flex shrink-0 items-center gap-1.5 rounded-full bg-[#F4B400]/20 px-2.5 py-0.5 text-[11px] font-bold text-[#FDE68A]">
                          <span>{cat.courses.length}</span>
                          <ArrowRight className="h-3 w-3 transition-transform group-hover:translate-x-0.5" aria-hidden="true" />
                        </span>
                      </Link>
                    );
                  })}
                </div>

                <div className="mt-4 flex items-center justify-between border-t border-white/10 pt-3.5 text-[11px] font-medium text-[#CBD5E1]">
                  <span>{t.brand.tagline}</span>
                  <span className="font-bold text-[#FDE68A]">
                    {totalCourses} {t.student.coursesCount}
                  </span>
                </div>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* Institute Highlights Strip (GPU-free crisp elevation) */}
      <section className="relative z-20 mx-auto -mt-7 max-w-6xl px-4 sm:px-6 lg:px-8">
        <div className="grid grid-cols-2 gap-3 rounded-2xl border border-[#E2E8F0] bg-white p-3 shadow-[0_18px_42px_-18px_rgba(11,27,91,0.24)] sm:grid-cols-4 sm:gap-4 sm:p-4">
          <div className="flex flex-col items-center rounded-xl border border-[#E2E8F0]/70 bg-gradient-to-b from-[#F8FAFC] to-white px-3 py-3.5 text-center transition-colors hover:border-[#0B1B5B]/25">
            <span className="svc-num text-xl font-black tracking-tight text-[#0B1B5B] sm:text-2xl">
              {totalCourses}
            </span>
            <span className="mt-0.5 text-[11px] font-semibold text-[#64748B]">
              Active Courses
            </span>
          </div>
          <div className="flex flex-col items-center rounded-xl border border-[#E2E8F0]/70 bg-gradient-to-b from-[#F8FAFC] to-white px-3 py-3.5 text-center transition-colors hover:border-[#0B1B5B]/25">
            <span className="text-xl font-black tracking-tight text-[#0B1B5B] sm:text-2xl">
              Std 1–12
            </span>
            <span className="mt-0.5 text-[11px] font-semibold text-[#64748B]">
              School Coaching
            </span>
          </div>
          <div className="flex flex-col items-center rounded-xl border border-[#E2E8F0]/70 bg-gradient-to-b from-[#F8FAFC] to-white px-3 py-3.5 text-center transition-colors hover:border-[#0B1B5B]/25">
            <span className="text-xl font-black tracking-tight text-[#0B1B5B] sm:text-2xl">
              F.Y. – T.Y.
            </span>
            <span className="mt-0.5 text-[11px] font-semibold text-[#64748B]">
              College Commerce
            </span>
          </div>
          <div className="flex flex-col items-center rounded-xl border border-[#FDE68A] bg-gradient-to-b from-[#FFFBEB] to-[#FEF3C7]/45 px-3 py-3.5 text-center transition-colors hover:border-[#F4B400]/70">
            <span className="text-xl font-black tracking-tight text-[#B45309] sm:text-2xl">
              Regular
            </span>
            <span className="mt-0.5 text-[11px] font-semibold text-[#92400E]">
              Tests &amp; Revision
            </span>
          </div>
        </div>
      </section>

      {/* Educational Categories — Whole-Card Clickable & Editorial */}
      <RevealOnScroll className="mx-auto max-w-7xl px-4 py-16 sm:px-6 lg:px-8">
        <div className="mb-9 flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
          <div>
            <span className="inline-flex items-center gap-1.5 text-[11px] font-bold uppercase tracking-[0.14em] text-[#7C3AED] mb-1.5">
              <span className="h-1.5 w-1.5 rounded-full bg-[#F4B400]" aria-hidden="true" />
              {t.brand.shortName} • {t.pub.footer.programs}
            </span>
            <h2 className="svc-h2 text-[#0B1B5B]">
              {t.pub.sections.categoriesTitle}
            </h2>
            <p className="mt-1.5 text-sm text-[#64748B] max-w-2xl">
              {t.pub.sections.categoriesSubtitle}
            </p>
          </div>
          <Link
            href="/courses"
            className="group inline-flex min-h-[40px] shrink-0 whitespace-nowrap items-center gap-1.5 rounded-full border border-[#E2E8F0] bg-white px-4 py-2 text-xs font-bold text-[#0B1B5B] shadow-xs transition-all hover:border-[#0B1B5B]/35 hover:shadow-sm svc-focus"
          >
            <span>{t.pub.sections.viewAllCourses}</span>
            <ArrowRight className="h-3.5 w-3.5 shrink-0 transition-transform group-hover:translate-x-0.5" aria-hidden="true" />
          </Link>
        </div>

        <div
          className={`grid grid-cols-1 gap-6 ${
            categories.length === 2
              ? "md:grid-cols-2"
              : categories.length >= 3
              ? "md:grid-cols-3"
              : "md:grid-cols-1"
          }`}
        >
          {categories.map((cat, idx) => {
            const Icon = CAT_ICON[cat.icon] ?? GraduationCap;
            const style = CAT_STYLE[cat.slug] ?? {
              bar: "from-[#0B1B5B] via-[#F4B400] to-[#8B5CF6]",
              radial: "radial-gradient(circle, rgba(139,92,246,0.2) 0%, transparent 72%)",
              iconBg: "from-[#0B1B5B] to-[#1D3B94]",
            };
            const previewCourses = cat.courses.slice(0, 6);
            const remainingCount = Math.max(0, cat.courses.length - previewCourses.length);
            return (
              <Link
                key={cat.id}
                href={`/courses?category=${cat.slug}`}
                className="group svc-card-artistic flex h-full flex-col justify-between overflow-hidden rounded-2xl p-6 sm:p-7 svc-focus"
              >
                {/* Top Gradient Hairline */}
                <span
                  className={`absolute inset-x-0 top-0 h-1.5 bg-gradient-to-r ${style.bar}`}
                  aria-hidden="true"
                />
                {/* GPU-free Radial Corner Aura */}
                <span
                  className="pointer-events-none absolute -right-12 -top-12 h-48 w-48 rounded-full opacity-90 transition-opacity duration-300 group-hover:opacity-100"
                  style={{ background: style.radial }}
                  aria-hidden="true"
                />

                <div className="relative z-10 space-y-5">
                  <div className="flex items-center justify-between gap-3">
                    <div
                      className={`flex h-14 w-14 items-center justify-center rounded-2xl bg-gradient-to-br ${style.iconBg} text-[#F4B400] ring-1 ring-white/15 shadow-[0_10px_22px_-8px_rgba(11,27,91,0.48)] transition-transform duration-300 group-hover:scale-105`}
                    >
                      <Icon className="h-6 w-6" aria-hidden="true" />
                    </div>
                    <div className="flex items-center gap-2.5">
                      <span className="svc-num text-sm font-black text-[#CBD5E1] transition-colors group-hover:text-[#F4B400]">
                        {String(idx + 1).padStart(2, "0")}
                      </span>
                      <Badge variant="gold">
                        {cat.courses.length} {t.student.coursesCount}
                      </Badge>
                    </div>
                  </div>

                  <div>
                    <h3 className="text-xl font-extrabold tracking-tight text-[#0B1B5B] transition-colors group-hover:text-[#1D4ED8]">
                      {cat.name[locale] || cat.name.en}
                    </h3>
                    <p className="mt-2 text-sm leading-relaxed text-[#64748B]">
                      {cat.description[locale] || cat.description.en}
                    </p>
                  </div>

                  {previewCourses.length > 0 && (
                    <div className="flex flex-wrap gap-1.5">
                      {previewCourses.map((co) => (
                        <span
                          key={co.id}
                          className="inline-flex items-center rounded-full border border-[#E2E8F0] bg-[#F8FAFC] px-2.5 py-1 text-[11px] font-semibold text-[#334155] transition-colors group-hover:border-[#0B1B5B]/20 group-hover:bg-white"
                        >
                          {co.levelLabel || co.name[locale] || co.name.en}
                        </span>
                      ))}
                      {remainingCount > 0 && (
                        <span className="inline-flex items-center rounded-full border border-[#FDE68A] bg-[#FFFBEB] px-2.5 py-1 text-[11px] font-bold text-[#B45309]">
                          +{remainingCount} more
                        </span>
                      )}
                    </div>
                  )}
                </div>

                <div className="relative z-10 mt-6 flex items-center justify-between border-t border-[#E2E8F0]/80 pt-4 text-xs font-bold text-[#0B1B5B]">
                  <span className="transition-colors group-hover:text-[#7C3AED]">
                    {t.pub.courses.viewDetails}
                  </span>
                  <span className="flex h-8 w-8 items-center justify-center rounded-full bg-[#E0E7FF]/75 text-[#0B1B5B] transition-all duration-200 group-hover:bg-[#0B1B5B] group-hover:text-[#F4B400]">
                    <ArrowRight
                      className="h-4 w-4 transition-transform duration-200 group-hover:translate-x-0.5"
                      aria-hidden="true"
                    />
                  </span>
                </div>
              </Link>
            );
          })}
        </div>
      </RevealOnScroll>

      {/* Why Choose SVC — Artistic Numbered Cards */}
      <section className="relative overflow-hidden border-y border-[#E2E8F0] bg-white">
        <div className="svc-dot-pattern absolute inset-0 opacity-22 pointer-events-none" aria-hidden="true" />
        <RevealOnScroll className="relative z-10 mx-auto max-w-7xl px-4 py-16 sm:px-6 lg:px-8">
          <div className="mb-10 text-center">
            <h2 className="svc-h2 text-[#0B1B5B]">
              {t.pub.sections.whyTitle}
            </h2>
            <p className="mt-1.5 text-sm text-[#64748B] max-w-2xl mx-auto">{t.pub.sections.whySubtitle}</p>
            <div className="mx-auto mt-3.5 h-1 w-16 rounded-full bg-gradient-to-r from-[#0B1B5B] via-[#F4B400] to-[#8B5CF6]" aria-hidden="true" />
          </div>
          <div className="grid grid-cols-1 gap-5 sm:grid-cols-2 lg:grid-cols-4">
            {benefits.map((b) => {
              const Icon = b.icon;
              return (
                <div
                  key={b.title}
                  className="group svc-card-artistic p-6 space-y-3.5"
                >
                  <span
                    className="absolute inset-x-0 top-0 h-[3px] bg-gradient-to-r from-[#0B1B5B] via-[#F4B400] to-[#8B5CF6] opacity-0 transition-opacity duration-300 group-hover:opacity-100"
                    aria-hidden="true"
                  />
                  <span
                    className="svc-num pointer-events-none absolute right-4 top-3 text-3xl font-black tracking-tighter text-[#E2E8F0]/80 transition-colors group-hover:text-[#FDE68A]/85"
                    aria-hidden="true"
                  >
                    {b.num}
                  </span>
                  <div className={`relative z-10 flex h-11 w-11 items-center justify-center rounded-xl ${b.tone} transition-transform duration-200 group-hover:scale-105`}>
                    <Icon className="h-5 w-5" aria-hidden="true" />
                  </div>
                  <h3 className="relative z-10 text-sm font-bold text-[#0F172A]">{b.title}</h3>
                  <p className="relative z-10 text-xs leading-relaxed text-[#64748B]">{b.body}</p>
                </div>
              );
            })}
          </div>
        </RevealOnScroll>
      </section>

      {/* Public Announcements & Events — Refined Editorial Cards */}
      <RevealOnScroll className="mx-auto max-w-7xl px-4 py-16 sm:px-6 lg:px-8">
        <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
          <div className="svc-card-artistic flex flex-col p-5 sm:p-6">
            <span
              className="absolute inset-x-0 top-0 h-1 bg-gradient-to-r from-[#F4B400] via-[#FDE68A] to-[#D97706]"
              aria-hidden="true"
            />
            <div className="mb-4 flex items-center justify-between gap-3 border-b border-[#E2E8F0]/80 pb-3.5">
              <div className="flex min-w-0 items-center gap-2.5">
                <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-[#FEF3C7] text-[#B45309] shadow-xs">
                  <Megaphone className="h-4 w-4" aria-hidden="true" />
                </span>
                <h2 className="truncate text-sm font-extrabold tracking-tight text-[#0B1B5B] sm:text-base">
                  {t.pub.sections.announcementsTitle}
                </h2>
              </div>
              <Link
                href="/announcements"
                className="group inline-flex min-h-[34px] shrink-0 whitespace-nowrap items-center gap-1 rounded-full border border-[#E2E8F0] bg-[#F8FAFC] px-3 py-1.5 text-[11px] font-bold text-[#0B1B5B] transition-all hover:border-[#0B1B5B]/30 hover:bg-[#E0E7FF]/50 svc-focus"
              >
                <span>{t.common.viewAll}</span>
                <ArrowRight className="h-3 w-3 shrink-0 transition-transform group-hover:translate-x-0.5" aria-hidden="true" />
              </Link>
            </div>
            {announcements.length === 0 ? (
              <div className="flex flex-1 flex-col items-center justify-center rounded-2xl border border-dashed border-[#CBD5E1]/80 bg-[#F8FAFC]/80 px-5 py-8 text-center">
                <span className="mb-3 flex h-11 w-11 items-center justify-center rounded-2xl bg-[#FEF3C7]/80 text-[#B45309]">
                  <Megaphone className="h-5 w-5" aria-hidden="true" />
                </span>
                <p className="max-w-xs text-xs leading-relaxed text-[#64748B] sm:text-sm">
                  {t.pub.empty.announcements}
                </p>
              </div>
            ) : (
              <ul className="space-y-2">
                {announcements.map((a) => (
                  <li key={a.id}>
                    <Link
                      href="/announcements"
                      className={`group block rounded-xl border px-3.5 py-3 transition-all space-y-1 svc-focus ${
                        a.is_important === 1
                          ? "border-[#FDE68A] border-l-4 border-l-[#F4B400] bg-[#FFFBEB]/65 hover:bg-[#FFFBEB]"
                          : "border-[#E2E8F0]/80 bg-white hover:border-[#0B1B5B]/20 hover:bg-[#F8FAFC]"
                      }`}
                    >
                      <div className="flex items-center gap-2">
                        {a.is_important === 1 && <Badge variant="gold">{t.p2.important}</Badge>}
                        <span className="text-[11px] font-medium text-[#64748B]">
                          {formatDate(a.published_at, locale)}
                        </span>
                      </div>
                      <p className="text-sm font-bold text-[#0F172A] group-hover:text-[#0B1B5B]">
                        {locale === "gu" ? a.title_gu || a.title_en : locale === "hi" ? a.title_hi || a.title_en : a.title_en}
                      </p>
                    </Link>
                  </li>
                ))}
              </ul>
            )}
          </div>

          <div className="svc-card-artistic flex flex-col p-5 sm:p-6">
            <span
              className="absolute inset-x-0 top-0 h-1 bg-gradient-to-r from-[#8B5CF6] via-[#C4B5FD] to-[#6D28D9]"
              aria-hidden="true"
            />
            <div className="mb-4 flex items-center justify-between gap-3 border-b border-[#E2E8F0]/80 pb-3.5">
              <div className="flex min-w-0 items-center gap-2.5">
                <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-[#EDE9FE] text-[#6D28D9] shadow-xs">
                  <CalendarDays className="h-4 w-4" aria-hidden="true" />
                </span>
                <h2 className="truncate text-sm font-extrabold tracking-tight text-[#0B1B5B] sm:text-base">
                  {t.pub.sections.eventsTitle}
                </h2>
              </div>
              <Link
                href="/events"
                className="group inline-flex min-h-[34px] shrink-0 whitespace-nowrap items-center gap-1 rounded-full border border-[#E2E8F0] bg-[#F8FAFC] px-3 py-1.5 text-[11px] font-bold text-[#0B1B5B] transition-all hover:border-[#0B1B5B]/30 hover:bg-[#EDE9FE]/50 svc-focus"
              >
                <span>{t.common.viewAll}</span>
                <ArrowRight className="h-3 w-3 shrink-0 transition-transform group-hover:translate-x-0.5" aria-hidden="true" />
              </Link>
            </div>
            {events.length === 0 ? (
              <div className="flex flex-1 flex-col items-center justify-center rounded-2xl border border-dashed border-[#CBD5E1]/80 bg-[#F8FAFC]/80 px-5 py-8 text-center">
                <span className="mb-3 flex h-11 w-11 items-center justify-center rounded-2xl bg-[#EDE9FE]/80 text-[#6D28D9]">
                  <CalendarDays className="h-5 w-5" aria-hidden="true" />
                </span>
                <p className="max-w-xs text-xs leading-relaxed text-[#64748B] sm:text-sm">
                  {t.pub.empty.events}
                </p>
              </div>
            ) : (
              <ul className="space-y-2">
                {events.map((ev) => {
                  const dateObj = new Date(ev.event_date);
                  const validDate = !Number.isNaN(dateObj.getTime());
                  const day = validDate ? dateObj.getDate() : "";
                  const month = validDate
                    ? dateObj.toLocaleString(locale === "gu" ? "gu-IN" : locale === "hi" ? "hi-IN" : "en-IN", { month: "short" })
                    : "";
                  return (
                    <li key={ev.id}>
                      <Link
                        href="/events"
                        className="group flex items-center justify-between gap-3 rounded-xl border border-[#E2E8F0]/80 bg-white px-3 py-3 transition-all hover:border-[#8B5CF6]/35 hover:bg-[#F5F3FF]/45 svc-focus"
                      >
                        <div className="flex min-w-0 items-center gap-3">
                          {validDate && (
                            <span className="flex h-11 w-11 shrink-0 flex-col items-center justify-center rounded-xl border border-[#DDD6FE] bg-[#F5F3FF] text-[#6D28D9] leading-none">
                              <span className="text-[10px] font-bold uppercase">{month}</span>
                              <span className="svc-num mt-0.5 text-sm font-black">{day}</span>
                            </span>
                          )}
                          <div className="min-w-0">
                            <p className="truncate text-sm font-bold text-[#0F172A] group-hover:text-[#0B1B5B]">
                              {locale === "gu" ? ev.title_gu || ev.title_en : locale === "hi" ? ev.title_hi || ev.title_en : ev.title_en}
                            </p>
                            <p className="text-xs text-[#64748B]">
                              {formatDate(ev.event_date, locale)}
                              {ev.start_time ? ` • ${ev.start_time}` : ""}
                            </p>
                          </div>
                        </div>
                        <Badge variant="purple">
                          {(t.p2.schedules.types as Record<string, string>)[ev.event_type] ?? ev.event_type}
                        </Badge>
                      </Link>
                    </li>
                  );
                })}
              </ul>
            )}
          </div>
        </div>
      </RevealOnScroll>

      {/* Portal CTA Band */}
      <RevealOnScroll className="mx-auto max-w-7xl px-4 pb-16 sm:px-6 lg:px-8">
        <div className="relative overflow-hidden rounded-3xl bg-svc-gradient-deep px-6 py-10 text-white sm:px-10 sm:py-12 flex flex-col gap-6 lg:flex-row lg:items-center lg:justify-between shadow-[0_18px_40px_-14px_rgba(11,27,91,0.45)]">
          <div className="svc-dot-pattern absolute inset-0 opacity-28 pointer-events-none" aria-hidden="true" />
          <div className="svc-glow-gold pointer-events-none absolute -right-16 -top-16 h-64 w-64 rounded-full opacity-55" aria-hidden="true" />
          <span className="pointer-events-none absolute inset-x-0 top-0 h-[2px] bg-gradient-to-r from-transparent via-[#F4B400]/80 to-transparent" aria-hidden="true" />
          <div className="relative z-10 max-w-xl space-y-2.5">
            <h2 className="svc-h2 text-white">{t.pub.sections.ctaTitle}</h2>
            <p className="text-sm text-[#E0E7FF]/90 leading-relaxed">{t.pub.sections.ctaSubtitle}</p>
            <div className="flex flex-wrap gap-4 pt-1.5 text-xs text-[#FDE68A]">
              <span className="inline-flex items-center gap-1.5">
                <CheckCircle2 className="h-3.5 w-3.5" aria-hidden="true" /> {t.auth.featurePoints.one}
              </span>
              <span className="inline-flex items-center gap-1.5">
                <CheckCircle2 className="h-3.5 w-3.5" aria-hidden="true" /> {t.auth.featurePoints.two}
              </span>
            </div>
          </div>
          <div className="relative z-10 flex flex-col gap-3 sm:flex-row sm:items-center shrink-0">
            <Link
              href="/admission"
              className="inline-flex min-h-[48px] items-center justify-center gap-2 rounded-xl border border-[#F4B400]/50 bg-[#F4B400]/16 px-6 py-3 text-sm font-bold text-[#FDE68A] transition-colors hover:bg-[#F4B400]/26 hover:text-white svc-focus"
            >
              <span>{t.admission.title}</span>
            </Link>
            <Link
              href={authHref}
              className="inline-flex min-h-[48px] shrink-0 items-center justify-center gap-2 rounded-xl bg-gradient-to-b from-[#FDE047] via-[#F4B400] to-[#E5A400] px-7 py-3 text-sm font-bold text-[#0B1B5B] ring-1 ring-inset ring-white/40 shadow-[0_10px_24px_-8px_rgba(4,10,36,0.75),0_2px_6px_-1px_rgba(4,10,36,0.45)] transition-all hover:brightness-105 hover:-translate-y-0.5 hover:shadow-[0_14px_28px_-8px_rgba(4,10,36,0.85),0_4px_10px_-2px_rgba(4,10,36,0.5)] active:translate-y-0 svc-focus"
            >
              <LogIn className="h-4 w-4" aria-hidden="true" />
              <span>{authLabel}</span>
            </Link>
          </div>
        </div>
      </RevealOnScroll>
    </div>
  );
}
