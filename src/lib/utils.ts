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

/**
 * Sanitizes percentage inputs to 0–100 with at most 2 decimal places (e.g. 85.50).
 * Rejects letters, negative signs, exponents, special characters, values > 100,
 * and digits beyond the second decimal place.
 */
export function sanitizePercentageInput(raw: string): string {
  if (!raw) return "";
  // Keep only digits and decimal point
  let cleaned = raw.replace(/[^0-9.]/g, "");
  if (!cleaned) return "";

  // Allow at most one decimal point
  const firstDot = cleaned.indexOf(".");
  let intPart = firstDot === -1 ? cleaned : cleaned.slice(0, firstDot);
  let decPart = firstDot === -1 ? "" : cleaned.slice(firstDot + 1).replace(/\./g, "");

  // Cap decimal part to 2 digits
  decPart = decPart.slice(0, 2);

  // Normalize leading zeros while preserving "0" and "0.xx"
  if (intPart.length > 1) {
    intPart = intPart.replace(/^0+/, "") || "0";
  } else if (intPart === "" && firstDot !== -1) {
    intPart = "0";
  }

  const intNum = Number(intPart);
  if (!Number.isFinite(intNum)) return "";

  // Enforce 0–100 ceiling
  if (intNum > 100) {
    return "100";
  }
  if (intNum === 100) {
    if (firstDot !== -1) {
      // Allow 100, 100., 100.0, 100.00 only
      return `100.${"0".repeat(decPart.length)}`;
    }
    return "100";
  }

  return firstDot !== -1 ? `${intPart}.${decPart}` : intPart;
}
