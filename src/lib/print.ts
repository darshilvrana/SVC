"use client";

type AndroidPrintWindow = Window & {
  SvcAndroidPrint?: {
    print?: (jobName: string) => void;
  };
};

/**
 * Triggers native Print / Save as PDF on both web browsers and the SVC Android APK.
 *
 * Inside Android WebView, standard `window.print()` is a no-op.
 * When `MainActivity` exposes `window.SvcAndroidPrint`, this opens Android's native
 * `PrintManager` dialog (allowing Print or Save as PDF in crisp A4 format).
 */
export function triggerPrint(jobName = "SVC Document"): void {
  if (typeof window === "undefined") return;
  const safeName =
    jobName.trim() || document.title?.trim() || "SVC Document";
  const bridge = (window as AndroidPrintWindow).SvcAndroidPrint;
  if (typeof bridge?.print === "function") {
    bridge.print(safeName);
    return;
  }
  window.print();
}
