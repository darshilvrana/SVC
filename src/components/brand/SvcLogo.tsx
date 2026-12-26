"use client";

import React from "react";
import { cn } from "@/lib/utils";
import { useI18n } from "@/components/providers/I18nProvider";

export function SvcMark({
  className,
  size = 40,
}: {
  className?: string;
  size?: number;
}) {
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 128 128"
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
      className={cn("shrink-0", className)}
      aria-hidden="true"
    >
      <defs>
        <linearGradient id="svcMarkBg" x1="0" y1="0" x2="128" y2="128" gradientUnits="userSpaceOnUse">
          <stop offset="0%" stopColor="#0B1B5B" />
          <stop offset="65%" stopColor="#132A7A" />
          <stop offset="100%" stopColor="#1E3A8A" />
        </linearGradient>
        <linearGradient id="svcMarkGold" x1="32" y1="16" x2="96" y2="96" gradientUnits="userSpaceOnUse">
          <stop offset="0%" stopColor="#FFD54F" />
          <stop offset="55%" stopColor="#F4B400" />
          <stop offset="100%" stopColor="#D99B00" />
        </linearGradient>
      </defs>
      <rect width="128" height="128" rx="28" fill="url(#svcMarkBg)" />
      <rect
        x="4"
        y="4"
        width="120"
        height="120"
        rx="24"
        stroke="url(#svcMarkGold)"
        strokeWidth="2.5"
        strokeOpacity="0.45"
      />
      <path
        d="M64 16L68.8 29.2L82 34L68.8 38.8L64 52L59.2 38.8L46 34L59.2 29.2L64 16Z"
        fill="url(#svcMarkGold)"
      />
      <circle cx="64" cy="34" r="3" fill="#FFFBEB" />
      <path
        d="M36 52C44 43 53.5 39 64 39C74.5 39 84 43 92 52"
        stroke="#F4B400"
        strokeWidth="2.2"
        strokeLinecap="round"
        strokeOpacity="0.6"
      />
      <path
        d="M64 60C55 54 41 53 26 57V94C41 90 54 91.5 64 98V60Z"
        fill="#F8FAFC"
      />
      <path
        d="M64 60C73 54 87 53 102 57V94C87 90 74 91.5 64 98V60Z"
        fill="#FFFFFF"
      />
      <path
        d="M22 97C39 92 52 94 64 102C76 94 89 92 106 97"
        stroke="url(#svcMarkGold)"
        strokeWidth="5"
        strokeLinecap="round"
      />
      <path d="M64 60V100" stroke="#0B1B5B" strokeWidth="2.5" strokeOpacity="0.22" />
      <path d="M35 67C43 65 51 65.5 57 68" stroke="#0B1B5B" strokeWidth="2.2" strokeLinecap="round" strokeOpacity="0.2" />
      <path d="M35 76C43 74 51 74.5 57 77" stroke="#0B1B5B" strokeWidth="2.2" strokeLinecap="round" strokeOpacity="0.2" />
      <path d="M93 67C85 65 77 65.5 71 68" stroke="#8B5CF6" strokeWidth="2.2" strokeLinecap="round" strokeOpacity="0.3" />
      <path d="M93 76C85 74 77 74.5 71 77" stroke="#8B5CF6" strokeWidth="2.2" strokeLinecap="round" strokeOpacity="0.3" />
    </svg>
  );
}

export function SvcLogo({
  variant = "dark",
  compact = false,
  layout = "inline",
  showTagline = true,
  className,
}: {
  variant?: "dark" | "light";
  compact?: boolean;
  layout?: "inline" | "sidebar";
  showTagline?: boolean;
  className?: string;
}) {
  const { t } = useI18n();
  const isLight = variant === "light";
  const isSidebar = layout === "sidebar";

  return (
    <div className={cn("inline-flex min-w-0 items-center gap-3 text-left select-none", className)}>
      <SvcMark size={compact ? 36 : isSidebar ? 38 : 42} />
      {!compact && (
        <div className="min-w-0 leading-tight">
          <div
            className={cn(
              "font-bold tracking-tight truncate",
              isSidebar ? "text-base" : "text-sm sm:text-base",
              isLight ? "text-white" : "text-[#0B1B5B]"
            )}
          >
            {t.brand.shortName}
            {!isSidebar && (
              <span className="ml-1.5 font-medium opacity-80 hidden sm:inline">
                • {t.brand.name}
              </span>
            )}
          </div>
          {showTagline && (
            <div
              className={cn(
                "truncate text-[11px] font-medium tracking-wide",
                isLight ? "text-[#FDE68A]" : "text-[#64748B]"
              )}
            >
              {t.brand.tagline}
            </div>
          )}
        </div>
      )}
    </div>
  );
}
