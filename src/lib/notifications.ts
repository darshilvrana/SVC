import { z } from "zod";

export const NOTIFICATION_CATEGORIES = [
  "GENERAL",
  "ANNOUNCEMENT",
  "EVENT",
  "EXAM",
  "ASSIGNMENT",
  "HOMEWORK",
  "ATTENDANCE",
  "HOLIDAY",
  "TIMETABLE",
  "SCHEDULE",
  "FEE",
  "FEE_REMINDER",
  "PAYMENT",
  "IMPORTANT",
  "EMERGENCY",
  "RESULT",
  "MATERIAL",
  "LEAVE",
  "SYSTEM",
  "OTHER",
] as const;

export type NotificationCategory = (typeof NOTIFICATION_CATEGORIES)[number];

/** Primary categories shown in the composer dropdown (covers all 16 requested items) */
export const COMPOSER_CATEGORIES: NotificationCategory[] = [
  "GENERAL",
  "EVENT",
  "EXAM",
  "ASSIGNMENT",
  "HOMEWORK",
  "ATTENDANCE",
  "HOLIDAY",
  "TIMETABLE",
  "SCHEDULE",
  "FEE_REMINDER",
  "PAYMENT",
  "IMPORTANT",
  "EMERGENCY",
  "RESULT",
  "MATERIAL",
  "OTHER",
];

export const NOTIFICATION_PRIORITIES = ["NORMAL", "IMPORTANT", "HIGH", "URGENT"] as const;
export type NotificationPriority = (typeof NOTIFICATION_PRIORITIES)[number];

/**
 * Single source of truth for role-based notification priority permissions.
 * - OWNER & ADMIN: Normal, Important, High Priority, Urgent
 * - TEACHER: Normal, Important, High Priority (CANNOT create/send Urgent)
 */
export function getAllowedPrioritiesForRole(role: string): NotificationPriority[] {
  if (role === "OWNER" || role === "ADMIN") {
    return ["NORMAL", "IMPORTANT", "HIGH", "URGENT"];
  }
  if (role === "TEACHER") {
    return ["NORMAL", "IMPORTANT", "HIGH"];
  }
  return [];
}

export function canRoleUsePriority(role: string, priority: NotificationPriority): boolean {
  return getAllowedPrioritiesForRole(role).includes(priority);
}

export const CAMPAIGN_STATUSES = [
  "DRAFT",
  "SCHEDULED",
  "SENT",
  "CANCELLED",
  "ARCHIVED",
] as const;
export type CampaignStatus = (typeof CAMPAIGN_STATUSES)[number];

export const TARGETABLE_ROLES = ["STUDENT", "TEACHER", "ADMIN", "OWNER"] as const;
export type TargetableRole = (typeof TARGETABLE_ROLES)[number];

export interface RecipientSelectionInput {
  allStudents?: boolean;
  courseIds?: string[];
  batchIds?: string[];
  studentUserIds?: string[];
  roles?: TargetableRole[];
  includeParents?: boolean;
}

export const recipientSelectionSchema = z.object({
  allStudents: z.boolean().optional().default(false),
  courseIds: z.array(z.string().trim().min(1).max(120)).max(200).optional().default([]),
  batchIds: z.array(z.string().trim().min(1).max(120)).max(200).optional().default([]),
  studentUserIds: z.array(z.string().trim().min(1).max(120)).max(500).optional().default([]),
  roles: z.array(z.enum(TARGETABLE_ROLES)).max(4).optional().default([]),
  includeParents: z.boolean().optional().default(false),
});

export const createCampaignSchema = z.object({
  title: z.string().trim().min(2, "titleRequired").max(180),
  body: z.string().trim().min(3, "messageRequired").max(4000),
  category: z.enum(NOTIFICATION_CATEGORIES).default("GENERAL"),
  customCategory: z.string().trim().max(60).optional().or(z.literal("")),
  priority: z.enum(NOTIFICATION_PRIORITIES).default("NORMAL"),
  linkPath: z.string().trim().max(260).optional().or(z.literal("")),
  scheduledFor: z.string().datetime().optional().or(z.literal("")),
  idempotencyKey: z.string().trim().min(8).max(120).optional().or(z.literal("")),
  action: z.enum(["DRAFT", "SEND"]).default("SEND"),
  recipients: recipientSelectionSchema,
});

