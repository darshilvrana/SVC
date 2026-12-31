/**
 * Phase 10: Channel-independent notification delivery contract.
 * Keeps IN_APP, PUSH (FCM), and future SMS strictly decoupled so a failure
 * or missing configuration in one channel never blocks or corrupts another.
 *
 * IMPORTANT:
 * - Never mark PUSH or SMS as DELIVERED merely because an in-app row exists.
 * - SMS is a provider-neutral placeholder contract ONLY (zero gateway calls,
 *   zero paid dependencies, zero messages sent).
 */

export const NOTIFICATION_CHANNELS = ["IN_APP", "PUSH", "SMS"] as const;
export type NotificationChannel = (typeof NOTIFICATION_CHANNELS)[number];

export const CHANNEL_DELIVERY_STATUSES = [
  "CREATED",
  "QUEUED",
  "ACCEPTED_BY_FCM",
  "DELIVERED",
  "FAILED",
  "SKIPPED",
  "READ",
] as const;
export type ChannelDeliveryStatus = (typeof CHANNEL_DELIVERY_STATUSES)[number];

export interface ChannelDispatchOutcome {
  channel: NotificationChannel;
  status: ChannelDeliveryStatus;
  queued: number;
  accepted: number;
  delivered: number;
  failed: number;
  skipped: number;
  errorCode?: string | null;
  errorMessage?: string | null;
}

export interface SmsQueuePayload {
  notificationId: string;
  recipientUserId: string;
  category: string;
  priority: string;
  /** Concise non-sensitive summary for a future provider-neutral SMS worker */
  templateHint: string;
}

/**
 * Provider-neutral SMS queue stub.
 * Intentionally performs NO network calls and sends NO real SMS.
 */
export function evaluateSmsChannelPlaceholder(
  items: SmsQueuePayload[]
): ChannelDispatchOutcome {
  return {
    channel: "SMS",
    status: "SKIPPED",
    queued: 0,
    accepted: 0,
    delivered: 0,
    failed: 0,
    skipped: items.length,
    errorCode: "SMS_NOT_CONFIGURED",
    errorMessage: "SMS gateway is not configured in this phase.",
  };
}

/**
 * Builds an honest, independent summary across delivery channels.
 * NOTE: An FCM HTTP v1 200 OK means ACCEPTED_BY_FCM — NOT device-level DELIVERED.
 */
export function summarizeChannelResults(input: {
  inAppPersisted: number;
  inAppFailed: number;
  push?: { sent: number; failed: number; skipped: number; invalidTokensRemoved?: number } | null;
  sms?: ChannelDispatchOutcome | null;
}): {
  IN_APP: ChannelDispatchOutcome;
  PUSH: ChannelDispatchOutcome;
  SMS: ChannelDispatchOutcome;
} {
  const inApp: ChannelDispatchOutcome = {
    channel: "IN_APP",
    status: input.inAppFailed > 0 ? "FAILED" : "DELIVERED",
    queued: 0,
    accepted: input.inAppPersisted,
    delivered: input.inAppPersisted,
    failed: input.inAppFailed,
    skipped: 0,
  };

  const push: ChannelDispatchOutcome = input.push
    ? {
        channel: "PUSH",
        status:
          input.push.sent > 0
            ? "ACCEPTED_BY_FCM"
            : input.push.failed > 0
            ? "FAILED"
            : "SKIPPED",
        queued: 0,
        accepted: input.push.sent,
        delivered: 0,
        failed: input.push.failed,
        skipped: input.push.skipped,
      }
    : {
        channel: "PUSH",
        status: "SKIPPED",
        queued: 0,
        accepted: 0,
        delivered: 0,
        failed: 0,
        skipped: input.inAppPersisted,
        errorCode: "FCM_NOT_DISPATCHED",
        errorMessage: "Push delivery was not dispatched or no eligible devices exist.",
      };

  const sms: ChannelDispatchOutcome =
    input.sms ?? {
      channel: "SMS",
      status: "SKIPPED",
      queued: 0,
      accepted: 0,
      delivered: 0,
      failed: 0,
      skipped: input.inAppPersisted,
      errorCode: "SMS_NOT_CONFIGURED",
      errorMessage: "SMS gateway is not configured in this phase.",
    };

  return { IN_APP: inApp, PUSH: push, SMS: sms };
}
