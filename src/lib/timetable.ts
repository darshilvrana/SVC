import type { Locale } from "@/lib/types";

export type TimetableSessionType =
  | "MORNING"
  | "AFTERNOON"
  | "EVENING"
  | "WEEKEND"
  | "EXAM"
  | "GENERAL";

export interface TimetableEntry {
  id: string;
  course_id: string;
  batch_id: string | null;
  subject_id: string | null;
  weekday: number; // 1=Mon .. 6=Sat, 7=Sun
  start_time: string | null;
  end_time: string | null;
  teacher_name: string | null;
  teacher_user_id: string | null;
  room: string | null;
  is_published: number;
  is_active: boolean;
  session_type: TimetableSessionType;
  academic_year: string;
  display_label_en: string | null;
  display_label_gu: string | null;
  display_label_hi: string | null;
  original_label_gu: string | null;
  printed_time_note: string | null;
  needs_verification: boolean;
  verification_note: string | null;
  notes: string | null;
  subject_en: string | null;
  subject_gu: string | null;
  subject_hi: string | null;
  course_en: string;
  course_code?: string;
  batch_name: string | null;
}

export interface TimetableSessionWindow {
  id: string;
  course_id: string;
  academic_year: string;
  session_type: "MORNING" | "AFTERNOON" | "EVENING" | "WEEKEND";
  day_scope: "MON_THU" | "MON_FRI" | "MON_SAT" | "ALL_DAYS" | "SATURDAY" | "SUNDAY";
  start_time: string;
  end_time: string;
  source_label_gu: string | null;
  needs_verification: boolean;
  verification_note: string | null;
}

export const WEEKDAY_NUMBERS = [1, 2, 3, 4, 5, 6, 7] as const;

export const DAY_LABELS: Record<Locale, Record<number, { short: string; full: string }>> = {
  en: {
    1: { short: "Mon", full: "Monday" },
    2: { short: "Tue", full: "Tuesday" },
    3: { short: "Wed", full: "Wednesday" },
    4: { short: "Thu", full: "Thursday" },
    5: { short: "Fri", full: "Friday" },
    6: { short: "Sat", full: "Saturday" },
    7: { short: "Sun", full: "Sunday" },
  },
  gu: {
    1: { short: "સોમ", full: "સોમવાર" },
    2: { short: "મંગળ", full: "મંગળવાર" },
    3: { short: "બુધ", full: "બુધવાર" },
    4: { short: "ગુરુ", full: "ગુરુવાર" },
    5: { short: "શુક્ર", full: "શુક્રવાર" },
    6: { short: "શનિ", full: "શનિવાર" },
    7: { short: "રવિ", full: "રવિવાર" },
  },
  hi: {
    1: { short: "सोम", full: "सोमवार" },
    2: { short: "मंगल", full: "मंगलवार" },
    3: { short: "बुध", full: "बुधवार" },
    4: { short: "गुरु", full: "गुरुवार" },
    5: { short: "शुक्र", full: "शुक्रवार" },
    6: { short: "शनि", full: "शनिवार" },
    7: { short: "रवि", full: "रविवार" },
  },
};

export const SESSION_LABELS: Record<Locale, Record<TimetableSessionType, string>> = {
  en: {
    MORNING: "Morning",
    AFTERNOON: "Afternoon",
    EVENING: "Evening",
    WEEKEND: "Weekend",
    EXAM: "Exam",
    GENERAL: "Regular",
  },
  gu: {
    MORNING: "સવાર",
    AFTERNOON: "બપોર",
    EVENING: "સાંજ",
    WEEKEND: "સપ્તાહાંત",
    EXAM: "પરીક્ષા",
    GENERAL: "નિયમિત",
  },
  hi: {
    MORNING: "सुबह",
    AFTERNOON: "दोपहर",
    EVENING: "शाम",
    WEEKEND: "सप्ताहांत",
    EXAM: "परीक्षा",
    GENERAL: "नियमित",
  },
};

export function getTodayWeekday(): number {
  const jsDay = new Date().getDay(); // 0=Sun, 1=Mon..6=Sat
  return jsDay === 0 ? 7 : jsDay;
}

export function getTomorrowWeekday(): number {
  const today = getTodayWeekday();
  return today === 7 ? 1 : today + 1;
}

export function getTimetableSubjectLabel(
  entry: Pick<
    TimetableEntry,
    | "display_label_en"
    | "display_label_gu"
    | "display_label_hi"
    | "original_label_gu"
    | "subject_en"
    | "subject_gu"
    | "subject_hi"
  >,
  locale: Locale
): string {
  if (locale === "gu") {
    return (
      entry.display_label_gu ||
      entry.original_label_gu ||
      entry.subject_gu ||
      entry.display_label_en ||
      entry.subject_en ||
      "—"
    );
  }
  if (locale === "hi") {
    return (
      entry.display_label_hi ||
      entry.subject_hi ||
      entry.display_label_en ||
      entry.subject_en ||
      entry.original_label_gu ||
      "—"
    );
  }
  return (
    entry.display_label_en ||
    entry.subject_en ||
    entry.original_label_gu ||
    "—"
  );
}

export function formatTime12h(time24: string | null): string {
  if (!time24 || !/^\d{2}:\d{2}$/.test(time24)) return "";
  const [hhStr, mm] = time24.split(":");
  const hh = Number(hhStr);
  const period = hh >= 12 ? "PM" : "AM";
  const h12 = hh % 12 === 0 ? 12 : hh % 12;
  return `${h12}:${mm} ${period}`;
}

export function formatTimeRange(
  start: string | null,
  end: string | null,
  fallbackText: string
): string {
  if (!start || !end) return fallbackText;
  return `${formatTime12h(start)} – ${formatTime12h(end)}`;
}

export function getSessionBadgeVariant(
  session: TimetableSessionType
): "indigo" | "gold" | "purple" | "success" | "warning" | "neutral" {
  switch (session) {
    case "MORNING":
      return "gold";
    case "AFTERNOON":
      return "indigo";
    case "EVENING":
      return "purple";
    case "WEEKEND":
      return "success";
    case "EXAM":
      return "warning";
    default:
      return "neutral";
  }
}

export function isSchoolStd1To7(courseCode?: string | null, courseId?: string | null): boolean {
  const target = (courseCode || courseId || "").toUpperCase();
  return /^COURSE-STD-[1-7]$|^STD-[1-7]$/.test(target);
}

export function isSchoolStd8To12(courseCode?: string | null, courseId?: string | null): boolean {
  const target = (courseCode || courseId || "").toUpperCase();
  return /^COURSE-STD-(8|9|10|11|12)$|^STD-(8|9|10|11|12)$/.test(target);
}
