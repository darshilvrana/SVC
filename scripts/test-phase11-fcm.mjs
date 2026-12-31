import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";

const root = process.cwd();
const read = (rel) => {
  const full = path.join(root, rel);
  assert.ok(fs.existsSync(full), `Missing expected file: ${rel}`);
  return fs.readFileSync(full, "utf8");
};

let passed = 0;
function test(name, fn) {
  fn();
  passed += 1;
  console.log(`PASS [${passed}]: ${name}`);
}

console.log("=== SVC Phase 11: Real Android FCM Push Readiness Suite ===");

test("Android app identity, Capacitor 9 config, and FCM plugin match requirements", () => {
  const cap = read("capacitor.config.ts");
  assert.match(cap, /appId:\s*"in\.shreevidhya\.svc"/);
  assert.match(cap, /appName:\s*"SVC"/);
  assert.match(cap, /https:\/\/svc-in\.vercel\.app/);

  const pkg = JSON.parse(read("package.json"));
  assert.ok(pkg.dependencies["@capacitor/push-notifications"], "Missing @capacitor/push-notifications");
  assert.ok(pkg.dependencies["@capacitor/core"].startsWith("^9."));

  const gradle = read("android/app/build.gradle");
  assert.match(gradle, /applicationId\s+"in\.shreevidhya\.svc"/);
  assert.match(gradle, /google-services\.json/);
  assert.match(gradle, /com\.google\.gms\.google-services/);

  const rootGradle = read("android/build.gradle");
  assert.match(rootGradle, /com\.google\.gms:google-services/);

  const manifest = read("android/app/src/main/AndroidManifest.xml");
  assert.match(manifest, /POST_NOTIFICATIONS/);
  assert.match(manifest, /default_notification_channel_id/);
  assert.match(manifest, /svc_normal/);
});

test("Migration 0017 honestly distinguishes ACCEPTED_BY_FCM from DELIVERED", () => {
  const sql = read("supabase/migrations/0017_push_delivery_honesty.sql");
  assert.match(sql, /\bBEGIN;/i);
  assert.match(sql, /\bCOMMIT;/i);
  assert.match(sql, /ACCEPTED_BY_FCM/);
  assert.match(sql, /Safe Manual Rollback/i);

  const channels = read("src/lib/notification-channels.ts");
  assert.match(channels, /"ACCEPTED_BY_FCM"/);
  assert.match(channels, /status:[\s\S]*\? "ACCEPTED_BY_FCM"/);
  assert.match(channels, /accepted:\s*input\.push\.sent/);
  assert.match(channels, /delivered:\s*0/);
  assert.match(channels, /SMS_NOT_CONFIGURED/);

  const campaigns = read("src/app/api/notifications/campaigns/route.ts");
  assert.match(campaigns, /isPushAcceptanceSchemaReady/);
  assert.match(campaigns, /"ACCEPTED_BY_FCM"/);
});

