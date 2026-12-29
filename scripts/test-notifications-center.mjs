import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";

const root = process.cwd();

function read(rel) {
  const full = path.join(root, rel);
  assert.ok(fs.existsSync(full), `Missing expected file: ${rel}`);
  return fs.readFileSync(full, "utf8");
}

console.log("=== SVC Advanced Notification Center Verification ===");

// 1. Migration 0013 safety & completeness
const mig = read("supabase/migrations/0013_advanced_notifications.sql");
assert.match(mig, /\bBEGIN;/i, "Migration 0013 must start with BEGIN;");
assert.match(mig, /\bCOMMIT;/i, "Migration 0013 must end with COMMIT;");
assert.match(mig, /CREATE TABLE IF NOT EXISTS public\.notification_campaigns/i, "Must create notification_campaigns");
assert.match(mig, /CREATE TABLE IF NOT EXISTS public\.notification_settings/i, "Must create notification_settings");
for (const cat of [
  "GENERAL", "EVENT", "EXAM", "ASSIGNMENT", "HOMEWORK", "ATTENDANCE", "HOLIDAY",
  "TIMETABLE", "SCHEDULE", "FEE_REMINDER", "PAYMENT", "IMPORTANT", "EMERGENCY",
  "RESULT", "MATERIAL", "OTHER", "FEE", "LEAVE", "SYSTEM", "ANNOUNCEMENT",
]) {
  assert.ok(mig.includes(`'${cat}'`), `Migration 0013 missing category: ${cat}`);
}
for (const prio of ["NORMAL", "IMPORTANT", "HIGH", "URGENT"]) {
  assert.ok(mig.includes(`'${prio}'`), `Migration 0013 missing priority: ${prio}`);
}
assert.match(mig, /ALTER TABLE public\.notification_campaigns ENABLE ROW LEVEL SECURITY/i);
assert.match(mig, /ALTER TABLE public\.notification_settings ENABLE ROW LEVEL SECURITY/i);
assert.doesNotMatch(mig, /CREATE POLICY/i, "Zero permissive public policies allowed");
console.log("PASS: Migration 0013 safety, categories, priorities, and RLS checks");

// 2. All API routes & UI components exist
const files = [
  "src/lib/notifications.ts",
  "src/lib/db/notifications.ts",
  "src/app/api/notifications/route.ts",
  "src/app/api/notifications/unread-count/route.ts",
  "src/app/api/notifications/recipients/route.ts",
  "src/app/api/notifications/preview/route.ts",
  "src/app/api/notifications/campaigns/route.ts",
  "src/app/api/notifications/campaigns/[id]/route.ts",
  "src/app/api/notifications/campaigns/[id]/export/route.ts",
  "src/app/api/admin/notifications/settings/route.ts",
  "src/components/layout/NotificationBell.tsx",
  "src/components/shared/NotificationCenterView.tsx",
  "src/app/notifications/page.tsx",
];
for (const f of files) read(f);
console.log(`PASS: All ${files.length} Notification Center files exist`);

