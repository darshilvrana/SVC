"use client";

import React, { useMemo, useState } from "react";
import { Megaphone, Check, Calendar, Sparkles } from "lucide-react";
import { useI18n } from "@/components/providers/I18nProvider";
import { cn, formatDate } from "@/lib/utils";
import { Badge, Button, Card, EmptyState, PageHeader } from "@/components/ui/primitives";
import { RevealOnScroll } from "@/components/animation/MotionPrimitives";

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

type FilterMode = "ALL" | "UNREAD" | "IMPORTANT";

export function StudentAnnouncementsView({ initialItems }: { initialItems: AnnouncementItem[] }) {
  const { t, locale } = useI18n();
  const [items, setItems] = useState(initialItems);
  const [filter, setFilter] = useState<FilterMode>("ALL");

  async function markRead(id: string) {
    const res = await fetch(`/api/student/announcements/${id}/read`, { method: "POST" });
    if (res.ok) {
      setItems((prev) => prev.map((a) => (a.id === id ? { ...a, is_read: 1 } : a)));
    }
  }

  const unreadCount = useMemo(() => items.filter((a) => a.is_read !== 1).length, [items]);
  const importantCount = useMemo(() => items.filter((a) => a.is_important === 1).length, [items]);
  const visible = useMemo(() => {
    if (filter === "UNREAD") return items.filter((a) => a.is_read !== 1);
    if (filter === "IMPORTANT") return items.filter((a) => a.is_important === 1);
    return items;
  }, [items, filter]);

  return (
    <div className="space-y-5 animate-svc-enter">
      <PageHeader
        title={t.student.announcementsTitle}
        subtitle={t.student.announcementsSubtitle}
        badge={
          unreadCount > 0 ? (
            <Badge variant="gold">
              <Sparkles className="h-3 w-3" aria-hidden="true" />
              <span className="svc-num">{unreadCount} {t.p2.unread}</span>
            </Badge>
          ) : undefined
        }
      />

      {items.length > 0 && (
        <div className="flex flex-wrap gap-2" role="group" aria-label={t.student.announcementsTitle}>
          {(
            [
              { id: "ALL", label: t.common.all, count: items.length },
              { id: "UNREAD", label: t.p2.unread, count: unreadCount },
              { id: "IMPORTANT", label: t.p2.important, count: importantCount },
            ] as { id: FilterMode; label: string; count: number }[]
          ).map((pill) => {
            const active = filter === pill.id;
            return (
              <button
                key={pill.id}
                type="button"
                aria-pressed={active}
                onClick={() => setFilter(pill.id)}
                className={cn(
                  "inline-flex min-h-[38px] items-center gap-1.5 rounded-xl border px-3.5 text-xs font-bold transition-colors cursor-pointer svc-focus",
                  active
                    ? "border-[#0B1B5B] bg-svc-gradient text-white shadow-xs"
                    : "border-[#E2E8F0] bg-white text-[#475569] hover:border-[#0B1B5B]/30 hover:text-[#0B1B5B]"
                )}
              >
                <span>{pill.label}</span>
                <span
                  className={cn(
                    "svc-num rounded-full px-1.5 py-0.5 text-[10px]",
                    active ? "bg-[#F4B400]/25 text-[#FDE68A]" : "bg-[#E2E8F0] text-[#475569]"
                  )}
                >
                  {pill.count}
                </span>
              </button>
            );
          })}
        </div>
      )}

      {visible.length === 0 ? (
        <EmptyState
          icon={<Megaphone className="h-6 w-6" />}
          title={t.student.noAnnouncementsTitle}
          description={t.student.noAnnouncementsBody}
        />
      ) : (
        <RevealOnScroll className="space-y-3">
          {visible.map((a) => {
            const unread = a.is_read !== 1;
            const important = a.is_important === 1;
            return (
              <Card
                key={a.id}
                className={cn(
                  "space-y-3 transition-all hover:shadow-md",
                  unread
                    ? "border-l-4 border-l-[#F4B400] bg-gradient-to-r from-[#FFFBEB]/60 via-white to-white"
                    : important
                    ? "border-l-4 border-l-[#0B1B5B]"
                    : "border-l-4 border-l-[#CBD5E1]"
                )}
              >
                <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[#E2E8F0]/70 pb-2.5">
                  <div className="flex flex-wrap items-center gap-2">
                    {important && <Badge variant="gold">{t.p2.important}</Badge>}
                    <Badge variant={unread ? "indigo" : "neutral"}>
                      {unread ? t.p2.unread : t.p2.read}
                    </Badge>
                    <span className="inline-flex items-center gap-1 rounded-full border border-[#E2E8F0] bg-[#F8FAFC] px-2.5 py-0.5 text-[11px] font-medium text-[#64748B]">
                      <Calendar className="h-3 w-3" aria-hidden="true" />
                      {formatDate(a.published_at, locale)}
                    </span>
                  </div>
                  {unread && (
                    <Button size="sm" variant="outline" onClick={() => void markRead(a.id)}>
                      <Check className="h-3.5 w-3.5" aria-hidden="true" />
                      <span>{t.p2.markRead}</span>
                    </Button>
                  )}
                </div>
                <h3 className="text-sm sm:text-base font-extrabold text-[#0B1B5B]">
                  {locale === "gu"
                    ? a.title_gu || a.title_en
                    : locale === "hi"
                    ? a.title_hi || a.title_en
                    : a.title_en}
                </h3>
                <p className="text-xs sm:text-sm leading-relaxed text-[#334155] whitespace-pre-line">
                  {locale === "gu"
                    ? a.body_gu || a.body_en
                    : locale === "hi"
                    ? a.body_hi || a.body_en
                    : a.body_en}
                </p>
              </Card>
            );
          })}
        </RevealOnScroll>
      )}
    </div>
  );
}
