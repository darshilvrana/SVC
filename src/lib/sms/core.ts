import { z } from "zod";

/**
 * Phase 12: Provider-Independent SMS Infrastructure Core (Simulation-Only).
 *
 * - Zero paid SMS SDKs.
 * - Zero external HTTP/gateway calls.
 * - Messages ALWAYS complete as `SIMULATED` (never `SENT` or `DELIVERED`).
 * - Pure helpers are safe to import in both server and client UI code
 *   (no Node secrets, no DB access).
 */

export const SMS_STATUSES = [
  "QUEUED",
  "PROCESSING",
  "SIMULATED",
  "SENT",
  "DELIVERED",
  "FAILED",
  "CANCELLED",
  "SKIPPED",
] as const;
export type SmsStatus = (typeof SMS_STATUSES)[number];

export const SMS_CATEGORIES = [
  "FEE_REMINDER",
  "GENERAL",
  "EXAM",
  "ATTENDANCE",
  "HOLIDAY",
  "OTHER",
] as const;
export type SmsCategory = (typeof SMS_CATEGORIES)[number];

export const SMS_LOCALES = ["en", "gu", "hi"] as const;
export type SmsLocale = (typeof SMS_LOCALES)[number];

export const ALLOWED_SMS_PLACEHOLDERS = [
  "student_name",
  "amount",
  "message",
  "month",
  "school_name",
  "due_date",
] as const;

export const smsSettingsUpdateSchema = z.object({
  smsEnabled: z.boolean(),
  processingPaused: z.boolean(),
  monthlyReminderEnabled: z.boolean(),
  estimatedRateInr: z.coerce.number().finite().min(0).max(100),
  maxRetries: z.coerce.number().int().min(0).max(10),
});

export const smsTemplateCreateSchema = z.object({
  code: z
    .string()
    .trim()
    .min(3)
    .max(48)
    .regex(/^[A-Z0-9_]+$/),
  name: z.string().trim().min(2).max(100),
  category: z.enum(SMS_CATEGORIES),
  locale: z.enum(SMS_LOCALES).default("en"),
  body: z.string().trim().min(5).max(800),
  isActive: z.boolean().optional().default(true),
});

export const smsTemplateUpdateSchema = z.object({
  id: z.string().trim().min(1).max(120),
  name: z.string().trim().min(2).max(100).optional(),
  category: z.enum(SMS_CATEGORIES).optional(),
  locale: z.enum(SMS_LOCALES).optional(),
  body: z.string().trim().min(5).max(800).optional(),
  isActive: z.boolean().optional(),
});

export const smsQueueActionSchema = z.object({
  action: z.enum(["PROCESS_BATCH", "RETRY", "CANCEL", "PAUSE", "RESUME"]),
  messageId: z.string().trim().min(1).max(120).optional(),
  limit: z.coerce.number().int().min(1).max(100).optional().default(25),
});

export const smsFeeReminderRequestSchema = z.object({
  mode: z.enum(["preview", "prepare"]),
  periodKey: z
    .string()
    .trim()
    .regex(/^\d{4}-(0[1-9]|1[0-2])$/)
    .optional(),
  locale: z.enum(SMS_LOCALES).optional().default("en"),
  templateId: z.string().trim().max(120).optional(),
});

/* ---------- Provider Adapter Contract ---------- */

export interface SmsSendRequest {
  messageId: string;
  phoneE164: string;
  body: string;
  category: SmsCategory;
  locale: SmsLocale;
}

export interface SmsSendResult {
  ok: boolean;
  status: "SIMULATED" | "FAILED" | "SKIPPED";
  providerKey: string;
  providerMessageId?: string | null;
  errorCode?: string | null;
  errorMessage?: string | null;
}

export interface SmsProviderAdapter {
  readonly providerKey: string;
  readonly isLiveConfigured: boolean;
  send(request: SmsSendRequest): Promise<SmsSendResult>;
}

/**
 * Simulation-only provider adapter.
 * Performs NO network requests, sends NO real SMS, incurs ZERO cost.
 */
export const simulationSmsProvider: SmsProviderAdapter = {
  providerKey: "NOT_CONFIGURED",
  isLiveConfigured: false,
  async send(request: SmsSendRequest): Promise<SmsSendResult> {
    if (!request.phoneE164 || !/^\+91[6-9]\d{9}$/.test(request.phoneE164)) {
      return {
        ok: false,
        status: "FAILED",
        providerKey: "NOT_CONFIGURED",
        errorCode: "INVALID_MOBILE_NUMBER",
        errorMessage: "Destination is not a valid Indian mobile number.",
      };
    }
    if (!request.body || !request.body.trim()) {
      return {
        ok: false,
        status: "FAILED",
        providerKey: "NOT_CONFIGURED",
        errorCode: "EMPTY_MESSAGE_BODY",
        errorMessage: "Message body is empty.",
      };
    }
    return {
      ok: true,
      status: "SIMULATED",
      providerKey: "NOT_CONFIGURED",
      providerMessageId: `SIM-${request.messageId.slice(0, 8)}-${Date.now().toString(36).toUpperCase()}`,
    };
  },
};

export function getActiveSmsProvider(): SmsProviderAdapter {
  // Phase 12 hard safety lock: always returns simulation-only adapter.
  return simulationSmsProvider;
}

/* ---------- Indian Mobile Number Validation & Masking ---------- */

