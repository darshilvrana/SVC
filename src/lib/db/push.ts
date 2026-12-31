import "server-only";
import crypto from "node:crypto";
import { getSql, type DbClient } from "@/lib/db";
import type { SessionUser } from "@/lib/types";
import type { NotificationPriority } from "@/lib/notifications";
import {
  buildSafePushContent,
  getChannelForPriority,
  isPushAllowedRole,
} from "@/lib/push/constants";
import { isFcmConfigured, sendFcmAndroidMessage } from "@/lib/push/fcm";

let pushSchemaCache: { ready: boolean; checkedAt: number } | null = null;
const PUSH_SCHEMA_CACHE_TTL_MS = 60_000;

export async function isPushSchemaReady(sqlOverride?: DbClient): Promise<boolean> {
  const now = Date.now();
  if (pushSchemaCache && now - pushSchemaCache.checkedAt < PUSH_SCHEMA_CACHE_TTL_MS) {
    return pushSchemaCache.ready;
  }
  const sql = sqlOverride ?? getSql();
  try {
    const rows = await sql<{ count: number }[]>`
      SELECT COUNT(*)::int AS count
      FROM information_schema.tables
      WHERE table_schema = 'public'
        AND table_name IN ('push_device_tokens', 'push_delivery_logs')
    `;
    const ready = (rows[0]?.count ?? 0) === 2;
    pushSchemaCache = { ready, checkedAt: now };
    return ready;
  } catch {
    return false;
  }
}

export interface RegisterDeviceInput {
  fcmToken: string;
  deviceId?: string | null;
  deviceLabel?: string | null;
  appVersion?: string | null;
}

/**
 * Registers or refreshes an Android FCM token for the authenticated user ONLY.
 * Strictly enforces STUDENT / TEACHER / ADMIN / OWNER role scope (PARENT rejected).
 * Prevents duplicate registrations and cleanly handles token refresh / account switch.
 */
export async function registerPushDevice(
  user: SessionUser,
  input: RegisterDeviceInput
): Promise<{ ok: boolean; error?: string; status?: number; id?: string }> {
  if (!isPushAllowedRole(user.role)) {
    return { ok: false, error: "roleNotSupported", status: 403 };
  }

  const token = input.fcmToken.trim();
  if (token.length < 20 || token.length > 4096) {
    return { ok: false, error: "invalidToken", status: 400 };
  }

  const sql = getSql();
  const ready = await isPushSchemaReady(sql);
  if (!ready) {
    return { ok: false, error: "migrationPending", status: 503 };
  }

  const deviceId = input.deviceId?.trim().slice(0, 120) || null;
  const deviceLabel = input.deviceLabel?.trim().slice(0, 100) || null;
  const appVersion = input.appVersion?.trim().slice(0, 40) || null;
  const newId = crypto.randomUUID();

  // If this deviceId previously had a DIFFERENT active token for the same user, mark it REPLACED
  if (deviceId) {
    await sql`
      UPDATE push_device_tokens
      SET is_active = FALSE, deactivated_reason = 'REPLACED', updated_at = NOW()
      WHERE user_id = ${user.id}
        AND device_id = ${deviceId}
        AND fcm_token <> ${token}
        AND is_active = TRUE
    `;
  }

  // Upsert by unique fcm_token — if another user logged into the same physical device,
  // reassign ownership cleanly to the newly authenticated user.
  const rows = await sql<{ id: string }[]>`
    INSERT INTO push_device_tokens (
      id, user_id, user_role, platform, fcm_token, device_id, device_label, app_version,
      is_active, deactivated_reason, last_seen_at, updated_at
    ) VALUES (
      ${newId}, ${user.id}, ${user.role}, 'android', ${token},
      ${deviceId}, ${deviceLabel}, ${appVersion},
      TRUE, NULL, NOW(), NOW()
    )
    ON CONFLICT (fcm_token) DO UPDATE SET
      user_id = EXCLUDED.user_id,
      user_role = EXCLUDED.user_role,
      device_id = COALESCE(EXCLUDED.device_id, push_device_tokens.device_id),
      device_label = COALESCE(EXCLUDED.device_label, push_device_tokens.device_label),
      app_version = COALESCE(EXCLUDED.app_version, push_device_tokens.app_version),
      is_active = TRUE,
      deactivated_reason = NULL,
      last_seen_at = NOW(),
      updated_at = NOW()
    RETURNING id
  `;

  return { ok: true, id: rows[0]?.id ?? newId };
}

