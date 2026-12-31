import { NextResponse } from "next/server";
import { getCurrentUser, revokeCurrentSession } from "@/lib/auth/session";
import { deactivatePushDevice } from "@/lib/db/push";

export async function POST(request: Request) {
  // Optional safe deactivation of this Android device's FCM token on logout
  try {
    const contentType = request.headers.get("content-type") || "";
    if (contentType.includes("application/json")) {
      const body = (await request.json().catch(() => ({}))) as {
        fcmToken?: string;
        deviceId?: string;
      };
      if (body.fcmToken || body.deviceId) {
        const user = await getCurrentUser();
        if (user) {
          await deactivatePushDevice(user.id, {
            fcmToken: typeof body.fcmToken === "string" ? body.fcmToken : null,
            deviceId: typeof body.deviceId === "string" ? body.deviceId : null,
            reason: "LOGOUT",
          }).catch(() => {});
        }
      }
    }
  } catch {
    // Never block logout if push cleanup fails
  }

  await revokeCurrentSession();
  return NextResponse.json({ ok: true });
}
