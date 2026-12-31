import type { NotificationPriority } from "@/lib/notifications";

/**
 * Phase 6B strict role scope:
 * Native Android FCM push notifications are permitted ONLY for
 * STUDENT, TEACHER, ADMIN, and OWNER. PARENT and all other roles are excluded.
 */
export const PUSH_ALLOWED_ROLES = ["STUDENT", "TEACHER", "ADMIN", "OWNER"] as const;
export type PushAllowedRole = (typeof PUSH_ALLOWED_ROLES)[number];

export function isPushAllowedRole(role?: string | null): role is PushAllowedRole {
  return (
    role === "STUDENT" ||
    role === "TEACHER" ||
    role === "ADMIN" ||
    role === "OWNER"
  );
}

export interface AndroidPushChannelSpec {
  id: string;
  name: string;
  description: string;
  importance: 3 | 4 | 5;
  sound: "default" | undefined;
  vibration: boolean;
  lights: boolean;
  fcmPriority: "NORMAL" | "HIGH";
}

/**
 * Maps existing SVC notification priorities to Android notification channels.
 * Respects Android 8+ channel behavior and user-controlled OS notification settings.
 */
export const SVC_ANDROID_CHANNELS: Record<NotificationPriority, AndroidPushChannelSpec> = {
  NORMAL: {
    id: "svc_normal",
    name: "General Updates",
    description: "Announcements, study materials, schedules, and general notices.",
    importance: 3,
    sound: "default",
    vibration: false,
    lights: false,
    fcmPriority: "NORMAL",
  },
  IMPORTANT: {
    id: "svc_important",
    name: "Important Notices",
    description: "Exams, results, assignments, and important academic updates.",
    importance: 3,
    sound: "default",
    vibration: true,
    lights: true,
    fcmPriority: "NORMAL",
  },
  HIGH: {
    id: "svc_high",
    name: "High Priority Alerts",
    description: "Absence alerts, urgent timetable changes, and high-priority notices.",
    importance: 4,
    sound: "default",
    vibration: true,
    lights: true,
    fcmPriority: "HIGH",
  },
  URGENT: {
    id: "svc_urgent",
    name: "Urgent Institute Alerts",
    description: "Critical emergency and urgent notices from Admin/Owner.",
    importance: 4,
    sound: "default",
    vibration: true,
    lights: true,
    fcmPriority: "HIGH",
  },
};

export const ALL_ANDROID_CHANNELS: AndroidPushChannelSpec[] = [
  SVC_ANDROID_CHANNELS.NORMAL,
  SVC_ANDROID_CHANNELS.IMPORTANT,
  SVC_ANDROID_CHANNELS.HIGH,
  SVC_ANDROID_CHANNELS.URGENT,
];

export function getChannelForPriority(priority?: string | null): AndroidPushChannelSpec {
  switch ((priority || "NORMAL").toUpperCase()) {
    case "URGENT":
      return SVC_ANDROID_CHANNELS.URGENT;
    case "HIGH":
      return SVC_ANDROID_CHANNELS.HIGH;
    case "IMPORTANT":
      return SVC_ANDROID_CHANNELS.IMPORTANT;
    default:
      return SVC_ANDROID_CHANNELS.NORMAL;
  }
}

/**
 * Only permit safe app-relative deep links (e.g. "/notifications", "/student/exams").
 * Blocks external origins, javascript:, data:, and protocol-relative // URLs.
 */
