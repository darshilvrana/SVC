"use client";

import React, { useEffect, useRef, useState } from "react";
import { Check, ChevronDown, Globe } from "lucide-react";
import { useI18n } from "@/components/providers/I18nProvider";
import { SUPPORTED_LOCALES } from "@/lib/i18n";
import type { Locale } from "@/lib/types";
import { cn } from "@/lib/utils";

const SCRIPT_BADGES: Record<Locale, string> = {
  en: "EN",
  gu: "ગુ",
  hi: "हि",
};

export function LanguageSelector({
  variant = "light",
  compact = false,
  className,
}: {
  variant?: "light" | "dark" | "pill";
  compact?: boolean;
  className?: string;
}) {
  const { locale, setLocale, t } = useI18n();
  const [open, setOpen] = useState(false);
  const [openUp, setOpenUp] = useState(false);
  const rootRef = useRef<HTMLDivElement>(null);

  const current = SUPPORTED_LOCALES.find((l) => l.code === locale) ?? SUPPORTED_LOCALES[0];

  useEffect(() => {
    if (!open) return;

    const handleClickOutside = (e: MouseEvent) => {
      if (rootRef.current && !rootRef.current.contains(e.target as Node)) {
        setOpen(false);
      }
    };
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") setOpen(false);
    };

    document.addEventListener("mousedown", handleClickOutside);
    document.addEventListener("keydown", handleKeyDown);
    return () => {
      document.removeEventListener("mousedown", handleClickOutside);
      document.removeEventListener("keydown", handleKeyDown);
    };
  }, [open]);

  function toggleOpen() {
    if (!open && rootRef.current) {
      const rect = rootRef.current.getBoundingClientRect();
      const spaceBelow = window.innerHeight - rect.bottom;
      setOpenUp(spaceBelow < 210);
    }
    setOpen((prev) => !prev);
  }

  function handleSelect(code: Locale) {
    setLocale(code);
    setOpen(false);
  }

  if (variant === "pill") {
    return (
      <div
        className={cn(
          "inline-flex items-center gap-1 rounded-full border border-[#E2E8F0] bg-white p-1 shadow-[0_2px_10px_-2px_rgba(11,27,91,0.08)]",
          className
        )}
        role="group"
        aria-label={t.languages.label}
      >
        {SUPPORTED_LOCALES.map((item) => {
          const active = locale === item.code;
          return (
            <button
              key={item.code}
              type="button"
              onClick={() => setLocale(item.code)}
              className={cn(
                "min-h-[34px] rounded-full px-3.5 text-xs font-semibold transition-all duration-200 cursor-pointer svc-focus",
                active
                  ? "bg-svc-gradient text-white shadow-[0_3px_10px_-2px_rgba(11,27,91,0.35)]"
                  : "text-[#475569] hover:bg-[#E0E7FF]/70 hover:text-[#0B1B5B]"
              )}
              aria-pressed={active}
            >
              {item.nativeLabel}
            </button>
          );
        })}
      </div>
    );
  }

  const isDark = variant === "dark";

  return (
    <div ref={rootRef} className={cn("relative inline-block", className)}>
      {/* Trigger Button */}
      <button
        type="button"
        onClick={toggleOpen}
        aria-haspopup="listbox"
        aria-expanded={open}
        aria-label={t.languages.label}
        className={cn(
          "group inline-flex min-h-[40px] items-center gap-2 rounded-xl border px-3 py-1.5 text-xs font-semibold transition-all duration-200 cursor-pointer svc-focus",
          isDark
            ? "border-white/20 bg-white/10 text-white hover:border-[#F4B400]/60 hover:bg-white/15 backdrop-blur-xs"
            : "border-[#E2E8F0] bg-white text-[#0B1B5B] shadow-[0_1px_3px_rgba(11,27,91,0.06)] hover:border-[#0B1B5B]/35 hover:shadow-[0_4px_12px_-3px_rgba(11,27,91,0.12)]",
          open &&
            (isDark
              ? "border-[#F4B400]/70 bg-white/15"
              : "border-[#0B1B5B]/40 ring-2 ring-[#E0E7FF]")
        )}
      >
        <span
          className={cn(
            "flex h-6 w-6 shrink-0 items-center justify-center rounded-lg transition-colors",
            isDark
              ? "bg-[#F4B400]/20 text-[#FDE68A]"
              : "bg-[#E0E7FF]/70 text-[#0B1B5B] group-hover:bg-[#E0E7FF]"
          )}
        >
          <Globe className="h-3.5 w-3.5" aria-hidden="true" />
        </span>

        <span className={cn("whitespace-nowrap", compact && "max-w-[78px] truncate")}>
          {current.nativeLabel}
        </span>

        <ChevronDown
          className={cn(
            "h-3.5 w-3.5 shrink-0 transition-transform duration-200 opacity-75",
            open && "rotate-180 opacity-100",
            isDark ? "text-[#FDE68A]" : "text-[#64748B]"
          )}
          aria-hidden="true"
        />
      </button>

      {/* Custom Dropdown Menu */}
      {open && (
        <div
          role="listbox"
          aria-label={t.languages.label}
          className={cn(
            "absolute right-0 z-50 w-52 overflow-hidden rounded-2xl border p-1.5 shadow-[0_14px_34px_-6px_rgba(11,27,91,0.22),0_4px_10px_-2px_rgba(11,27,91,0.08)] animate-svc-scale",
            openUp ? "bottom-full mb-2 origin-bottom-right" : "top-full mt-2 origin-top-right",
            isDark
              ? "border-white/15 bg-[#0B1B5B] text-white"
              : "border-[#E2E8F0] bg-white text-[#0F172A]"
          )}
        >
          <div
            className={cn(
              "px-2.5 pt-1.5 pb-1 text-[10px] font-bold uppercase tracking-wider",
              isDark ? "text-[#FDE68A]/80" : "text-[#64748B]"
            )}
          >
            {t.languages.label}
          </div>

          <div className="space-y-0.5">
            {SUPPORTED_LOCALES.map((item) => {
              const active = item.code === locale;
              return (
                <button
                  key={item.code}
                  type="button"
                  role="option"
                  aria-selected={active}
                  onClick={() => handleSelect(item.code)}
                  className={cn(
                    "flex w-full min-h-[42px] items-center justify-between gap-2.5 rounded-xl px-2.5 py-2 text-left transition-all duration-150 cursor-pointer svc-focus",
                    isDark
                      ? active
                        ? "bg-white/15 text-white"
                        : "text-[#E0E7FF] hover:bg-white/10"
                      : active
                      ? "bg-[#E0E7FF]/75 text-[#0B1B5B]"
                      : "text-[#334155] hover:bg-[#F8FAFC] hover:text-[#0B1B5B]"
                  )}
                >
                  <div className="flex items-center gap-2.5 min-w-0">
                    <span
                      className={cn(
                        "flex h-7 w-7 shrink-0 items-center justify-center rounded-lg text-[11px] font-bold",
                        active
                          ? "bg-[#F4B400] text-[#0B1B5B] shadow-xs"
                          : isDark
                          ? "bg-white/10 text-[#FDE68A]"
                          : "bg-[#F1F5F9] text-[#475569]"
                      )}
                    >
                      {SCRIPT_BADGES[item.code]}
                    </span>
                    <div className="min-w-0 leading-tight">
                      <p className="truncate text-xs font-bold">{item.nativeLabel}</p>
                      <p
                        className={cn(
                          "truncate text-[10px]",
                          isDark ? "text-[#CBD5E1]" : "text-[#64748B]"
                        )}
                      >
                        {item.label}
                      </p>
                    </div>
                  </div>

                  {active && (
                    <span
                      className={cn(
                        "flex h-5 w-5 shrink-0 items-center justify-center rounded-full",
                        isDark
                          ? "bg-[#F4B400] text-[#0B1B5B]"
                          : "bg-[#0B1B5B] text-[#F4B400]"
                      )}
                    >
                      <Check className="h-3 w-3 stroke-[3]" aria-hidden="true" />
                    </span>
                  )}
                </button>
              );
            })}
          </div>
        </div>
      )}
    </div>
  );
}
