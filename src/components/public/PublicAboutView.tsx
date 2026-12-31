"use client";

import React from "react";
import Link from "next/link";
import { ArrowRight, BookOpen, Compass, Sparkles, Target } from "lucide-react";
import type { PublicSiteContentMap } from "@/lib/db/public";
import { useI18n } from "@/components/providers/I18nProvider";
import { Badge, PageHeader } from "@/components/ui/primitives";
import { RevealOnScroll } from "@/components/animation/MotionPrimitives";

export function PublicAboutView({ siteContent }: { siteContent: PublicSiteContentMap }) {
  const { t, locale } = useI18n();
  const intro =
    siteContent.aboutIntro?.[locale] || siteContent.aboutIntro?.en || t.pub.about.defaultIntro;

  const pillars = [
    {
      num: "01",
      icon: Compass,
      title: t.pub.about.philosophyTitle,
      body: t.pub.about.philosophyBody,
      bg: "bg-[#E0E7FF] text-[#0B1B5B]",
      bar: "from-[#0B1B5B] via-[#2563EB] to-[#8B5CF6]",
    },
    {
      num: "02",
      icon: BookOpen,
      title: t.pub.about.approachTitle,
      body: t.pub.about.approachBody,
      bg: "bg-[#EDE9FE] text-[#6D28D9]",
      bar: "from-[#4C1D95] via-[#8B5CF6] to-[#0B1B5B]",
    },
    {
      num: "03",
      icon: Target,
      title: t.pub.about.objectivesTitle,
      body: t.pub.about.objectivesBody,
      bg: "bg-[#FEF3C7] text-[#B45309]",
      bar: "from-[#F4B400] via-[#FDE68A] to-[#D97706]",
    },
  ];

  return (
    <div className="mx-auto max-w-6xl px-4 py-12 sm:px-6 lg:px-8 space-y-10">
      <PageHeader
        title={t.pub.about.title}
        subtitle={t.pub.about.subtitle}
        badge={
          <Badge variant="gold">
            <Sparkles className="h-3 w-3" aria-hidden="true" />
            <span>{t.brand.shortName}</span>
          </Badge>
        }
      />

      {/* Editorial Hero Statement */}
      <div className="relative overflow-hidden rounded-3xl bg-svc-gradient-deep px-6 py-9 text-white sm:px-10 sm:py-12 shadow-[0_18px_42px_-16px_rgba(11,27,91,0.45)] animate-svc-enter">
        <span
          className="pointer-events-none absolute inset-x-0 top-0 h-[2px] bg-gradient-to-r from-transparent via-[#F4B400]/80 to-transparent"
          aria-hidden="true"
        />
        <div
          className="svc-glow-gold pointer-events-none absolute -right-16 -top-16 h-64 w-64 rounded-full opacity-55"
          aria-hidden="true"
        />
        <div
          className="svc-glow-cyan pointer-events-none absolute -left-20 bottom-0 h-56 w-56 rounded-full opacity-45"
          aria-hidden="true"
        />
        <div className="relative z-10 mx-auto max-w-3xl space-y-5 text-center">
          <blockquote className="inline-block rounded-full border border-[#F4B400]/40 bg-[#F4B400]/14 px-4 py-1.5 text-xs italic font-semibold text-[#FDE68A] sm:text-sm">
            &ldquo;{t.brand.slogan}&rdquo;
          </blockquote>
          <p className="text-base leading-relaxed text-[#E0E7FF] sm:text-lg">
            {intro}
          </p>
        </div>
      </div>

      {/* Three Academic Pillars */}
      <RevealOnScroll className="grid grid-cols-1 gap-5 md:grid-cols-3">
        {pillars.map((p) => {
          const Icon = p.icon;
          return (
            <div key={p.title} className="group svc-card-artistic flex flex-col p-6 space-y-4">
              <span
                className={`absolute inset-x-0 top-0 h-1 bg-gradient-to-r ${p.bar}`}
                aria-hidden="true"
              />
              <div className="flex items-center justify-between gap-2">
                <div className={`flex h-12 w-12 items-center justify-center rounded-2xl ${p.bg} transition-transform duration-200 group-hover:scale-105`}>
                  <Icon className="h-6 w-6" aria-hidden="true" />
                </div>
                <span className="svc-num text-2xl font-black text-[#E2E8F0] transition-colors group-hover:text-[#FDE68A]">
                  {p.num}
                </span>
              </div>
              <div className="space-y-2">
                <h2 className="text-lg font-extrabold tracking-tight text-[#0B1B5B]">{p.title}</h2>
                <p className="text-sm leading-relaxed text-[#64748B]">{p.body}</p>
              </div>
            </div>
          );
        })}
      </RevealOnScroll>

      {/* Action Band */}
      <RevealOnScroll>
        <div className="flex flex-col items-center justify-between gap-4 rounded-2xl border border-[#FDE68A] bg-[#FFFBEB] px-6 py-6 text-center sm:flex-row sm:text-left">
          <div className="space-y-1">
            <p className="text-base font-extrabold text-[#0B1B5B]">{t.brand.name}</p>
            <p className="text-xs font-medium text-[#78350F]">{t.brand.tagline}</p>
          </div>
          <div className="flex flex-wrap items-center justify-center gap-3">
            <Link
              href="/courses"
              className="group inline-flex min-h-[44px] items-center gap-2 rounded-xl border border-[#0B1B5B]/20 bg-white px-5 text-xs font-bold text-[#0B1B5B] transition-all hover:border-[#0B1B5B]/40 hover:bg-[#E0E7FF]/35 svc-focus"
            >
              <span>{t.pub.hero.exploreCourses}</span>
              <ArrowRight className="h-3.5 w-3.5 transition-transform group-hover:translate-x-0.5" aria-hidden="true" />
            </Link>
            <Link
              href="/admission"
              className="inline-flex min-h-[44px] items-center gap-2 rounded-xl bg-svc-gradient px-5 text-xs font-bold text-white shadow-xs transition-all hover:brightness-110 svc-focus"
            >
              <span>{t.admission.title}</span>
            </Link>
          </div>
        </div>
      </RevealOnScroll>
    </div>
  );
}