export function sanitizeDeepLinkPath(raw?: string | null): string {
  if (!raw) return "/notifications";
  const trimmed = raw.trim();
  if (!trimmed.startsWith("/") || trimmed.startsWith("//")) return "/notifications";
  if (/[<>\\"'\s\r\n]/.test(trimmed)) return "/notifications";
  return trimmed.slice(0, 220);
}

/**
 * Validates an optional post-login `next` destination (e.g. from a notification tap)
 * against open-redirect attacks AND role-based portal boundaries.
 * Returns null if missing or unauthorized for the authenticated user's role.
 */
export function resolveSafePostLoginRedirect(
  rawNext: string | null | undefined,
  userRole: string
): string | null {
  if (!rawNext) return null;
  const trimmed = rawNext.trim();
  if (!trimmed.startsWith("/") || trimmed.startsWith("//")) return null;
  if (/[<>\\"'\s\r\n]/.test(trimmed)) return null;
  if (trimmed === "/login" || trimmed.startsWith("/login?")) return null;

  const pathOnly = trimmed.split("?")[0]?.split("#")[0] || "/";
  if (pathOnly === "/notifications" || pathOnly.startsWith("/notifications/")) {
    return trimmed.slice(0, 220);
  }
  if (pathOnly === "/admin" || pathOnly.startsWith("/admin/")) {
    return userRole === "ADMIN" || userRole === "OWNER" ? trimmed.slice(0, 220) : null;
  }
  if (pathOnly === "/teacher" || pathOnly.startsWith("/teacher/")) {
    return userRole === "TEACHER" || userRole === "ADMIN" || userRole === "OWNER"
      ? trimmed.slice(0, 220)
      : null;
  }
  if (pathOnly === "/student" || pathOnly.startsWith("/student/")) {
    return userRole === "STUDENT" || userRole === "ADMIN" || userRole === "OWNER"
      ? trimmed.slice(0, 220)
      : null;
  }
  if (pathOnly === "/parent" || pathOnly.startsWith("/parent/")) {
    return userRole === "PARENT" || userRole === "ADMIN" || userRole === "OWNER"
      ? trimmed.slice(0, 220)
      : null;
  }
  return null;
}

/**
 * Privacy-safe minimal lockscreen push payload.
 * Never includes sensitive financial amounts, marks, phone numbers, emails,
 * credentials, or detailed personal data inside the FCM payload.
 */
export function buildSafePushContent(input: {
  category: string;
  priority: NotificationPriority;
  title: string;
  linkPath?: string | null;
}): { title: string; body: string; linkPath: string } {
  const cat = (input.category || "GENERAL").toUpperCase();
  const safeLink = sanitizeDeepLinkPath(input.linkPath);

  // Strip currency figures or long details for financial/result categories on lockscreen
  switch (cat) {
    case "PAYMENT":
      return {
        title: "SVC • Payment Update",
        body: "A fee payment update is available. Open SVC to view details.",
        linkPath: safeLink,
      };
    case "FEE":
    case "FEE_REMINDER":
      return {
        title: "SVC • Fee Notice",
        body: "You have a new fee notice. Open SVC to view your account.",
        linkPath: safeLink,
      };
    case "RESULT":
      return {
        title: "SVC • Result Published",
        body: "New examination results are available. Open SVC to view.",
        linkPath: safeLink,
      };
    case "ATTENDANCE":
      return {
        title: "SVC • Attendance Alert",
        body: "Your attendance record was updated. Open SVC to check.",
        linkPath: safeLink,
      };
    case "EXAM":
      return {
        title: "SVC • Examination Update",
        body: "Check SVC for upcoming examination details.",
        linkPath: safeLink,
      };
    case "ASSIGNMENT":
    case "HOMEWORK":
      return {
        title: "SVC • New Assignment",
        body: "A new assignment update is available. Open SVC to view.",
        linkPath: safeLink,
      };
    case "TIMETABLE":
    case "SCHEDULE":
      return {
        title: "SVC • Schedule Updated",
        body: "Your class timetable or schedule has been updated. Open SVC.",
        linkPath: safeLink,
      };
    case "MATERIAL":
      return {
        title: "SVC • New Study Material",
        body: "New study material has been uploaded. Open SVC to access.",
        linkPath: safeLink,
      };
    case "EMERGENCY":
      return {
        title: "SVC • Urgent Notice",
        body: "An urgent notice requires your attention. Open SVC now.",
        linkPath: safeLink,
      };
    default: {
      // Safe concise title only (strip digits-heavy financial strings)
      const cleanedTitle = input.title
        .replace(/Rs\.?\s*[\d,]+(?:\.\d+)?/gi, "")
        .replace(/₹\s*[\d,]+(?:\.\d+)?/g, "")
        .replace(/\s+/g, " ")
        .trim()
        .slice(0, 80);
      return {
        title: cleanedTitle ? `SVC • ${cleanedTitle}` : "SVC • New Notification",
        body: "Open the SVC app to view the full notification.",
        linkPath: safeLink,
      };
    }
  }
}
