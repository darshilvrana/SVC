"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { Capacitor, type PluginListenerHandle } from "@capacitor/core";

type ConnectivityState = "online" | "offline" | "backend_unreachable";

const TRUSTED_ORIGIN = "https://svc-in.vercel.app";
const ROOT_PATHS = new Set(["/", "/login", "/admin", "/teacher", "/student", "/parent"]);

/**
 * Lightweight Capacitor Android native integration bridge.
 *
 * - Inactive on ordinary web browsers (zero desktop/web bundle side effects).
 * - Inside Android WebView: configures status bar, splash screen, connectivity
 *   + /api/health reachability banner, safe external link handling, hardware
 *   back-button routing, and safe foreground-resume health re-checks.
 * - Never touches cookies, credentials, localStorage auth, or financial mutations.
 */
export function NativeAppBridge() {
  const [connectivity, setConnectivity] = useState<ConnectivityState>("online");
  const [checking, setChecking] = useState(false);
  const checkingRef = useRef(false);

  const checkBackendHealth = useCallback(async (deviceOnline: boolean) => {
    if (!deviceOnline) {
      setConnectivity("offline");
      return;
    }
    if (checkingRef.current) return;
    checkingRef.current = true;
    setChecking(true);
    try {
      const ctrl = new AbortController();
      const timer = setTimeout(() => ctrl.abort(), 7000);
      const res = await fetch("/api/health", {
        method: "GET",
        cache: "no-store",
        signal: ctrl.signal,
      });
      clearTimeout(timer);
      setConnectivity(res.ok ? "online" : "backend_unreachable");
    } catch {
      setConnectivity("backend_unreachable");
    } finally {
      checkingRef.current = false;
      setChecking(false);
    }
  }, []);

  useEffect(() => {
    if (!Capacitor.isNativePlatform()) return;

    let cancelled = false;
    const handles: PluginListenerHandle[] = [];
    let removeLinkListener: (() => void) | null = null;

    async function init() {
      const [{ App }, { Network }, { StatusBar, Style }, { SplashScreen }, { Browser }] =
        await Promise.all([
          import("@capacitor/app"),
          import("@capacitor/network"),
          import("@capacitor/status-bar"),
          import("@capacitor/splash-screen"),
          import("@capacitor/browser"),
        ]);

      if (cancelled) return;

      // 1. Branded Royal Indigo status bar & splash hide
      try {
        await StatusBar.setOverlaysWebView({ overlay: false });
        await StatusBar.setBackgroundColor({ color: "#0B1B5B" });
        await StatusBar.setStyle({ style: Style.Dark });
      } catch {
        // Non-fatal on older WebViews/emulators
      }
      try {
        await SplashScreen.hide();
      } catch {
        // Auto-hide fallback handles this
      }

      // 2. Connectivity state + backend reachability
      try {
        const status = await Network.getStatus();
        await checkBackendHealth(status.connected);
        const netHandle = await Network.addListener("networkStatusChange", (next) => {
          void checkBackendHealth(next.connected);
        });
        handles.push(netHandle);
      } catch {
        void checkBackendHealth(navigator.onLine);
      }

      // 3. Hardware back button: close open dialog -> history.back() -> exit at root
      const backHandle = await App.addListener("backButton", () => {
        const openDialog = document.querySelector('[role="dialog"][aria-modal="true"]');
        if (openDialog) {
          document.dispatchEvent(
            new KeyboardEvent("keydown", { key: "Escape", bubbles: true, cancelable: true })
          );
          return;
        }
        const pathname = window.location.pathname;
        if (!ROOT_PATHS.has(pathname) && window.history.length > 1) {
          window.history.back();
          return;
        }
        void App.exitApp();
      });
      handles.push(backHandle);

      // 4. App lifecycle: flush cookies on background & re-verify backend health on resume
      const stateHandle = await App.addListener("appStateChange", ({ isActive }) => {
        if (!isActive) {
          try {
            (
              window as Window & { SvcAndroidCookies?: { flush?: () => void } }
            ).SvcAndroidCookies?.flush?.();
          } catch {
            // Non-fatal
          }
          return;
        }
        void Network.getStatus()
          .then((s) => checkBackendHealth(s.connected))
          .catch(() => checkBackendHealth(navigator.onLine));
      });
      handles.push(stateHandle);

      // 5. Delegate window.print() to Android's native PrintManager bridge
      const originalPrint = window.print.bind(window);
      const androidBridge = (
        window as Window & { SvcAndroidPrint?: { print?: (jobName: string) => void } }
      ).SvcAndroidPrint;
      if (typeof androidBridge?.print === "function") {
        window.print = () => {
          androidBridge.print?.(document.title?.trim() || "SVC Document");
        };
      }

      // 6. Open untrusted external links & signed Supabase downloads via external browser
      const onClick = (ev: MouseEvent) => {
        const target = ev.target as HTMLElement | null;
        const anchor = target?.closest("a[href]") as HTMLAnchorElement | null;
        if (!anchor) return;
        const rawHref = anchor.getAttribute("href") || "";
        if (
          rawHref.startsWith("/") ||
          rawHref.startsWith("#") ||
          rawHref.startsWith("mailto:") ||
          rawHref.startsWith("tel:") ||
          rawHref.startsWith("blob:") ||
          rawHref.startsWith("data:")
        ) {
          return;
        }
        try {
          const parsed = new URL(anchor.href);
          if (parsed.origin !== TRUSTED_ORIGIN && parsed.origin !== window.location.origin) {
            ev.preventDefault();
            if (parsed.protocol === "https:" || parsed.protocol === "http:") {
              void Browser.open({ url: parsed.toString() });
            }
          }
        } catch {
          // Ignore malformed hrefs
        }
      };
      document.addEventListener("click", onClick, true);
      removeLinkListener = () => {
        document.removeEventListener("click", onClick, true);
        if (typeof androidBridge?.print === "function") {
          window.print = originalPrint;
        }
      };
    }

    void init();

    return () => {
      cancelled = true;
      removeLinkListener?.();
      for (const h of handles) {
        void h.remove();
      }
    };
  }, [checkBackendHealth]);

  if (connectivity === "online") return null;

  const isOffline = connectivity === "offline";
  return (
    <div
      role="status"
      aria-live="polite"
      className="fixed inset-x-0 top-0 z-[100] flex items-center justify-between gap-3 bg-[#0B1B5B] px-4 py-2.5 text-white shadow-lg border-b border-[#F4B400]/40"
    >
      <div className="min-w-0 text-xs sm:text-sm leading-snug">
        <strong className="font-semibold text-[#F4B400]">
          {isOffline ? "No internet connection" : "SVC server unreachable"}
        </strong>{" "}
        <span className="text-white/90">
          {isOffline
            ? "Online features require Wi-Fi or mobile data."
            : "Connected to network, but the backend did not respond."}
        </span>
      </div>
      <button
        type="button"
        disabled={checking}
        onClick={() => void checkBackendHealth(navigator.onLine)}
        className="min-h-[44px] shrink-0 rounded-lg bg-[#F4B400] px-4 text-xs font-bold text-[#0B1B5B] disabled:opacity-60"
      >
        {checking ? "Checking…" : "Retry"}
      </button>
    </div>
  );
}
