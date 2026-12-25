"use client";

import React, { useState } from "react";
import { Bell, CheckCheck } from "lucide-react";
import { useI18n } from "@/components/providers/I18nProvider";
import { formatDate } from "@/lib/utils";
import { Badge, Button, Card, EmptyState, PageHeader } from "@/components/ui/primitives";

interface NotifRow {
  id: string;
  category: string;
  title: string;
  body: string;
  is_read: boolean;
  created_at: string;
}

export function NotificationsView({ initialItems }: { initialItems: NotifRow[] }) {
  const { t, locale } = useI18n();
  const [items, setItems] = useState<NotifRow[]>(initialItems);

  async function markAll() {
    const res = await fetch("/api/notifications", {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ markAll: true }),
    });
    if (res.ok) {
      setItems((prev) => prev.map((n) => ({ ...n, is_read: true })));
    }
  }

  return (
    <div className="space-y-6">
      <PageHeader
        title={t.phase5c.notifications.title}
        subtitle={t.phase5c.notifications.subtitle}
        action={
          items.some((n) => !n.is_read) ? (
            <Button variant="outline" onClick={markAll}>
              <CheckCheck className="h-4 w-4" aria-hidden="true" />
              <span>{t.phase5c.notifications.markAllRead}</span>
            </Button>
          ) : undefined
        }
      />

      {items.length === 0 ? (
        <Card className="p-6">
          <EmptyState
            icon={<Bell className="h-6 w-6" />}
            title={t.phase5c.notifications.title}
            description={t.phase5c.notifications.empty}
          />
        </Card>
      ) : (
        <div className="space-y-3">
          {items.map((n) => (
            <Card key={n.id} className={`p-4 ${n.is_read ? "opacity-80" : "border-l-4 border-l-[#F4B400]"}`}>
              <div className="flex flex-wrap items-center justify-between gap-2">
                <Badge variant={n.is_read ? "neutral" : "gold"}>{n.category}</Badge>
                <span className="text-[11px] text-[#64748B]">{formatDate(n.created_at, locale)}</span>
              </div>
              <p className="mt-1.5 text-sm font-bold text-[#0B1B5B]">{n.title}</p>
              <p className="mt-0.5 text-xs text-[#475569]">{n.body}</p>
            </Card>
          ))}
        </div>
      )}
    </div>
  );
}
