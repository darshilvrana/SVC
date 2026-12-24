import type { Locale, LocalizedText } from "@/lib/types";
import { en, type TranslationDictionary } from "./messages/en";
import { gu } from "./messages/gu";
import { hi } from "./messages/hi";

export type { TranslationDictionary };

const DICTIONARIES: Record<Locale, TranslationDictionary> = {
  en,
  gu,
  hi,
};

export function getDictionary(locale: Locale): TranslationDictionary {
  return DICTIONARIES[locale] ?? en;
}

export function pickLocalized(text: LocalizedText, locale: Locale): string {
  return text[locale] || text.en;
}

export const SUPPORTED_LOCALES: { code: Locale; label: string; nativeLabel: string }[] = [
  { code: "en", label: "English", nativeLabel: "English" },
  { code: "gu", label: "Gujarati", nativeLabel: "ગુજરાતી" },
  { code: "hi", label: "Hindi", nativeLabel: "हिन्दी" },
];
