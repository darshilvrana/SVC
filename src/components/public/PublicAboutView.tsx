"use client";

import React from "react";
import { BookOpen, Compass, Target } from "lucide-react";
import type { PublicSiteContentMap } from "@/lib/db/public";
import { useI18n } from "@/components/providers/I18nProvider";
import { Card, PageHeader } from "@/components/ui/primitives";

export function PublicAboutView({ siteContent }: { siteContent: PublicSiteContentMap }) {
  const { t, locale } = useI18n();
  const intro =
    siteContent.aboutIntro?.[locale] || siteContent.aboutIntro?.en || t.pub.about.defaultIntro;

  const pillars = [
    { icon: Compass, title: t.pub.about.philosophyTitle, body: t.pub.about.philosophyBody, bg: "bg-[#E0E7FF] text-[#0B1B5B]" },
    { icon: BookOpen, title: t.pub.about.approachTitle, body: t.pub.about.approachBody, bg: "bg-[#EDE9FE] text-[#6D28D9]" },
    { icon: Target, title: t.pub.about.objectivesTitle, body: t.pub.about.objectivesBody, bg: "bg-[#FEF3C7] text-[#B45309]" },
  ];

  return (
    <div className="mx-auto max-w-7xl px-4 py-12 sm:px-6 lg:px-8 space-y-8">
      <PageHeader title={t.pub.about.title} subtitle={t.pub.about.subtitle} />

      <Card className="p-6 sm:p-8 bg-svc-gradient text-white border-none">
        <p className="text-base leading-relaxed text-[#E0E7FF] sm:text-lg max-w-3xl">{intro}</p>
      </Card>

      <div className="grid grid-cols-1 gap-5 md:grid-cols-3">
        {pillars.map((p) => {
          const Icon = p.icon;
          return (
            <Card key={p.title} hoverable className="p-6 space-y-3">
              <div className={`flex h-12 w-12 items-center justify-center rounded-2xl ${p.bg}`}>
                <Icon className="h-6 w-6" aria-hidden="true" />
              </div>
              <h2 className="text-lg font-bold text-[#0B1B5B]">{p.title}</h2>
              <p className="text-sm leading-relaxed text-[#64748B]">{p.body}</p>
            </Card>
          );
        })}
      </div>
    </div>
  );
}