export function normalizeIndianMobile(raw: string | null | undefined): string | null {
  if (!raw) return null;
  const digits = raw.replace(/[^\d]/g, "");
  let national = "";
  if (digits.length === 10) {
    national = digits;
  } else if (digits.length === 11 && digits.startsWith("0")) {
    national = digits.slice(1);
  } else if (digits.length === 12 && digits.startsWith("91")) {
    national = digits.slice(2);
  } else {
    return null;
  }
  if (!/^[6-9]\d{9}$/.test(national)) return null;
  return `+91${national}`;
}

export function maskMobileNumber(phoneE164OrRaw: string | null | undefined): string {
  const normalized = normalizeIndianMobile(phoneE164OrRaw);
  if (!normalized) return "Invalid / Missing";
  const last4 = normalized.slice(-4);
  return `+91 ******${last4}`;
}

/* ---------- Template Validation & Rendering ---------- */

const PLACEHOLDER_RE = /\{\{\s*([a-zA-Z0-9_]+)\s*\}\}/g;

export function extractTemplatePlaceholders(body: string): string[] {
  const found = new Set<string>();
  for (const match of body.matchAll(PLACEHOLDER_RE)) {
    if (match[1]) found.add(match[1]);
  }
  return Array.from(found);
}

export function validateTemplatePlaceholders(body: string): {
  valid: boolean;
  placeholders: string[];
  invalidPlaceholders: string[];
} {
  const placeholders = extractTemplatePlaceholders(body);
  const allowed = new Set<string>(ALLOWED_SMS_PLACEHOLDERS);
  const invalidPlaceholders = placeholders.filter((p) => !allowed.has(p));

  // Check for unbalanced braces like "{student_name" or "student_name}}"
  const stripped = body.replace(PLACEHOLDER_RE, "");
  const hasUnbalanced = stripped.includes("{{") || stripped.includes("}}");

  return {
    valid: invalidPlaceholders.length === 0 && !hasUnbalanced,
    placeholders,
    invalidPlaceholders: hasUnbalanced
      ? [...invalidPlaceholders, "UNBALANCED_BRACES"]
      : invalidPlaceholders,
  };
}

export function renderSmsTemplate(
  body: string,
  values: Partial<Record<(typeof ALLOWED_SMS_PLACEHOLDERS)[number], string | number | null | undefined>>
): string {
  return body
    .replace(PLACEHOLDER_RE, (_full, key: string) => {
      const val = values[key as (typeof ALLOWED_SMS_PLACEHOLDERS)[number]];
      return val !== undefined && val !== null ? String(val).trim() : "";
    })
    .replace(/\u0000/g, "")
    .replace(/[ \t]+/g, " ")
    .trim();
}

/* ---------- SMS Segmentation & Cost Estimation ---------- */

// Standard GSM-7 basic + extension characters check (conservative: any non-ASCII -> UCS-2)
const GSM7_RE = /^[@£$¥èéùìòÇ\nØø\rÅåΔ_ΦΓΛΩΠΨΣΘΞÆæßÉ !"#¤%&'()*+,\-./0-9:;<=>?¡A-ZÄÖÑÜ§¿a-zäöñüà^{}\\[~\]|€]*$/;

export interface SmsSegmentInfo {
  encoding: "GSM-7" | "UCS-2";
  charCount: number;
  segmentCount: number;
  perSegmentLimit: number;
}

export function calculateSmsSegments(message: string): SmsSegmentInfo {
  const text = (message || "").replace(/\r\n/g, "\n");
  const charCount = text.length;
  const isGsm7 = GSM7_RE.test(text);
  const encoding: "GSM-7" | "UCS-2" = isGsm7 ? "GSM-7" : "UCS-2";

  if (charCount === 0) {
    return { encoding, charCount: 0, segmentCount: 1, perSegmentLimit: isGsm7 ? 160 : 70 };
  }

  const singleLimit = isGsm7 ? 160 : 70;
  const concatLimit = isGsm7 ? 153 : 67;
  const segmentCount = charCount <= singleLimit ? 1 : Math.ceil(charCount / concatLimit);

  return {
    encoding,
    charCount,
    segmentCount,
    perSegmentLimit: segmentCount === 1 ? singleLimit : concatLimit,
  };
}

export function estimateSmsCostInr(
  segmentCount: number,
  ratePerSegmentInr: number
): number {
  const safeSegments = Math.max(0, Math.round(segmentCount));
  const safeRate = Math.max(0, Number.isFinite(ratePerSegmentInr) ? ratePerSegmentInr : 0);
  return Math.round(safeSegments * safeRate * 10000) / 10000;
}

/**
 * Exponential backoff with bounded jitter for transient queue retries.
 */
export function computeRetryDelaySeconds(attemptNumber: number, randomFn = Math.random): number {
  const clampedAttempt = Math.max(1, Math.min(attemptNumber, 8));
  const base = 30 * Math.pow(2, clampedAttempt - 1); // 30s, 60s, 120s, 240s...
  const jitter = Math.floor(randomFn() * 15);
  return Math.min(base + jitter, 3600);
}

export function currentMonthPeriodKey(date = new Date()): string {
  const year = date.getUTCFullYear();
  const month = String(date.getUTCMonth() + 1).padStart(2, "0");
  return `${year}-${month}`;
}

export function formatInrAmount(amount: number): string {
  const rounded = Math.round(amount);
  return `Rs. ${rounded.toLocaleString("en-IN")}`;
}
