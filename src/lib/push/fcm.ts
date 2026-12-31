import "server-only";
import crypto from "node:crypto";
import type { NotificationPriority } from "@/lib/notifications";
import { getChannelForPriority, sanitizeDeepLinkPath } from "@/lib/push/constants";

interface FirebaseCredentials {
  projectId: string;
  clientEmail: string;
  privateKey: string;
}

function getFirebaseCredentials(): FirebaseCredentials | null {
  const jsonRaw = process.env.FIREBASE_SERVICE_ACCOUNT_JSON?.trim();
  if (jsonRaw) {
    try {
      const parsed = JSON.parse(jsonRaw) as {
        project_id?: string;
        client_email?: string;
        private_key?: string;
      };
      if (parsed.project_id && parsed.client_email && parsed.private_key) {
        return {
          projectId: parsed.project_id.trim(),
          clientEmail: parsed.client_email.trim(),
          privateKey: parsed.private_key.replace(/\\n/g, "\n").trim(),
        };
      }
    } catch {
      return null;
    }
  }

  const projectId = process.env.FIREBASE_PROJECT_ID?.trim();
  const clientEmail = process.env.FIREBASE_CLIENT_EMAIL?.trim();
  const privateKeyRaw = process.env.FIREBASE_PRIVATE_KEY?.trim();

  if (!projectId || !clientEmail || !privateKeyRaw) return null;
  const privateKey = privateKeyRaw.replace(/\\n/g, "\n").trim();
  return { projectId, clientEmail, privateKey };
}

export function isFcmConfigured(): boolean {
  return getFirebaseCredentials() !== null;
}

let cachedToken: { accessToken: string; expiresAtMs: number; projectId: string } | null = null;

function base64UrlEncode(input: string | Buffer): string {
  return Buffer.from(input)
    .toString("base64")
    .replace(/=/g, "")
    .replace(/\+/g, "-")
    .replace(/\//g, "_");
}

async function getGoogleOAuthToken(creds: FirebaseCredentials): Promise<string> {
  const now = Date.now();
  if (
    cachedToken &&
    cachedToken.projectId === creds.projectId &&
    cachedToken.expiresAtMs - now > 5 * 60 * 1000
  ) {
    return cachedToken.accessToken;
  }

  const iat = Math.floor(now / 1000);
  const exp = iat + 3600;
  const header = base64UrlEncode(JSON.stringify({ alg: "RS256", typ: "JWT" }));
  const claim = base64UrlEncode(
    JSON.stringify({
      iss: creds.clientEmail,
      scope: "https://www.googleapis.com/auth/firebase.messaging",
      aud: "https://oauth2.googleapis.com/token",
      iat,
      exp,
    })
  );

  const signingInput = `${header}.${claim}`;
  const signer = crypto.createSign("RSA-SHA256");
  signer.update(signingInput);
  signer.end();
  const signature = base64UrlEncode(signer.sign(creds.privateKey));
  const assertion = `${signingInput}.${signature}`;

  const res = await fetch("https://oauth2.googleapis.com/token", {
    method: "POST",
    headers: { "Content-Type": "application/x-www-form-urlencoded" },
    body: new URLSearchParams({
      grant_type: "urn:ietf:params:oauth:grant-type:jwt-bearer",
      assertion,
    }),
    cache: "no-store",
  });

  if (!res.ok) {
    throw new Error(`FCM_OAUTH_FAILED_${res.status}`);
  }

  const data = (await res.json()) as { access_token?: string; expires_in?: number };
  if (!data.access_token) {
    throw new Error("FCM_OAUTH_NO_TOKEN");
  }

  cachedToken = {
    accessToken: data.access_token,
    expiresAtMs: now + (data.expires_in ?? 3600) * 1000,
    projectId: creds.projectId,
  };
  return data.access_token;
}

export interface FcmSendRequest {
  token: string;
  notificationId: string;
  category: string;
  priority: NotificationPriority;
  title: string;
  body: string;
  linkPath: string;
}

export interface FcmSendResult {
  ok: boolean;
  messageId?: string;
  invalidToken?: boolean;
  errorCode?: string;
  errorMessage?: string;
  skipped?: boolean;
}

/**
 * Sends a single Android notification via official Firebase Cloud Messaging HTTP v1 API.
 * Uses Node's built-in crypto + fetch (zero firebase-admin bundle overhead).
 * Never logs credentials, JWTs, access tokens, or raw FCM device tokens.
 */
export async function sendFcmAndroidMessage(req: FcmSendRequest): Promise<FcmSendResult> {
  const creds = getFirebaseCredentials();
  if (!creds) {
    return {
      ok: false,
      skipped: true,
      errorCode: "FCM_NOT_CONFIGURED",
      errorMessage: "Server Firebase credentials are not configured.",
    };
  }

  const channel = getChannelForPriority(req.priority);
  const safeLink = sanitizeDeepLinkPath(req.linkPath);

  let accessToken: string;
  try {
    accessToken = await getGoogleOAuthToken(creds);
  } catch (err) {
    return {
      ok: false,
      errorCode: "FCM_AUTH_ERROR",
      errorMessage: err instanceof Error ? err.message : "OAuth token exchange failed",
    };
  }

  const payload = {
    message: {
      token: req.token,
      notification: {
        title: req.title.slice(0, 100),
        body: req.body.slice(0, 240),
      },
      data: {
        notificationId: req.notificationId,
        category: req.category,
        priority: req.priority,
        linkPath: safeLink,
        channelId: channel.id,
      },
      android: {
        priority: channel.fcmPriority,
        ttl: "86400s",
        notification: {
          channel_id: channel.id,
          sound: "default",
          color: "#0B1B5B",
          visibility: "PUBLIC",
          default_vibrate_timings: channel.vibration,
          notification_priority:
            req.priority === "URGENT"
              ? "PRIORITY_MAX"
              : req.priority === "HIGH"
              ? "PRIORITY_HIGH"
              : "PRIORITY_DEFAULT",
        },
      },
    },
  };

  try {
    const res = await fetch(
      `https://fcm.googleapis.com/v1/projects/${encodeURIComponent(creds.projectId)}/messages:send`,
      {
        method: "POST",
        headers: {
          Authorization: `Bearer ${accessToken}`,
          "Content-Type": "application/json",
        },
        body: JSON.stringify(payload),
        cache: "no-store",
      }
    );

    if (res.ok) {
      const json = (await res.json()) as { name?: string };
      return { ok: true, messageId: json.name };
    }

    const errJson = (await res.json().catch(() => ({}))) as {
      error?: {
        status?: string;
        message?: string;
        details?: { errorCode?: string }[];
      };
    };
    const fcmErrorCode =
      errJson.error?.details?.find((d) => d.errorCode)?.errorCode ||
      errJson.error?.status ||
      `HTTP_${res.status}`;
    const errMsg = (errJson.error?.message || `FCM HTTP ${res.status}`).slice(0, 220);

    const invalidToken =
      fcmErrorCode === "UNREGISTERED" ||
      fcmErrorCode === "SENDER_ID_MISMATCH" ||
      fcmErrorCode === "NOT_FOUND" ||
      (fcmErrorCode === "INVALID_ARGUMENT" &&
        /registration token|not a valid fcm/i.test(errMsg));

    return {
      ok: false,
      invalidToken,
      errorCode: fcmErrorCode,
      errorMessage: errMsg,
    };
  } catch (err) {
    return {
      ok: false,
      errorCode: "NETWORK_ERROR",
      errorMessage: err instanceof Error ? err.message.slice(0, 200) : "Network error",
    };
  }
}
