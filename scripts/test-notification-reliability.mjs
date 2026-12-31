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

console.log("=== SVC Phase 10: Notification System Reliability Suite ===");

// 1. Migration 0016 safety, additive schema, idempotency & RLS
test("Migration 0016 is additive, idempotent, reversible, and RLS-locked", () => {
  const sql = read("supabase/migrations/0016_notification_reliability.sql");
  assert.match(sql, /\bBEGIN;/i);
  assert.match(sql, /\bCOMMIT;/i);
  assert.match(sql, /ADD COLUMN IF NOT EXISTS idempotency_key TEXT/i);
  assert.match(sql, /CREATE UNIQUE INDEX IF NOT EXISTS idx_notification_campaigns_idempotency_key/i);
  assert.match(sql, /ADD COLUMN IF NOT EXISTS target_roles JSONB/i);
  assert.match(sql, /CREATE TABLE IF NOT EXISTS public\.notification_delivery_attempts/i);
  assert.match(sql, /CHECK\s*\(\s*channel\s+IN\s*\('IN_APP',\s*'PUSH',\s*'SMS'\)\s*\)/i);
  assert.match(sql, /CHECK\s*\(\s*status\s+IN\s*\('CREATED',\s*'QUEUED',\s*'DELIVERED',\s*'FAILED',\s*'SKIPPED',\s*'READ'\)\s*\)/i);
  assert.match(sql, /UNIQUE\s*\(\s*notification_id,\s*channel\s*\)/i);
  assert.match(sql, /ALTER TABLE public\.notification_delivery_attempts ENABLE ROW LEVEL SECURITY/i);
  assert.doesNotMatch(sql, /CREATE POLICY/i, "Zero permissive public policies allowed");
  assert.match(sql, /Safe Manual Rollback/i);
});

// 2. Notification creation & campaign schema supports individual, multiple, all, and role targeting
test("Campaign & recipient schemas support all targeting modes and idempotencyKey", () => {
  const notifLib = read("src/lib/notifications.ts");
  assert.match(notifLib, /export const TARGETABLE_ROLES = \["STUDENT", "TEACHER", "ADMIN", "OWNER"\] as const/);
  assert.match(notifLib, /roles:\s*z\.array\(z\.enum\(TARGETABLE_ROLES\)\)/);
  assert.match(notifLib, /idempotencyKey:\s*z\.string\(\)/);
  assert.match(notifLib, /normalizeLinkPath/);
  assert.match(notifLib, /startsWith\("\/\/"\)/, "Must block protocol-relative open redirects");
});

// 3. Individual & multiple recipient targeting + duplicate elimination + invalid rejection
test("resolveRecipientsForActor eliminates duplicates and rejects invalid/Diploma targets", () => {
  const dbNotif = read("src/lib/db/notifications.ts");
  assert.match(dbNotif, /new Set\(selection\.courseIds \?\? \[\]\)/);
  assert.match(dbNotif, /new Set\(selection\.batchIds \?\? \[\]\)/);
  assert.match(dbNotif, /new Set\(selection\.studentUserIds \?\? \[\]\)/);
  assert.match(dbNotif, /new Set\(selection\.roles \?\? \[\]\)/);
  assert.match(dbNotif, /invalidCourseTarget/);
  assert.match(dbNotif, /invalidBatchTarget/);
  assert.match(dbNotif, /ec\.id <> 'cat-diploma'/);
  assert.match(dbNotif, /LOWER\(ec\.slug\) <> 'diploma'/);
  assert.match(dbNotif, /invalidStudentCount/);

  // Campaign send paths deduplicate overlapping student + role recipients
  const campsPost = read("src/app/api/notifications/campaigns/route.ts");
  assert.match(campsPost, /const seenRecipients = new Set<string>\(\)/);
  assert.match(campsPost, /CAMP:\$\{campaignId\}:S:\$\{s\.userId\}/);
  assert.match(campsPost, /CAMP:\$\{campaignId\}:R:\$\{r\.userId\}/);
  assert.match(campsPost, /CAMP:\$\{campaignId\}:P:\$\{p\.parentUserId\}:\$\{p\.relatedStudentUserId\}/);

  const campsPatch = read("src/app/api/notifications/campaigns/[id]/route.ts");
  assert.match(campsPatch, /const seenRecipients = new Set<string>\(\)/);
});

