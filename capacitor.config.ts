import type { CapacitorConfig } from "@capacitor/cli";

const PRODUCTION_ORIGIN = "https://svc-in.vercel.app";

const config: CapacitorConfig = {
  appId: "in.shreevidhya.svc",
  appName: "SVC",
  webDir: "capacitor-web",
  backgroundColor: "#0B1B5B",
  server: {
    // Production Option A: hosted HTTPS Next.js app preserving SSR, API routes,
    // HttpOnly session cookies, and instant updates without rebuilding the binary.
    // capacitor-web/index.html serves as the bundled offline fallback shell.
    url: PRODUCTION_ORIGIN,
    cleartext: false,
    androidScheme: "https",
    allowNavigation: [
      "svc-in.vercel.app",
    ],
    errorPath: "index.html",
  },
  android: {
    allowMixedContent: false,
    captureInput: true,
    webContentsDebuggingEnabled: false,
    backgroundColor: "#0B1B5B",
  },
  plugins: {
    SplashScreen: {
      launchAutoHide: true,
      launchShowDuration: 1500,
      backgroundColor: "#0B1B5B",
      androidScaleType: "CENTER_CROP",
      showSpinner: false,
    },
    StatusBar: {
      style: "DARK",
      backgroundColor: "#0B1B5B",
      overlaysWebView: false,
    },
    SystemBars: {
      insetsHandling: "disable",
      style: "DARK",
    },
  },
};

export default config;
