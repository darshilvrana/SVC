"use client";

import React from "react";
import { Calendar, Megaphone } from "lucide-react";
import { useI18n } from "@/components/providers/I18nProvider";
import { formatDate } from "@/lib/utils";
import { Badge, Card, EmptyState, PageHeader } from "@/components/ui/primitives";
import { RevealOnScroll } from "@/components/animation/MotionPrimitives";

export function PublicAnnouncementsView({
  items,
}: {
  items: {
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
}) {
  const { t, locale } = useI18n();
  return (
    <div className="mx-auto max-w-5xl px-4 py-12 sm:px-6 lg:px-8 space-y-7">
      <PageHeader
        title={t.pub.sections.announcementsTitle}
        subtitle={t.pub.sections.announcementsSubtitle}
        badge={
          <Badge variant="gold">
            <Megaphone className="h-3 w-3" aria-hidden="true" />
            <span>{items.length}</span>
          </Badge>
        }
      />
      {items.length === 0 ? (
        <Card>
          <EmptyState
            icon={<Megaphone className="h-5 w-5" />}
            title={t.pub.sections.announcementsTitle}
            description={t.pub.empty.announcements}
          />
        </Card>
      ) : (
        <RevealOnScroll className="space-y-4">
          {items.map((a) => {
            const important = a.is_important === 1;
            const title =
              locale === "gu" ? a.title_gu || a.title_en : locale === "hi" ? a.title_hi || a.title_en : a.title_en;
            const body =
              locale === "gu" ? a.body_gu || a.body_en : locale === "hi" ? a.body_hi || a.body_en : a.body_en;

            return (
              <article
                key={a.id}
                className={`relative overflow-hidden rounded-2xl border p-5 sm:p-6 shadow-xs transition-all hover:shadow-md ${
                  important
                    ? "border-[#FDE68A] border-l-4 border-l-[#F4B400] bg-gradient-to-r from-[#FFFBEB] via-white to-white"
                    : "border-[#E2E8F0] border-l-4 border-l-[#0B1B5B]/75 bg-white"
                }`}
              >
                <div className="flex flex-wrap items-center justify-between gap-2 pb-2.5 border-b border-[#E2E8F0]/70">
                  <div className="flex flex-wrap items-center gap-2">
                    <span
                      className={`flex h-7 w-7 items-center justify-center rounded-lg ${
                        important ? "bg-[#FEF3C7] text-[#B45309]" : "bg-[#E0E7FF] text-[#0B1B5B]"
                      }`}
                    >
                      <Megaphone className="h-3.5 w-3.5" aria-hidden="true" />
                    </span>
                    {important && <Badge variant="gold">{t.p2.important}</Badge>}
                  </div>
                  <span className="inline-flex items-center gap-1.5 rounded-full bg-[#F8FAFC] border border-[#E2E8F0] px-2.5 py-1 text-[11px] font-semibold text-[#64748B]">
                    <Calendar className="h-3 w-3" aria-hidden="true" />
                    <span>{formatDate(a.published_at, locale)}</span>
                  </span>
                </div>
                <h2 className="mt-3 text-base font-extrabold text-[#0B1B5B] sm:text-lg">{title}</h2>
                <p className="mt-1.5 text-sm leading-relaxed text-[#334155] whitespace-pre-line">
                  {body}
                </p>
              </article>
            );
          })}
        </RevealOnScroll>
      )}
    </div>
  );
}
