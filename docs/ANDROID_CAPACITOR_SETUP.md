# SVC — Android & Capacitor Integration Guide (Phase 6A)

## Overview

Shree Vidhya Coaching Classes (SVC) uses **Capacitor 9** to wrap the hosted production Next.js 15.5 platform into a native Android application while sharing **one codebase, one backend, one PostgreSQL database, one authentication system, and all five user roles** (`OWNER`, `ADMIN`, `TEACHER`, `STUDENT`, `PARENT`).

| Field | Value |
|---|---|
| App Name | Shree Vidhya Coaching Classes |
| Application ID | `in.shreevidhya.svc` |
| Web Delivery Strategy | **Option A — Hosted HTTPS WebView** (`https://svc-three.vercel.app`) |
| Offline Fallback Shell | `capacitor-web/index.html` (Royal Indigo & Gold) |
| Android Platform | `android/` (`minSdkVersion = 26`, `compileSdkVersion = 37`, `targetSdkVersion = 37`) |
| Web Debug Bridge | Disabled (`webContentsDebuggingEnabled: false`) |
| Cleartext HTTP | Disabled (`cleartext: false`, `usesCleartextTraffic="false"`, `network_security_config.xml`) |

---

## Why Option A (Hosted HTTPS WebView)?

SVC relies on Next.js 15.5 App Router Server Components, `middleware.ts`, dynamic Route Handlers (`/api/*`), PostgreSQL (`postgres.js`), Supabase Private Storage signed URLs, and `HttpOnly` cookie sessions. Static export (`output: "export"`, Option B) is incompatible with this server architecture.

Option A guarantees:
- Zero duplicated backend, database, or auth code.
- Website updates go live instantly for Android users without rebuilding the APK.
- All server-side RBAC, CSRF/SameSite protections, CSP headers, and `HttpOnly` cookies stay intact.
- `capacitor-web/index.html` provides an explicit offline fallback screen when the device cannot reach `https://svc-three.vercel.app`.

---

## Installed Capacitor Packages

- `@capacitor/core`
- `@capacitor/cli` (devDependency)
- `@capacitor/android`
- `@capacitor/app` (hardware back button + lifecycle resume health check)
- `@capacitor/network` (Wi-Fi/mobile connectivity monitoring)
- `@capacitor/status-bar` (Royal Indigo `#0B1B5B` status bar, light icons)
- `@capacitor/splash-screen` (Royal Indigo launch splash screen)
- `@capacitor/browser` (safe external-browser opening for untrusted external links & signed downloads)

---

## Local Development Commands

```powershell
# Sync Capacitor config, plugins, and offline shell into android/
npm run cap:sync

# Open the Android project in Android Studio
npm run cap:open:android

# Run TypeScript check, Next.js build, and test suites
npm run typecheck
npm run build
```

### Android Studio & SDK Requirements

- **Android Studio** with bundled JDK (e.g., OpenJDK 21/25 inside Android Studio's `jbr/`).
- **Android SDK Platform 37** (or matching `android/variables.gradle`) and **Build-Tools 36.0.0+**.
- Set `JAVA_HOME` to Android Studio's `jbr` directory and `ANDROID_HOME` to `%LOCALAPPDATA%\Android\Sdk` when running Gradle from the command line:

```powershell
$env:JAVA_HOME = "C:\Program Files\Android\Android Studio1\jbr"
$env:ANDROID_HOME = "$env:LOCALAPPDATA\Android\Sdk"
cd android
.\gradlew.bat assembleDebug
```

Debug APK output: `android/app/build/outputs/apk/debug/app-debug.apk`.

---

## Native Bridge Behavior (`src/components/providers/NativeAppBridge.tsx`)

- **Inactive on ordinary browsers** (`!Capacitor.isNativePlatform()` returns immediately — zero web overhead).
- **Status bar & splash:** `#0B1B5B` Royal Indigo background, light icons, no overlay overlap, auto-hides splash once mounted.
- **Connectivity & backend reachability:** Combines `@capacitor/network` with safe idempotent `GET /api/health`. Distinguishes:
  1. Device offline (no Wi-Fi/mobile data).
  2. Device connected, but SVC backend unreachable.
  3. Online and healthy.
  Never retries POST/payment/financial mutations automatically.
- **Hardware back button:** Closes open dialogs (`[role="dialog"][aria-modal="true"]`) first → navigates `window.history.back()` on nested routes → exits cleanly only from root screens (`/`, `/login`, `/admin`, `/teacher`, `/student`, `/parent`).
- **External links & private downloads:** Links pointing outside `https://svc-three.vercel.app` (including short-lived signed Supabase Storage download URLs) open via `@capacitor/browser` so untrusted origins never access the WebView bridge.
- **Foreground resume:** Re-checks `/api/health` once when returning from background.

---

## Authentication, Cookies & Security

- Existing `HttpOnly`, `SameSite=Lax`, `Secure` cookie sessions (`svc_session`) are preserved untouched.
- No tokens or passwords are stored in `localStorage` or Capacitor Preferences.
- `android:allowBackup="false"` and `android:fullBackupContent="false"` prevent WebView session backups from leaking to cloud storage.
- `network_security_config.xml` enforces HTTPS-only system CA trust.
- Minimal permissions: `INTERNET` and `ACCESS_NETWORK_STATE` only (no camera, location, contacts, microphone, or broad storage permissions).
- Zero secrets, service-role keys, or database URLs are bundled in the Android project.

---

## Known Limitations & Phase 6B Prerequisites

- **Emulator / physical device testing** must be run in Android Studio (or on a USB-connected Android device) to verify WebView cookie persistence across full app restarts, soft-keyboard scrolling, 15 MB PDF/image file picking, and airplane-mode recovery.
- **Commercial hosting:** Before Play Store launch, upgrade or migrate from **Vercel Hobby** to a commercially permissible hosting plan (and lock the final production domain before signing).
- **Phase 6B (not started here):** Release keystore generation, Gradle release signing, ProGuard verification, and Play Store AAB build/listing.
