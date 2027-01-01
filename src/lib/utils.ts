import { clsx, type ClassValue } from "clsx";
import { twMerge } from "tailwind-merge";
import type { Locale } from "@/lib/types";

export function cn(...inputs: ClassValue[]) {
  return twMerge(clsx(inputs));
}

const INTL_LOCALE_MAP: Record<Locale, string> = {
  en: "en-IN",
  gu: "gu-IN",
  hi: "hi-IN",
};

export function formatCurrencyINR(amount: number, locale: Locale = "en"): string {
  return new Intl.NumberFormat(INTL_LOCALE_MAP[locale] ?? "en-IN", {
    style: "currency",
    currency: "INR",
    maximumFractionDigits: 0,
  }).format(amount);
}

export function formatNumber(value: number, locale: Locale = "en"): string {
  return new Intl.NumberFormat(INTL_LOCALE_MAP[locale] ?? "en-IN").format(value);
}

export function formatDate(
  dateInput: string | Date,
  locale: Locale = "en",
  options?: Intl.DateTimeFormatOptions
): string {
  const date = typeof dateInput === "string" ? new Date(dateInput) : dateInput;
  if (Number.isNaN(date.getTime())) return String(dateInput);
  return new Intl.DateTimeFormat(INTL_LOCALE_MAP[locale] ?? "en-IN", {
    day: "numeric",
    month: "short",
    year: "numeric",
    ...options,
  }).format(date);
}

export function getInitials(name: string): string {
  const parts = name.trim().split(/\s+/).filter(Boolean);
  if (parts.length === 0) return "SV";
  if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase();
  return (parts[0][0] + parts[parts.length - 1][0]).toUpperCase();
}

/**
 * Strips all non-digit characters (alphabets, spaces, special symbols) and caps length.
 * Used on phone number inputs across all panels so only digits can be entered.
 */
export function sanitizePhoneDigits(value: string, maxDigits = 10): string {
  return value.replace(/\D/g, "").slice(0, maxDigits);
}