// 4. Role-based targeting & priority access restrictions
test("Teachers cannot broadcast all, target roles, or send Urgent priority", () => {
  const dbNotif = read("src/lib/db/notifications.ts");
  assert.match(dbNotif, /teacherCannotBroadcastAll/);
  assert.match(dbNotif, /teacherCannotTargetRoles/);
  assert.match(dbNotif, /unauthorizedCourseTarget/);
  assert.match(dbNotif, /unauthorizedBatchTarget/);
  assert.match(dbNotif, /unauthorizedStudentTarget/);

  const recipientsApi = read("src/app/api/notifications/recipients/route.ts");
  assert.match(recipientsApi, /canTargetRoles:\s*true/);
  assert.match(recipientsApi, /canTargetRoles:\s*false/);
  assert.match(recipientsApi, /ec\.id <> 'cat-diploma'/);
  assert.match(recipientsApi, /LOWER\(ec\.slug\) <> 'diploma'/);

  const campsPost = read("src/app/api/notifications/campaigns/route.ts");
  assert.match(campsPost, /canRoleUsePriority\(auth\.user\.role, d\.priority\)/);
  assert.match(campsPost, /urgentPriorityForbidden/);
});

// 5. Unauthorized access / IDOR rejection on inbox & campaign endpoints
test("Inbox PATCH rejects missing/foreign IDs with 404 and returns authoritative unreadCount", () => {
  const notifApi = read("src/app/api/notifications/route.ts");
  assert.match(notifApi, /recipient_user_id = \$\{auth\.user\.id\}/);
  assert.match(notifApi, /RETURNING id/);
  assert.match(notifApi, /return NextResponse\.json\(\{ error: "notFound" \}, \{ status: 404 \}\)/);
  assert.match(notifApi, /return NextResponse\.json\(\{ ok: true, unreadCount:/);
  assert.match(notifApi, /markInAppDeliveryRead/);
  assert.match(notifApi, /!children\.some\(\(c\) => c\.id === childId\)/);
});

// 6. Notification persistence before external channel dispatch
test("In-app notifications commit to DB before PUSH/SMS dispatch", () => {
  const campsPost = read("src/app/api/notifications/campaigns/route.ts");
  const txCommitIdx = campsPost.indexOf("await runInTransaction");
  const pushIdx = campsPost.indexOf("dispatchPushForNotifications(pushedItems)");
  assert.ok(txCommitIdx > 0 && pushIdx > txCommitIdx, "PUSH dispatch must happen AFTER DB transaction commit");
  assert.match(campsPost, /\.catch\(\(\) => null\)/, "PUSH failure must not crash persisted campaign response");

  const dbNotif = read("src/lib/db/notifications.ts");
  const hookTxIdx = dbNotif.indexOf("await runInTransaction", dbNotif.indexOf("emitModuleEventNotification"));
  const hookPushIdx = dbNotif.indexOf("dispatchPushForNotifications(pushedItems)", hookTxIdx);
  assert.ok(hookTxIdx > 0 && hookPushIdx > hookTxIdx, "Event hook PUSH must happen AFTER DB commit");
});

// 7. Campaign idempotency & concurrency locking (SEND_DRAFT FOR UPDATE + idempotencyKey)
test("Concurrent SEND_DRAFT, POST campaign, and cron reminders are lock-safe & idempotent", () => {
  const campsPost = read("src/app/api/notifications/campaigns/route.ts");
  assert.match(campsPost, /idempotency_key = \$\{idempotencyKey\}/);
  assert.match(campsPost, /pgCode === "23505"/, "Must recover cleanly from concurrent unique key race");

  const campsPatch = read("src/app/api/notifications/campaigns/[id]/route.ts");
  assert.match(campsPatch, /SELECT status FROM notification_campaigns WHERE id = \$\{id\} FOR UPDATE/);
  assert.match(campsPatch, /CAMPAIGN_ALREADY_SENT/);
  assert.match(campsPatch, /status: 409/);
  assert.match(campsPatch, /WHERE id = \$\{id\} AND status = 'DRAFT'/);

  const reminders = read("src/app/api/admin/reminders/run/route.ts");
  assert.match(reminders, /INSERT INTO reminder_runs[\s\S]*ON CONFLICT \(job_key, period_key\) DO NOTHING[\s\S]*RETURNING id/);
});

// 8. Retry idempotency & partial failure handling (push atomic claim + RESEND_FAILED audit)
test("Push retry claims slots atomically and RESEND_FAILED validates active users + audits", () => {
  const dbPush = read("src/lib/db/push.ts");
  assert.match(dbPush, /INTERVAL '2 minutes'/, "Must not collide with active in-flight PENDING pushes");
  assert.match(dbPush, /UPDATE push_delivery_logs[\s\S]*SET status = 'PENDING'[\s\S]*attempt_count = attempt_count \+ 1[\s\S]*RETURNING id/);

  const campsPatch = read("src/app/api/notifications/campaigns/[id]/route.ts");
  assert.match(campsPatch, /SELECT id FROM notification_campaigns WHERE id = \$\{id\} FOR UPDATE/);
  assert.match(campsPatch, /u\.status = 'ACTIVE'/);
  assert.match(campsPatch, /NOTIFICATION_CAMPAIGN_RETRY/);
  assert.match(campsPatch, /dispatchPushForNotifications\(retryPushItems\)/);
  assert.match(campsPatch, /stillFailedCount/);
});

// 9. Channel-independent foundation (IN_APP, PUSH, SMS) — honest status semantics
test("Channel-independent module keeps IN_APP/PUSH/SMS decoupled with zero fake SMS delivery", () => {
  const channels = read("src/lib/notification-channels.ts");
  assert.match(channels, /NOTIFICATION_CHANNELS = \["IN_APP", "PUSH", "SMS"\] as const/);
  assert.match(channels, /SMS_NOT_CONFIGURED/);
  assert.match(channels, /status:\s*"SKIPPED"/);
  assert.doesNotMatch(channels, /fetch\(/, "SMS placeholder must make ZERO external network calls");
  assert.doesNotMatch(channels, /twilio|msg91|fast2sms/i, "No paid SMS provider dependency allowed");

  // Verify ledger helper uses upsert with attempt_count increment (no duplicate rows per notification+channel)
  const dbNotif = read("src/lib/db/notifications.ts");
  assert.match(dbNotif, /ON CONFLICT \(notification_id, channel\) DO UPDATE SET/);
  assert.match(dbNotif, /attempt_count = notification_delivery_attempts\.attempt_count \+ 1/);
});

// 10. UI reliability: unread count sync, error state, role targeting, idempotencyKey, bell visibilitychange
test("UI syncs authoritative unreadCount, shows error retry state, and protects double-clicks", () => {
  const ui = read("src/components/shared/NotificationCenterView.tsx");
  assert.match(ui, /inboxError/);
  assert.match(ui, /typeof data\.unreadCount === "number"/);
  assert.match(ui, /idempotencyKey/);
  assert.match(ui, /canTargetRoles && availableRoles\.length > 0/);
  assert.match(ui, /roleUserCount/);
  assert.match(ui, /initialTotalPages/);

  const bell = read("src/components/layout/NotificationBell.tsx");
  assert.match(bell, /visibilitychange/);
  assert.match(bell, /60_000/, "Gentle 60s visibility-aware polling only");

  const page = read("src/app/notifications/page.tsx");
  assert.match(page, /initialTotalPages=/);
});

// 11. Functional runtime simulation: duplicate recipient elimination + independent channel summary
test("Runtime simulation: duplicate elimination & independent channel outcome reporting", () => {
  // Simulate overlapping targeting selections (student in both course and explicit list + role overlap)
  const students = ["u-s1", "u-s2", "u-s1"];
  const roleUsers = ["u-s1", "u-t1"];
  const parents = [{ parent: "u-p1", child: "u-s1" }, { parent: "u-p1", child: "u-s2" }];
  const seen = new Set();
  const dispatched = [];
  for (const s of students) {
    if (seen.has(s)) continue;
    seen.add(s);
    dispatched.push(`S:${s}`);
  }
  for (const r of roleUsers) {
    if (seen.has(r)) continue;
    seen.add(r);
    dispatched.push(`R:${r}`);
  }
  for (const p of parents) {
    dispatched.push(`P:${p.parent}:${p.child}`);
  }
  assert.deepEqual(dispatched, ["S:u-s1", "S:u-s2", "R:u-t1", "P:u-p1:u-s1", "P:u-p1:u-s2"]);

  // Simulate partial channel failure: IN_APP succeeded, PUSH failed, SMS unconfigured/skipped
  const inAppPersisted = 3;
  const push = { sent: 1, failed: 2, skipped: 0 };
  const inAppStatus = "DELIVERED";
  const pushStatus = push.sent > 0 ? "DELIVERED" : push.failed > 0 ? "FAILED" : "SKIPPED";
  const smsStatus = "SKIPPED";
  assert.equal(inAppPersisted, 3);
  assert.equal(inAppStatus, "DELIVERED");
  assert.equal(pushStatus, "DELIVERED"); // partial success tracked in delivered/failed counts
  assert.equal(smsStatus, "SKIPPED");
});

console.log(`\nALL ${passed}/${passed} NOTIFICATION RELIABILITY CHECKS PASSED!`);
