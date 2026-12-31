import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";

const root = process.cwd();

function read(rel) {
  const full = path.join(root, rel);
  assert.ok(fs.existsSync(full), `Missing expected file: ${rel}`);
  return fs.readFileSync(full, "utf8");
}

console.log("=== SVC Phase 6B Android FCM Push Verification ===");

// 1. Migration 0014 safety & strict role scope
const mig = read("supabase/migrations/0014_android_push_notifications.sql");
assert.match(mig, /\bBEGIN;/i);
assert.match(mig, /\bCOMMIT;/i);
assert.match(mig, /CHECK\s*\(\s*user_role\s+IN\s*\('STUDENT',\s*'TEACHER',\s*'ADMIN',\s*'OWNER'\)\s*\)/i);
assert.doesNotMatch(mig, /'PARENT'/, "Migration 0014 must NOT allow PARENT role");
assert.match(mig, /fcm_token\s+TEXT\s+NOT\s+NULL\s+UNIQUE/i);
assert.match(mig, /dedupe_key\s+TEXT\s+UNIQUE/i);
assert.match(mig, /ALTER TABLE public\.push_device_tokens ENABLE ROW LEVEL SECURITY/i);
assert.match(mig, /ALTER TABLE public\.push_delivery_logs ENABLE ROW LEVEL SECURITY/i);
assert.doesNotMatch(mig, /CREATE POLICY/i);
console.log("PASS: Migration 0014 safety, STUDENT/TEACHER/ADMIN/OWNER scope, and RLS");

// 2. Gitignore blocks Firebase secrets & google-services.json
const gitignore = read(".gitignore");
assert.ok(gitignore.includes("android/app/google-services.json"));
assert.ok(gitignore.includes("*firebase-adminsdk*.json"));
assert.ok(gitignore.includes("*service-account*.json"));
console.log("PASS: .gitignore excludes google-services.json and service-account keys");

// 3. Shared constants, 4 channels, privacy-safe payload & deep-link sanitizer
const constants = read("src/lib/push/constants.ts");
assert.match(constants, /PUSH_ALLOWED_ROLES\s*=\s*\["STUDENT",\s*"TEACHER",\s*"ADMIN",\s*"OWNER"\]/);
for (const ch of ["svc_normal", "svc_important", "svc_high", "svc_urgent"]) {
  assert.ok(constants.includes(`id: "${ch}"`), `Missing Android channel: ${ch}`);
}
assert.match(constants, /startsWith\("\/\/"\)/, "Must block protocol-relative open redirects");
assert.match(constants, /buildSafePushContent/, "Must provide privacy-safe minimal lockscreen payload");
console.log("PASS: Push constants, 4 priority channels, and deep-link sanitization");

// 4. Server-only FCM HTTP v1 sender (no secrets in client/logs)
const fcm = read("src/lib/push/fcm.ts");
assert.match(fcm, /import "server-only";/, "fcm.ts must be marked server-only");
assert.match(fcm, /fcm\.googleapis\.com\/v1\/projects\//, "Must use official FCM HTTP v1");
assert.match(fcm, /FCM_NOT_CONFIGURED/, "Must report SKIPPED honestly when unconfigured");
assert.match(fcm, /UNREGISTERED/, "Must detect expired/invalid FCM tokens");
assert.doesNotMatch(fcm, /NEXT_PUBLIC_FIREBASE/, "Must NEVER use NEXT_PUBLIC_ for server credentials");
assert.doesNotMatch(fcm, /console\.log\(/, "Must never log tokens/keys/credentials");
console.log("PASS: Server-only FCM HTTP v1 sender and secret protection");

// 5. DB layer & APIs
const dbPush = read("src/lib/db/push.ts");
assert.match(dbPush, /import "server-only";/);
assert.match(dbPush, /u\.role IN \('STUDENT', 'TEACHER', 'ADMIN', 'OWNER'\)/, "Must exclude PARENT from push dispatch");
assert.match(dbPush, /ON CONFLICT \(dedupe_key\) DO NOTHING/, "Must prevent duplicate push delivery");
assert.match(dbPush, /INVALID_TOKEN/, "Must clean up invalid tokens");
assert.match(dbPush, /FCM_NOT_CONFIGURED/, "Must never fake SENT status when unconfigured");

const devicesApi = read("src/app/api/push/devices/route.ts");
assert.match(devicesApi, /isPushAllowedRole\(auth\.user\.role\)/);
assert.match(devicesApi, /roleNotSupported/);
assert.doesNotMatch(devicesApi, /fcmToken:\s*r\.fcm_token/, "GET /api/push/devices must never expose raw tokens");

const retryApi = read("src/app/api/admin/push/retry/route.ts");
assert.match(retryApi, /requireApiAdmin/);
assert.match(retryApi, /CRON_SECRET/);

const logoutApi = read("src/app/api/auth/logout/route.ts");
assert.match(logoutApi, /deactivatePushDevice/);
console.log("PASS: Device APIs, logout deactivation, retry endpoint, and role enforcement");

// 6. Integrated with existing notification creation flows
for (const file of [
  "src/lib/db/notifications.ts",
  "src/app/api/notifications/campaigns/route.ts",
  "src/app/api/notifications/campaigns/[id]/route.ts",
  "src/app/api/admin/reminders/run/route.ts",
]) {
  assert.ok(read(file).includes("dispatchPushForNotifications"), `${file} must dispatch FCM push`);
}
console.log("PASS: All notification flows dispatch FCM pushes after DB commit");

// 7. Android manifest, channels, bridge & PortalShell exclusion of PARENT
const manifest = read("android/app/src/main/AndroidManifest.xml");
assert.ok(manifest.includes("android.permission.POST_NOTIFICATIONS"));
assert.ok(manifest.includes("com.google.firebase.messaging.default_notification_channel_id"));
assert.ok(manifest.includes('android:value="svc_normal"'));

const mainAct = read("android/app/src/main/java/in/shreevidhya/svc/MainActivity.java");
for (const ch of ["svc_normal", "svc_important", "svc_high", "svc_urgent"]) {
  assert.ok(mainAct.includes(`"${ch}"`), `MainActivity missing channel ${ch}`);
}
assert.ok(mainAct.includes("onNewIntent"));
assert.ok(mainAct.includes("SvcAndroidSettings"));

const shell = read("src/components/layout/PortalShell.tsx");
assert.ok(shell.includes('portal !== "parent" && <AndroidPushBridge userRole={user.role} />'));
console.log("PASS: Android manifest, native channels, deep links, and PARENT UI exclusion");

console.log("=== All Phase 6B static Android FCM Push checks PASSED ===");
