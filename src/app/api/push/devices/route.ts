import { NextResponse } from "next/server";
import { z } from "zod";
import { requireApiUser } from "@/lib/auth/guards";
import { getSql, toIsoStringSafe } from "@/lib/db";
import {
  deactivatePushDevice,
  isPushSchemaReady,
  registerPushDevice,
} from "@/lib/db/push";
import { isPushAllowedRole } from "@/lib/push/constants";
import { isFcmConfigured } from "@/lib/push/fcm";

const registerSchema = z.object({
  fcmToken: z.string().trim().min(20).max(4096),
  deviceId: z.string().trim().max(120).optional().nullable(),
  deviceLabel: z.string().trim().max(100).optional().nullable(),
  appVersion: z.string().trim().max(40).optional().nullable(),
});

const deleteSchema = z.object({
  fcmToken: z.string().trim().max(4096).optional().nullable(),
  deviceId: z.string().trim().max(120).optional().nullable(),
});

export async function GET() {
  const auth = await requireApiUser();
  if (auth.error) return auth.error;

  const supportedRole = isPushAllowedRole(auth.user.role);
  const fcmConfigured = isFcmConfigured();
  const sql = getSql();
  const schemaReady = await isPushSchemaReady(sql);

  if (!supportedRole || !schemaReady) {
    return NextResponse.json({
      supportedRole,
      fcmConfigured,
      schemaReady,
      devices: [],
    });
  }

  // Never return raw fcm_token values in API responses
  const rows = await sql<
    {
      id: string;
      device_id: string | null;
      device_label: string | null;
      app_version: string | null;
      is_active: boolean;
      last_seen_at: Date | string;
    }[]
  >`
    SELECT id, device_id, device_label, app_version, is_active, last_seen_at
    FROM push_device_tokens
    WHERE user_id = ${auth.user.id} AND is_active = TRUE
    ORDER BY last_seen_at DESC
    LIMIT 20
  `;

  return NextResponse.json({
    supportedRole,
    fcmConfigured,
    schemaReady,
    devices: rows.map((r) => ({
      id: r.id,
      deviceId: r.device_id,
      deviceLabel: r.device_label || "Android Device",
      appVersion: r.app_version,
      isActive: r.is_active,
      lastSeenAt: toIsoStringSafe(r.last_seen_at),
    })),
  });
}

export async function POST(request: Request) {
  const auth = await requireApiUser();
  if (auth.error) return auth.error;

  // Strictly enforce STUDENT / TEACHER / ADMIN / OWNER only
  if (!isPushAllowedRole(auth.user.role)) {
    return NextResponse.json({ error: "roleNotSupported" }, { status: 403 });
  }

  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ error: "invalidRequest" }, { status: 400 });
  }

  const parsed = registerSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json({ error: "validationError" }, { status: 400 });
  }

  const res = await registerPushDevice(auth.user, parsed.data);
  if (!res.ok) {
    return NextResponse.json({ error: res.error || "registerFailed" }, { status: res.status || 400 });
  }

  return NextResponse.json({ ok: true, id: res.id, fcmConfigured: isFcmConfigured() }, { status: 201 });
}

export async function DELETE(request: Request) {
  const auth = await requireApiUser();
  if (auth.error) return auth.error;

  let body: unknown = {};
  try {
    body = await request.json();
  } catch {
    body = {};
  }

  const parsed = deleteSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json({ error: "validationError" }, { status: 400 });
  }

  const deactivated = await deactivatePushDevice(auth.user.id, {
    fcmToken: parsed.data.fcmToken,
    deviceId: parsed.data.deviceId,
    reason: "LOGOUT",
  });

  return NextResponse.json({ ok: true, deactivated });
}