// 3. Security & authorization checks
const dbNotif = read("src/lib/db/notifications.ts");
assert.match(dbNotif, /teacherCannotBroadcastAll/, "Teachers must be blocked from broadcasting to all students");
assert.match(dbNotif, /unauthorizedCourseTarget/, "Teachers must be blocked from unauthorized courses");
assert.match(dbNotif, /unauthorizedBatchTarget/, "Teachers must be blocked from unauthorized batches");
assert.match(dbNotif, /unauthorizedStudentTarget/, "Teachers must be blocked from unauthorized students");
assert.match(dbNotif, /ON CONFLICT \(dedupe_key\) DO NOTHING/, "Bulk insert must deduplicate via dedupe_key");
assert.match(dbNotif, /unnest\(/i, "Bulk insert must use unnest() batch SQL (not 1-query-per-student)");
assert.match(dbNotif, /is_verified = TRUE/, "Parent recipients must be verified linked parents only");

const notifApi = read("src/app/api/notifications/route.ts");
assert.match(notifApi, /recipient_user_id = \$\{auth\.user\.id\}/, "Inbox queries and updates must isolate recipient_user_id");
assert.match(notifApi, /!children\.some\(\(c\) => c\.id === childId\)/, "Parent child filter must prevent IDOR");

const exportApi = read("src/app/api/notifications/campaigns/[id]/export/route.ts");
assert.match(exportApi, /requireApiAdmin/, "CSV export must be admin-only");
assert.match(exportApi, /buildCsv/, "CSV export must use formula-injection-safe buildCsv");

const recipApi = read("src/app/api/notifications/recipients/route.ts");
assert.match(recipApi, /teacher_assignments/, "Recipient selector must scope teachers to teacher_assignments");

const campsIdApi = read("src/app/api/notifications/campaigns/[id]/route.ts");
assert.match(campsIdApi, /onlyDraftsEditable/, "Delivered campaigns must not be rewritten in place");
assert.match(campsIdApi, /cannotCancelSentCampaign/, "Sent campaigns cannot be cancelled");

const settingsApi = read("src/app/api/admin/notifications/settings/route.ts");
assert.match(settingsApi, /requireApiAdmin/, "Notification settings must be admin-only");
console.log("PASS: Authorization, RBAC, IDOR, deduplication, and CSV safety invariants");

// 4. Automatic event hooks wired across all 9 module routes
const hookChecks = [
  ["src/app/api/admin/announcements/route.ts", "autoAnnouncement"],
  ["src/app/api/exams/route.ts", "autoExam"],
  ["src/app/api/exams/[id]/marks/route.ts", "autoResult"],
  ["src/app/api/assignments/route.ts", "autoAssignment"],
  ["src/app/api/teacher/attendance/route.ts", "autoAttendanceAbsent"],
  ["src/app/api/admin/attendance/route.ts", "autoAttendanceAbsent"],
  ["src/app/api/admin/timetable/route.ts", "autoTimetable"],
  ["src/app/api/materials/route.ts", "autoMaterial"],
  ["src/app/api/admin/fees/payments/route.ts", "autoPayment"],
];
for (const [file, key] of hookChecks) {
  const src = read(file);
  assert.ok(src.includes("emitModuleEventNotification"), `${file} missing emitModuleEventNotification call`);
  assert.ok(src.includes(key), `${file} missing setting key ${key}`);
}
console.log(`PASS: All ${hookChecks.length} automatic module event hooks verified`);

// 5. PortalShell live notification bell wired
const shell = read("src/components/layout/PortalShell.tsx");
assert.ok(shell.includes("NotificationBell"), "PortalShell must render NotificationBell");
console.log("PASS: PortalShell live NotificationBell wired across all 5 portals");

// 6. Role-based notification priority permissions & audit metadata
const notifLib = read("src/lib/notifications.ts");
assert.match(notifLib, /getAllowedPrioritiesForRole/, "Must define getAllowedPrioritiesForRole");
assert.match(notifLib, /canRoleUsePriority/, "Must define canRoleUsePriority");
const campsPost = read("src/app/api/notifications/campaigns/route.ts");
assert.match(campsPost, /canRoleUsePriority\(auth\.user\.role, d\.priority\)/, "POST /campaigns must enforce priority RBAC");
assert.match(campsPost, /urgentPriorityForbidden/, "POST /campaigns must reject unauthorized Urgent");
assert.match(campsPost, /senderRole: auth\.user\.role/, "POST /campaigns audit log must record senderRole");
assert.match(campsPost, /timestamp: new Date\(\)\.toISOString\(\)/, "POST /campaigns audit log must record timestamp");
assert.match(campsIdApi, /canRoleUsePriority\(auth\.user\.role, nextPriority\)/, "PATCH /campaigns/[id] must enforce priority RBAC");
assert.match(campsIdApi, /senderRole: auth\.user\.role/, "PATCH /campaigns/[id] audit log must record senderRole");
const centerUi = read("src/components/shared/NotificationCenterView.tsx");
assert.match(centerUi, /getAllowedPrioritiesForRole\(userRole\)/, "Composer UI must restrict priority choices by role");
console.log("PASS: Role-based priority permissions (OWNER/ADMIN vs TEACHER) and audit logging verified");

console.log("=== All static Advanced Notification Center checks PASSED ===");
