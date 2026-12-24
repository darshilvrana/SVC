"use client";

import React from "react";
import { Megaphone } from "lucide-react";
import { useI18n } from "@/components/providers/I18nProvider";
import { formatDate } from "@/lib/utils";
import { Badge, Card, EmptyState, PageHeader } from "@/components/ui/primitives";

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
    <div className="mx-auto max-w-5xl px-4 py-12 sm:px-6 lg:px-8 space-y-6">
      <PageHeader
        title={t.pub.sections.announcementsTitle}
        subtitle={t.pub.sections.announcementsSubtitle}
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
        <div className="space-y-4">
          {items.map((a) => (
            <Card key={a.id} className="p-6 space-y-2">
              <div className="flex flex-wrap items-center gap-2">
                {a.is_important === 1 && <Badge variant="gold">{t.p2.important}</Badge>}
                <span className="text-xs text-[#64748B]">{formatDate(a.published_at, locale)}</span>
              </div>
              <h2 className="text-base font-bold text-[#0B1B5B]">
                {locale === "gu" ? a.title_gu || a.title_en : locale === "hi" ? a.title_hi || a.title_en : a.title_en}
              </h2>
              <p className="text-sm leading-relaxed text-[#334155]">
                {locale === "gu" ? a.body_gu || a.body_en : locale === "hi" ? a.body_hi || a.body_en : a.body_en}
              </p>
            </Card>
          ))}
        </div>
      )}
    </div>
  );
}
