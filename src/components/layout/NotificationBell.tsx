"use client";

import React, { useEffect, useState } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { Bell } from "lucide-react";
import { cn } from "@/lib/utils";

/**
 * Lightweight, visibility-aware notification bell badge.
 * Refreshes gently on route navigation and every 60s when the tab is visible
 * (zero aggressive background polling).
 */
export function NotificationBell({ className }: { className?: string }) {
  const pathname = usePathname();
  const [unreadCount, setUnreadCount] = useState(0);

  useEffect(() => {
    let active = true;

    async function fetchCount() {
      if (typeof document !== "undefined" && document.visibilityState === "hidden") return;
      try {
        const res = await fetch("/api/notifications/unread-count", {
          cache: "no-store",
        });
        if (!res.ok || !active) return;
        const data = (await res.json()) as { unreadCount?: number };
        if (active && typeof data.unreadCount === "number") {
          setUnreadCount(data.unreadCount);
        }
      } catch {
        // Silent — bell badge must never interrupt navigation
      }
    }

    void fetchCount();
    const timer = window.setInterval(() => {
      void fetchCount();
    }, 60_000);

    const onCustomRefresh = () => void fetchCount();
    const onVisibilityChange = () => {
      if (document.visibilityState === "visible") void fetchCount();
    };
    window.addEventListener("svc:notifications-updated", onCustomRefresh);
    document.addEventListener("visibilitychange", onVisibilityChange);

    return () => {
      active = false;
      window.clearInterval(timer);
      window.removeEventListener("svc:notifications-updated", onCustomRefresh);
      document.removeEventListener("visibilitychange", onVisibilityChange);
    };
  }, [pathname]);

  const badgeText = unreadCount > 99 ? "99+" : String(unreadCount);

  return (
    <Link
      href="/notifications"
      prefetch
      aria-label={unreadCount > 0 ? `Notifications (${unreadCount} unread)` : "Notifications"}
      className={cn(
        "relative inline-flex h-10 w-10 shrink-0 items-center justify-center rounded-xl border border-[#E2E8F0] bg-white text-[#0B1B5B] shadow-xs transition-all hover:border-[#0B1B5B]/35 hover:bg-[#F8FAFC] svc-focus",
        pathname.startsWith("/notifications") && "border-[#0B1B5B]/40 bg-[#EEF2FF]",
        className
      )}
    >
      <Bell className="h-[18px] w-[18px]" aria-hidden="true" />
      {unreadCount > 0 && (
        <span
          className="absolute -right-1 -top-1 flex min-h-[18px] min-w-[18px] items-center justify-center rounded-full bg-[#DC2626] px-1 text-[10px] font-extrabold leading-none text-white ring-2 ring-white tabular-nums"
          aria-hidden="true"
        >
          {badgeText}
        </span>
      )}
    </Link>
  );
}