/**
 * Deactivates a registered Android device token on logout or manual revoke.
 * Strictly scoped to `user_id = user.id` so no user can deactivate another user's token.
 */
export async function deactivatePushDevice(
  userId: string,
  opts: { fcmToken?: string | null; deviceId?: string | null; reason?: string }
): Promise<number> {
  const sql = getSql();
  const ready = await isPushSchemaReady(sql);
  if (!ready) return 0;

  const reason = opts.reason || "LOGOUT";
  const fcmToken = opts.fcmToken?.trim() || "";
  const deviceId = opts.deviceId?.trim() || "";

  if (!fcmToken && !deviceId) return 0;

  const res = fcmToken
    ? await sql<{ id: string }[]>`
        UPDATE push_device_tokens
        SET is_active = FALSE, deactivated_reason = ${reason}, updated_at = NOW()
        WHERE user_id = ${userId} AND fcm_token = ${fcmToken} AND is_active = TRUE
        RETURNING id
      `
    : await sql<{ id: string }[]>`
        UPDATE push_device_tokens
        SET is_active = FALSE, deactivated_reason = ${reason}, updated_at = NOW()
        WHERE user_id = ${userId} AND device_id = ${deviceId} AND is_active = TRUE
        RETURNING id
      `;
  return res.length;
}

export interface PushDispatchItem {
  notificationId: string;
  recipientUserId: string;
  category: string;
  priority: NotificationPriority;
  title: string;
  body?: string | null;
  linkPath?: string | null;
}

/**
 * Dispatches real FCM HTTP v1 Android push notifications for persisted in-app notifications.
 * - Strictly excludes PARENT and any non-allowed role.
 * - Idempotent via unique dedupe_key in push_delivery_logs (`PUSH:<notificationId>:<deviceTokenId>`).
 * - Cleans up invalid/unregistered FCM tokens safely.
 * - Handles partial failures independently without throwing or altering `notifications.is_read`.
 * - Records `SKIPPED` honestly if Firebase server credentials are not yet configured.
 */
