"use client";

import React, { useCallback, useEffect, useState } from "react";
import { Capacitor, type PluginListenerHandle } from "@capacitor/core";
import { Bell, BellOff, ExternalLink, X } from "lucide-react";
import type { UserRole } from "@/lib/types";
import {
  ALL_ANDROID_CHANNELS,
  isPushAllowedRole,
  sanitizeDeepLinkPath,
} from "@/lib/push/constants";
import { useToast } from "@/components/ui/ToastProvider";

const DEVICE_ID_KEY = "svc_android_device_id";
const DISMISS_KEY = "svc_push_prompt_dismissed_v1";

declare global {
  interface Window {
    __svcPushState?: {
      fcmToken: string | null;
      deviceId: string | null;
    };
    SvcAndroidSettings?: {
      openNotificationSettings?: () => void;
    };
  }
}

function getOrCreateDeviceId(): string {
  try {
    const existing = window.localStorage.getItem(DEVICE_ID_KEY);
    if (existing && existing.length >= 8) return existing;
    const next =
      typeof crypto !== "undefined" && typeof crypto.randomUUID === "function"
        ? crypto.randomUUID()
        : `svc-${Date.now()}-${Math.random().toString(36).slice(2, 12)}`;
    window.localStorage.setItem(DEVICE_ID_KEY, next);
    return next;
  } catch {
    return "svc-android-default";
  }
}

/**
 * Native Android FCM push onboarding & lifecycle bridge.
 *
 * - Strictly restricted to STUDENT, TEACHER, ADMIN, and OWNER roles (PARENT excluded).
 * - Inactive on ordinary web browsers (zero web push, zero desktop overhead).
 * - Handles Android 13+ permission onboarding without repeated nagging.
 * - Registers/refreshes FCM tokens securely against POST /api/push/devices.
 * - Exposes active in-memory token so logout deactivates it cleanly.
 * - Routes foreground, background, and cold-start notification taps to safe relative paths.
 */