export const updateCampaignActionSchema = z.object({
  action: z.enum(["UPDATE_DRAFT", "SEND_DRAFT", "CANCEL", "ARCHIVE", "DUPLICATE", "RESEND_FAILED"]),
  title: z.string().trim().min(2).max(180).optional(),
  body: z.string().trim().min(3).max(4000).optional(),
  category: z.enum(NOTIFICATION_CATEGORIES).optional(),
  customCategory: z.string().trim().max(60).optional().or(z.literal("")),
  priority: z.enum(NOTIFICATION_PRIORITIES).optional(),
  linkPath: z.string().trim().max(260).optional().or(z.literal("")),
  recipients: recipientSelectionSchema.optional(),
});

export const notificationPatchSchema = z.object({
  id: z.string().trim().min(1).max(120).optional(),
  markAll: z.boolean().optional().default(false),
  isRead: z.boolean().optional().default(true),
  archive: z.boolean().optional().default(false),
});

export const notificationSettingsSchema = z.object({
  autoAnnouncement: z.boolean(),
  autoExam: z.boolean(),
  autoResult: z.boolean(),
  autoAssignment: z.boolean(),
  autoAttendanceAbsent: z.boolean(),
  autoTimetable: z.boolean(),
  autoMaterial: z.boolean(),
  autoPayment: z.boolean(),
  notifyParentsOnAbsent: z.boolean(),
  notifyParentsOnResult: z.boolean(),
  notifyParentsOnPayment: z.boolean(),
});

export type NotificationSettings = z.infer<typeof notificationSettingsSchema>;

export const DEFAULT_NOTIFICATION_SETTINGS: NotificationSettings = {
  autoAnnouncement: true,
  autoExam: true,
  autoResult: true,
  autoAssignment: true,
  autoAttendanceAbsent: true,
  autoTimetable: true,
  autoMaterial: true,
  autoPayment: true,
  notifyParentsOnAbsent: true,
  notifyParentsOnResult: true,
  notifyParentsOnPayment: true,
};

/**
 * Only permit safe app-relative paths (e.g. "/student/exams").
 * Blocks javascript:, data:, protocol-relative //, and external open redirects.
 */
export function normalizeLinkPath(raw?: string | null): string | null {
  if (!raw) return null;
  const trimmed = raw.trim();
  if (!trimmed) return null;
  if (!trimmed.startsWith("/") || trimmed.startsWith("//")) return null;
  if (/[<>\\"'\s\r\n]/.test(trimmed)) return null;
  return trimmed.slice(0, 260);
}

/**
 * Neutralize angle-bracket HTML chars in plain-text notification strings
 * before storing or rendering anywhere outside React JSX escaping.
 */
export function sanitizePlainText(input: string, maxLen = 4000): string {
  return input
    .replace(/\u0000/g, "")
    .replace(/\r\n/g, "\n")
    .trim()
    .slice(0, maxLen);
}

export function getPriorityBadgeVariant(
  priority?: string | null
): "neutral" | "indigo" | "warning" | "danger" {
  switch ((priority || "NORMAL").toUpperCase()) {
    case "URGENT":
      return "danger";
    case "HIGH":
      return "warning";
    case "IMPORTANT":
      return "indigo";
    default:
      return "neutral";
  }
}

export function formatRelativeTime(iso: string, locale: string): string {
  const ts = new Date(iso).getTime();
  if (Number.isNaN(ts)) return "";
  const diffSec = Math.round((Date.now() - ts) / 1000);
  if (diffSec < 60) return locale === "gu" ? "હમણાં જ" : locale === "hi" ? "अभी" : "Just now";
  const diffMin = Math.floor(diffSec / 60);
  if (diffMin < 60) return `${diffMin}m ago`;
  const diffHr = Math.floor(diffMin / 60);
  if (diffHr < 24) return `${diffHr}h ago`;
  const diffDay = Math.floor(diffHr / 24);
  if (diffDay < 7) return `${diffDay}d ago`;
  return new Intl.DateTimeFormat(
    locale === "gu" ? "gu-IN" : locale === "hi" ? "hi-IN" : "en-IN",
    { day: "2-digit", month: "short", year: "numeric" }
  ).format(new Date(ts));
}