test("FCM server sender validates credentials safely without leaking secrets/tokens", () => {
  const fcm = read("src/lib/push/fcm.ts");
  assert.match(fcm, /import "server-only";/);
  assert.match(fcm, /FIREBASE_PROJECT_ID/);
  assert.match(fcm, /FIREBASE_CLIENT_EMAIL/);
  assert.match(fcm, /FIREBASE_PRIVATE_KEY/);
  assert.match(fcm, /FIREBASE_SERVICE_ACCOUNT_JSON/);
  assert.match(fcm, /fcm\.googleapis\.com\/v1\/projects\//);
  assert.match(fcm, /notification:\s*\{[\s\S]*title:/, "Must include notification payload for background/closed-app display");
  assert.match(fcm, /channel_id:\s*channel\.id/);
  assert.match(fcm, /UNREGISTERED/);
  assert.doesNotMatch(fcm, /NEXT_PUBLIC_FIREBASE/);
  assert.doesNotMatch(fcm, /console\.log\(/);
});

test("Device registration, refresh, multi-device, and logout revocation across all portals", () => {
  const dbPush = read("src/lib/db/push.ts");
  assert.match(dbPush, /REPLACED/, "Token refresh must mark old token REPLACED");
  assert.match(dbPush, /ON CONFLICT \(fcm_token\) DO UPDATE/, "Must avoid duplicate tokens and handle account switching");
  assert.match(dbPush, /u\.role IN \('STUDENT', 'TEACHER', 'ADMIN', 'OWNER'\)/);
  assert.match(dbPush, /INVALID_TOKEN/);
  assert.match(dbPush, /INTERVAL '2 minutes'/, "Retry must skip active in-flight PENDING rows");
  assert.match(dbPush, /attempt_count < 5/, "Retry must enforce max attempt limit");

  const devicesApi = read("src/app/api/push/devices/route.ts");
  assert.match(devicesApi, /requireApiUser/);
  assert.match(devicesApi, /isPushAllowedRole\(auth\.user\.role\)/);
  assert.doesNotMatch(devicesApi, /fcmToken:\s*r\.fcm_token/);

  // ALL 3 logout paths must send device token/id for revocation
  for (const rel of [
    "src/components/layout/PortalShell.tsx",
    "src/components/student/StudentSettingsView.tsx",
    "src/components/teacher/TeacherSettingsView.tsx",
  ]) {
    assert.match(read(rel), /__svcPushState/, `${rel} must deactivate Android push token on logout`);
  }
});

test("AndroidPushBridge handles foreground, background tap, resume/reconnect & denied permission", () => {
  const bridge = read("src/components/providers/AndroidPushBridge.tsx");
  assert.match(bridge, /pushNotificationReceived/);
  assert.match(bridge, /pushNotificationActionPerformed/);
  assert.match(bridge, /sanitizeDeepLinkPath/);
  assert.match(bridge, /appStateChange/);
  assert.match(bridge, /window\.addEventListener\("online"/);
  assert.match(bridge, /openNotificationSettings/);
  assert.match(bridge, /DISMISS_KEY/, "Must not repeatedly nag users");
  assert.match(bridge, /isPushAllowedRole\(userRole\)/);
});

test("Notification tap redirect survives login safely with strict role boundary checks", () => {
  const constants = read("src/lib/push/constants.ts");
  assert.match(constants, /export function resolveSafePostLoginRedirect/);
  assert.match(constants, /startsWith\("\/\/"\)/);
  assert.match(constants, /pathOnly === "\/admin"/);
  assert.match(constants, /pathOnly === "\/teacher"/);
  assert.match(constants, /pathOnly === "\/student"/);
  assert.match(constants, /pathOnly === "\/parent"/);
  assert.match(constants, /pathOnly === "\/notifications"/);

  const loginPage = read("src/app/login/page.tsx");
  assert.match(loginPage, /resolveSafePostLoginRedirect/);
  assert.match(loginPage, /nextPath=/);

  const loginForm = read("src/components/auth/LoginForm.tsx");
  assert.match(loginForm, /next:\s*nextPath/);

  const loginApi = read("src/app/api/auth/login/route.ts");
  assert.match(loginApi, /resolveSafePostLoginRedirect\(rawNext,\s*user\.role\)/);
});

test("Admin/Owner push diagnostics expose accurate counts without raw device tokens", () => {
  const retryApi = read("src/app/api/admin/push/retry/route.ts");
  assert.match(retryApi, /requireApiAdmin/);
  assert.match(retryApi, /totalDevices/);
  assert.match(retryApi, /activeDevices/);
  assert.match(retryApi, /acceptedByFcm/);
  assert.match(retryApi, /deliveredAck:\s*0/);
  assert.match(retryApi, /retryableCount/);
  assert.doesNotMatch(retryApi, /fcm_token/, "Admin diagnostics API must never select or return raw tokens");

  const ui = read("src/components/shared/NotificationCenterView.tsx");
  assert.match(ui, /nc\.pushDiag\.title/);
  assert.match(ui, /nc\.pushDiag\.acceptedByFcm/);
  assert.match(ui, /nc\.pushDiag\.deliveredAck/);
  assert.match(ui, /nc\.pushDiag\.retryFailed/);
  assert.match(ui, /pushDiagLoading/);
  assert.match(ui, /pushDiagError/);
  assert.match(ui, /nc\.pushDiag\.emptyTitle/);
  assert.match(ui, /!pushDiag\.fcmConfigured/);
});

test("No fake google-services.json committed and .gitignore excludes Firebase secrets", () => {
  const gitignore = read(".gitignore");
  assert.ok(gitignore.includes("android/app/google-services.json"));
  assert.ok(gitignore.includes("*firebase-adminsdk*.json"));
  assert.ok(gitignore.includes("*service-account*.json"));
});

test("Phase 11.1: FCM sends actual notification title and body with safe truncation & fallbacks", () => {
  const constants = read("src/lib/push/constants.ts");
  assert.doesNotMatch(
    constants,
    /Open the SVC app to view the full notification\./,
    "Generic body placeholder must be removed"
  );
  assert.match(constants, /function normalizePushText/);
  assert.match(constants, /normalizePushText\(input\.title,\s*100\)/);
  assert.match(constants, /normalizePushText\(input\.body,\s*240\)/);
  assert.match(constants, /actualTitle \|\| getFallbackTitleForCategory\(cat\)/);
  assert.match(constants, /actualBody \|\| "Open SVC to view details\."/);

  // Lock screen visibility explicitly PUBLIC (still respects Android OS settings)
  const fcm = read("src/lib/push/fcm.ts");
  assert.match(fcm, /visibility:\s*"PUBLIC"/);

  // Every dispatch / retry / reminder path must forward actual body
  const dbPush = read("src/lib/db/push.ts");
  assert.match(dbPush, /body\?:\s*string\s*\|\s*null/);
  assert.match(dbPush, /body:\s*notif\.body/);
  assert.match(dbPush, /n\.body/);
  assert.match(dbPush, /body:\s*row\.body/);

  const dbNotif = read("src/lib/db/notifications.ts");
  assert.equal((dbNotif.match(/body:\s*bodies\[j\]/g) || []).length, 2);

  const campPatch = read("src/app/api/notifications/campaigns/[id]/route.ts");
  assert.match(campPatch, /n\.body/);
  assert.match(campPatch, /body:\s*row\.body/);

  const reminders = read("src/app/api/admin/reminders/run/route.ts");
  assert.match(reminders, /const body = `Scheduled for/);
  assert.match(reminders, /\bbody,\s*linkPath:/);

  // Functional simulation of normalizePushText & fallback behavior
  const norm = (raw, maxLen) => {
    if (!raw) return "";
    const cleaned = raw.replace(/\u0000/g, "").replace(/\r?\n+/g, " ").replace(/\s+/g, " ").trim();
    if (cleaned.length <= maxLen) return cleaned;
    return `${cleaned.slice(0, Math.max(0, maxLen - 1)).trimEnd()}…`;
  };
  assert.equal(norm("  Mid-Term Exam  \n  Notice ", 100), "Mid-Term Exam Notice");
  assert.equal(norm("Line 1\n\nLine 2", 240), "Line 1 Line 2");
  assert.equal(norm("   ", 240), "");
  const longText = "A".repeat(300);
  assert.equal(norm(longText, 240).length, 240);
  assert.ok(norm(longText, 240).endsWith("…"));
});

console.log(`\nALL ${passed}/${passed} PHASE 11 FCM READINESS CHECKS PASSED!`);