export async function dispatchPushForNotifications(
  items: PushDispatchItem[]
): Promise<{ sent: number; failed: number; skipped: number; invalidTokensRemoved: number }> {
  const stats = { sent: 0, failed: 0, skipped: 0, invalidTokensRemoved: 0 };
  if (items.length === 0) return stats;

  const sql = getSql();
  const ready = await isPushSchemaReady(sql);
  if (!ready) return stats;

  const recipientIds = Array.from(new Set(items.map((i) => i.recipientUserId)));

  // Strictly select active Android tokens ONLY for STUDENT, TEACHER, ADMIN, OWNER
  const devices = await sql<
    { id: string; user_id: string; fcm_token: string; user_role: string }[]
  >`
    SELECT d.id, d.user_id, d.fcm_token, u.role AS user_role
    FROM push_device_tokens d
    JOIN users u ON u.id = d.user_id
    WHERE d.user_id = ANY(${recipientIds}::text[])
      AND d.is_active = TRUE
      AND d.platform = 'android'
      AND u.status = 'ACTIVE'
      AND u.role IN ('STUDENT', 'TEACHER', 'ADMIN', 'OWNER')
  `;

  if (devices.length === 0) return stats;

  type DeviceRow = { id: string; user_id: string; fcm_token: string; user_role: string };
  const devicesByUser = new Map<string, DeviceRow[]>();
  for (const d of devices) {
    const list = devicesByUser.get(d.user_id) ?? [];
    list.push(d);
    devicesByUser.set(d.user_id, list);
  }

  const fcmReady = isFcmConfigured();
  const tasks: {
    notif: PushDispatchItem;
    device: (typeof devices)[number];
    dedupeKey: string;
    channelId: string;
    safePayload: { title: string; body: string; linkPath: string };
  }[] = [];

  for (const notif of items) {
    const userDevices = devicesByUser.get(notif.recipientUserId);
    if (!userDevices || userDevices.length === 0) continue;
    const channel = getChannelForPriority(notif.priority);
    const safePayload = buildSafePushContent({
      category: notif.category,
      priority: notif.priority,
      title: notif.title,
      body: notif.body,
      linkPath: notif.linkPath,
    });

    for (const dev of userDevices) {
      if (!isPushAllowedRole(dev.user_role)) continue;
      tasks.push({
        notif,
        device: dev,
        dedupeKey: `PUSH:${notif.notificationId}:${dev.id}`,
        channelId: channel.id,
        safePayload,
      });
    }
  }

  if (tasks.length === 0) return stats;

  // Bounded concurrency (12 parallel FCM HTTP v1 calls per chunk)
  const BATCH_SIZE = 12;
  for (let i = 0; i < tasks.length; i += BATCH_SIZE) {
    const chunk = tasks.slice(i, i + BATCH_SIZE);
    await Promise.all(
      chunk.map(async (task) => {
        // Reserve idempotency slot before calling FCM so concurrent retries never double-send
        const reserved = await sql<{ id: string }[]>`
          INSERT INTO push_delivery_logs (
            id, notification_id, device_token_id, recipient_user_id,
            channel_id, priority, status, dedupe_key
          ) VALUES (
            ${crypto.randomUUID()}, ${task.notif.notificationId}, ${task.device.id},
            ${task.notif.recipientUserId}, ${task.channelId}, ${task.notif.priority},
            ${fcmReady ? "PENDING" : "SKIPPED"}, ${task.dedupeKey}
          )
          ON CONFLICT (dedupe_key) DO NOTHING
          RETURNING id
        `;
        const logId = reserved[0]?.id;
        if (!logId) return; // Already dispatched or reserved — prevent duplicate push

        if (!fcmReady) {
          await sql`
            UPDATE push_delivery_logs
            SET error_code = 'FCM_NOT_CONFIGURED',
                error_message = 'Firebase server credentials are not configured.',
                updated_at = NOW()
            WHERE id = ${logId}
          `;
          stats.skipped += 1;
          return;
        }

        const result = await sendFcmAndroidMessage({
          token: task.device.fcm_token,
          notificationId: task.notif.notificationId,
          category: task.notif.category,
          priority: task.notif.priority,
          title: task.safePayload.title,
          body: task.safePayload.body,
          linkPath: task.safePayload.linkPath,
        });

        if (result.ok) {
          await sql`
            UPDATE push_delivery_logs
            SET status = 'SENT', fcm_message_id = ${result.messageId ?? null}, updated_at = NOW()
            WHERE id = ${logId}
          `;
          stats.sent += 1;
          return;
        }

        if (result.skipped) {
          await sql`
            UPDATE push_delivery_logs
            SET status = 'SKIPPED', error_code = ${result.errorCode ?? null},
                error_message = ${result.errorMessage ?? null}, updated_at = NOW()
            WHERE id = ${logId}
          `;
          stats.skipped += 1;
          return;
        }

        if (result.invalidToken) {
          await sql`
            UPDATE push_device_tokens
            SET is_active = FALSE, deactivated_reason = 'INVALID_TOKEN', updated_at = NOW()
            WHERE id = ${task.device.id}
          `;
          await sql`
            UPDATE push_delivery_logs
            SET status = 'INVALID_TOKEN', error_code = ${result.errorCode ?? null},
                error_message = ${result.errorMessage ?? null}, updated_at = NOW()
            WHERE id = ${logId}
          `;
          stats.invalidTokensRemoved += 1;
          return;
        }

        await sql`
          UPDATE push_delivery_logs
          SET status = 'FAILED', error_code = ${result.errorCode ?? null},
              error_message = ${result.errorMessage ?? null}, updated_at = NOW()
          WHERE id = ${logId}
        `;
        stats.failed += 1;
      })
    );
  }

  return stats;
}

