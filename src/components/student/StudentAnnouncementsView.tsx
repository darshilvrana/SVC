"use client";

import React, { useState } from "react";
import { Megaphone, Check } from "lucide-react";
import { useI18n } from "@/components/providers/I18nProvider";
import { formatDate } from "@/lib/utils";
import { Badge, Button, Card, EmptyState, PageHeader } from "@/components/ui/primitives";

interface AnnouncementItem {
  id: string;
  title_en: string;
  title_gu: string;
  title_hi: string;
  body_en: string;
  body_gu: string;
  body_hi: string;
  is_important: number;
  published_at: string;
  is_read: number;
}

export function StudentAnnouncementsView({ initialItems }: { initialItems: AnnouncementItem[] }) {
  const { t, locale } = useI18n();
  const [items, setItems] = useState(initialItems);

  async function markRead(id: string) {
    const res = await fetch(`/api/student/announcements/${id}/read`, { method: "POST" });
    if (res.ok) {
      setItems((prev) => prev.map((a) => (a.id === id ? { ...a, is_read: 1 } : a)));
    }
  }

  return (
    <div>
      <PageHeader title={t.student.announcementsTitle} subtitle={t.student.announcementsSubtitle} />
      {items.length === 0 ? (
        <Card>
          <EmptyState
            icon={<Megaphone className="h-5 w-5" />}
            title={t.student.noAnnouncementsTitle}
            description={t.student.noAnnouncementsBody}
          />
        </Card>
      ) : (
        <div className="space-y-3">
          {items.map((a) => (
            <Card key={a.id} className="space-y-2">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="flex flex-wrap items-center gap-2">
                  {a.is_important === 1 && <Badge variant="gold">{t.p2.important}</Badge>}
                  <Badge variant={a.is_read === 1 ? "neutral" : "indigo"}>
                    {a.is_read === 1 ? t.p2.read : t.p2.unread}
                  </Badge>
                  <span className="text-[11px] text-[#64748B]">{formatDate(a.published_at, locale)}</span>
                </div>
                {a.is_read !== 1 && (
                  <Button size="sm" variant="outline" onClick={() => void markRead(a.id)}>
                    <Check className="h-3.5 w-3.5" />
                    <span>{t.p2.markRead}</span>
                  </Button>
                )}
              </div>
              <h3 className="text-sm font-bold text-[#0B1B5B]">
                {locale === "gu" ? a.title_gu || a.title_en : locale === "hi" ? a.title_hi || a.title_en : a.title_en}
              </h3>
              <p className="text-xs leading-relaxed text-[#334155]">
                {locale === "gu" ? a.body_gu || a.body_en : locale === "hi" ? a.body_hi || a.body_en : a.body_en}
              </p>
            </Card>
          ))}
        </div>
      )}
    </div>
  );
}