export function AndroidPushBridge({ userRole }: { userRole: UserRole }) {
  const { notify } = useToast();
  const [bannerState, setBannerState] = useState<"hidden" | "prompt" | "denied">("hidden");
  const [requesting, setRequesting] = useState(false);

  const allowed = isPushAllowedRole(userRole);

  const registerDeviceToken = useCallback(async (fcmToken: string, deviceId: string) => {
    window.__svcPushState = { fcmToken, deviceId };
    try {
      await fetch("/api/push/devices", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          fcmToken,
          deviceId,
          deviceLabel: "Android Device",
          appVersion: "1.0",
        }),
      });
    } catch {
      // Non-fatal: will retry on next foreground resume / registration event
    }
  }, []);

  const ensureChannelsAndRegister = useCallback(async () => {
    const { PushNotifications } = await import("@capacitor/push-notifications");

    // Ensure channels match MainActivity.java (idempotent on Android 8+)
    for (const ch of ALL_ANDROID_CHANNELS) {
      try {
        await PushNotifications.createChannel({
          id: ch.id,
          name: ch.name,
          description: ch.description,
          importance: ch.importance,
          sound: ch.sound,
          vibration: ch.vibration,
          lights: ch.lights,
        });
      } catch {
        // Non-fatal on older OS versions
      }
    }

    await PushNotifications.register();
  }, []);

  useEffect(() => {
    if (!allowed || !Capacitor.isNativePlatform()) return;

    let cancelled = false;
    const handles: PluginListenerHandle[] = [];
    const deviceId = getOrCreateDeviceId();
    window.__svcPushState = { fcmToken: window.__svcPushState?.fcmToken ?? null, deviceId };

    async function init() {
      const { PushNotifications } = await import("@capacitor/push-notifications");
      if (cancelled) return;

      // Listen for token issuance & refresh
      handles.push(
        await PushNotifications.addListener("registration", (token) => {
          if (cancelled || !token?.value) return;
          void registerDeviceToken(token.value, deviceId);
        })
      );

      // Ignore silent registration errors when google-services.json is not yet installed
      handles.push(
        await PushNotifications.addListener("registrationError", () => {
          // Do not spam users or leak technical errors
        })
      );

      // Foreground notification received
      handles.push(
        await PushNotifications.addListener("pushNotificationReceived", (notification) => {
          if (cancelled) return;
          const title = notification.title?.trim() || "New SVC Notification";
          notify(title, "info");
          window.dispatchEvent(new Event("svc:notifications-updated"));
        })
      );

      // Background / cold-start notification tap -> safe authenticated deep link
      handles.push(
        await PushNotifications.addListener("pushNotificationActionPerformed", (event) => {
          if (cancelled) return;
          const data = (event.notification?.data ?? {}) as Record<string, unknown>;
          const rawPath = typeof data.linkPath === "string" ? data.linkPath : "/notifications";
          const safePath = sanitizeDeepLinkPath(rawPath);
          window.dispatchEvent(new Event("svc:notifications-updated"));
          if (window.location.pathname + window.location.search !== safePath) {
            // Standard navigation preserves HttpOnly session check; expired sessions redirect to /login?next=...
            window.location.assign(safePath);
          }
        })
      );

      // Re-sync token safely on foreground resume or network reconnect (no permission nagging)
      const resyncIfGranted = async () => {
        if (cancelled) return;
        try {
          const p = await PushNotifications.checkPermissions();
          if (p.receive === "granted") {
            await ensureChannelsAndRegister();
          }
        } catch {
          // Non-fatal
        }
      };

      const { App } = await import("@capacitor/app");
      if (!cancelled) {
        handles.push(
          await App.addListener("appStateChange", ({ isActive }) => {
            if (isActive) void resyncIfGranted();
          })
        );
      }

      const onOnline = () => {
        void resyncIfGranted();
      };
      window.addEventListener("online", onOnline);

      // Check existing permission status without nagging
      const perm = await PushNotifications.checkPermissions();
      if (cancelled) {
        window.removeEventListener("online", onOnline);
        return;
      }

      if (perm.receive === "granted") {
        setBannerState("hidden");
        await ensureChannelsAndRegister();
        return onOnline;
      }

      const dismissed = (() => {
        try {
          return window.localStorage.getItem(DISMISS_KEY) === "1";
        } catch {
          return false;
        }
      })();

      if (perm.receive === "denied") {
        if (!dismissed) setBannerState("denied");
      } else if (!dismissed) {
        setBannerState("prompt");
      }
      return onOnline;
    }

    let onlineListener: (() => void) | undefined;
    void init().then((fn) => {
      onlineListener = fn;
    });

    return () => {
      cancelled = true;
      if (onlineListener) window.removeEventListener("online", onlineListener);
      for (const h of handles) {
        void h.remove();
      }
    };
  }, [allowed, ensureChannelsAndRegister, notify, registerDeviceToken]);

  async function handleEnable() {
    if (requesting) return;
    setRequesting(true);
    try {
      const { PushNotifications } = await import("@capacitor/push-notifications");
      const perm = await PushNotifications.requestPermissions();
      if (perm.receive === "granted") {
        setBannerState("hidden");
        try {
          window.localStorage.removeItem(DISMISS_KEY);
        } catch {
          // ignore
        }
        await ensureChannelsAndRegister();
        notify("Android push notifications enabled.", "success");
      } else {
        setBannerState("denied");
      }
    } catch {
      setBannerState("hidden");
    } finally {
      setRequesting(false);
    }
  }

  function handleDismiss() {
    setBannerState("hidden");
    try {
      window.localStorage.setItem(DISMISS_KEY, "1");
    } catch {
      // ignore
    }
  }

  function openAndroidSettings() {
    if (typeof window.SvcAndroidSettings?.openNotificationSettings === "function") {
      window.SvcAndroidSettings.openNotificationSettings();
    } else {
      notify("Open Android Settings → Apps → SVC → Notifications.", "info");
    }
  }

  if (!allowed || bannerState === "hidden") return null;

  if (bannerState === "denied") {
    return (
      <div className="mb-4 flex flex-col gap-2.5 rounded-2xl border border-[#F4B400]/50 bg-[#FFFBEB] p-3.5 text-xs text-[#92400E] sm:flex-row sm:items-center sm:justify-between">
        <div className="flex items-start gap-2.5 min-w-0">
          <BellOff className="mt-0.5 h-4 w-4 shrink-0 text-[#D97706]" aria-hidden="true" />
          <div className="min-w-0">
            <p className="font-bold text-[#0B1B5B]">Notifications Are Disabled on This Device</p>
            <p className="mt-0.5 text-[11px] text-[#78350F]">
              To receive exam, attendance, and urgent alerts, enable notifications in Android Settings → Apps → SVC.
            </p>
          </div>
        </div>
        <div className="flex items-center gap-2 shrink-0">
          <button
            type="button"
            onClick={openAndroidSettings}
            className="inline-flex min-h-[36px] items-center gap-1.5 rounded-xl bg-[#0B1B5B] px-3 text-[11px] font-bold text-white cursor-pointer"
          >
            <ExternalLink className="h-3.5 w-3.5" aria-hidden="true" />
            <span>Open Settings</span>
          </button>
          <button
            type="button"
            onClick={handleDismiss}
            aria-label="Dismiss"
            className="flex h-9 w-9 items-center justify-center rounded-xl text-[#92400E] hover:bg-[#FDE68A]/50 cursor-pointer"
          >
            <X className="h-4 w-4" aria-hidden="true" />
          </button>
        </div>
      </div>
    );
  }

  return (
    <div className="mb-4 rounded-2xl border border-[#0B1B5B]/15 bg-svc-gradient p-4 text-white shadow-md">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div className="flex items-start gap-3 min-w-0">
          <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-[#F4B400]/20 text-[#F4B400]">
            <Bell className="h-5 w-5" aria-hidden="true" />
          </span>
          <div className="min-w-0">
            <p className="text-sm font-extrabold">Enable Instant SVC Alerts</p>
            <p className="mt-0.5 text-xs text-[#E0E7FF]">
              Get timely Android notifications for exams, assignments, attendance updates, and urgent institute notices.
            </p>
          </div>
        </div>
        <div className="flex items-center gap-2 shrink-0">
          <button
            type="button"
            disabled={requesting}
            onClick={() => void handleEnable()}
            className="min-h-[40px] flex-1 rounded-xl bg-[#F4B400] px-4 text-xs font-extrabold text-[#0B1B5B] transition-opacity disabled:opacity-60 cursor-pointer sm:flex-none"
          >
            {requesting ? "Enabling..." : "Allow Alerts"}
          </button>
          <button
            type="button"
            onClick={handleDismiss}
            className="min-h-[40px] rounded-xl border border-white/25 bg-white/10 px-3 text-xs font-semibold text-white hover:bg-white/20 cursor-pointer"
          >
            Not Now
          </button>
        </div>
      </div>
    </div>
  );
}