/**
 * Retries previously FAILED or SKIPPED (when FCM becomes configured later) deliveries.
 * Intended to be invoked safely by Admin/Owner or a CRON_SECRET-protected scheduler.
 */
export async function retryFailedPushDeliveries(limit = 50): Promise<{
  retried: number;
  sent: number;
  failed: number;
  invalidTokensRemoved: number;
}> {
  const result = { retried: 0, sent: 0, failed: 0, invalidTokensRemoved: 0 };
  if (!isFcmConfigured()) return result;

  const sql = getSql();
  const ready = await isPushSchemaReady(sql);
  if (!ready) return result;

  const rows = await sql<
    {
      log_id: string;
      notification_id: string;
      device_token_id: string;
      fcm_token: string;
      category: string;
      priority: NotificationPriority;
      title: string;
      body: string;
      link_path: string | null;
      attempt_count: number;
    }[]
  >`
    SELECT
      l.id AS log_id, l.notification_id, l.device_token_id,
      d.fcm_token, n.category, l.priority, n.title, n.body, n.link_path, l.attempt_count
    FROM push_delivery_logs l
    JOIN push_device_tokens d ON d.id = l.device_token_id AND d.is_active = TRUE
    JOIN notifications n ON n.id = l.notification_id
    JOIN users u ON u.id = l.recipient_user_id AND u.status = 'ACTIVE'
      AND u.role IN ('STUDENT', 'TEACHER', 'ADMIN', 'OWNER')
    WHERE (
        l.status = 'FAILED'
        OR (l.status = 'PENDING' AND l.updated_at < NOW() - INTERVAL '2 minutes')
      )
      AND l.attempt_count < 5
    ORDER BY l.created_at ASC
    LIMIT ${Math.min(100, Math.max(1, limit))}
  `;

  for (const row of rows) {
    // Atomically claim retry slot so concurrent workers never double-send the same push
    const claimed = await sql<{ id: string }[]>`
      UPDATE push_delivery_logs
      SET status = 'PENDING',
          attempt_count = attempt_count + 1,
          updated_at = NOW()
      WHERE id = ${row.log_id}
        AND (
          status = 'FAILED'
          OR (status = 'PENDING' AND updated_at < NOW() - INTERVAL '2 minutes')
        )
        AND attempt_count < 5
      RETURNING id
    `;
    if (claimed.length === 0) continue;

    result.retried += 1;
    const safePayload = buildSafePushContent({
      category: row.category,
      priority: row.priority,
      title: row.title,
      body: row.body,
      linkPath: row.link_path,
    });
    const sendRes = await sendFcmAndroidMessage({
      token: row.fcm_token,
      notificationId: row.notification_id,
      category: row.category,
      priority: row.priority,
      title: safePayload.title,
      body: safePayload.body,
      linkPath: safePayload.linkPath,
    });
    if (sendRes.ok) {
      await sql`
        UPDATE push_delivery_logs
        SET status = 'SENT', fcm_message_id = ${sendRes.messageId ?? null},
            error_code = NULL, error_message = NULL,
            updated_at = NOW()
        WHERE id = ${row.log_id}
      `;
      result.sent += 1;
    } else if (sendRes.invalidToken) {
      await sql`
        UPDATE push_device_tokens
        SET is_active = FALSE, deactivated_reason = 'INVALID_TOKEN', updated_at = NOW()
        WHERE id = ${row.device_token_id}
      `;
      await sql`
        UPDATE push_delivery_logs
        SET status = 'INVALID_TOKEN', error_code = ${sendRes.errorCode ?? null},
            error_message = ${sendRes.errorMessage ?? null},
            updated_at = NOW()
        WHERE id = ${row.log_id}
      `;
      result.invalidTokensRemoved += 1;
    } else {
      await sql`
        UPDATE push_delivery_logs
        SET status = 'FAILED', error_code = ${sendRes.errorCode ?? null},
            error_message = ${sendRes.errorMessage ?? null},
            updated_at = NOW()
        WHERE id = ${row.log_id}
      `;
      result.failed += 1;
    }
  }

  return result;
}
