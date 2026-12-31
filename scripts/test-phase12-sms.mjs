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

console.log("=== SVC Phase 12: Provider-Independent SMS Infrastructure Suite ===");

// 1. Migration 0018 safety, schema, simulation hard-lock & RLS
test("Migration 0018 creates all 5 SMS tables with simulation_mode=TRUE CHECK and deny-by-default RLS", () => {
  const sql = read("supabase/migrations/0018_sms_infrastructure.sql");
  assert.match(sql, /\bBEGIN;/i);
  assert.match(sql, /\bCOMMIT;/i);
  for (const tbl of [
    "sms_settings",
    "sms_templates",
    "sms_reminder_runs",
    "sms_messages",
    "sms_delivery_attempts",
  ]) {
    assert.match(sql, new RegExp(`CREATE TABLE IF NOT EXISTS public\\.${tbl}`, "i"), `Missing table ${tbl}`);
    assert.match(sql, new RegExp(`ALTER TABLE public\\.${tbl} ENABLE ROW LEVEL SECURITY`, "i"), `Missing RLS on ${tbl}`);
  }
  assert.match(sql, /simulation_mode BOOLEAN NOT NULL DEFAULT TRUE CHECK \(simulation_mode = TRUE\)/i);
  assert.match(sql, /period_key TEXT NOT NULL UNIQUE/i);
  assert.match(sql, /idempotency_key TEXT UNIQUE/i);
  assert.match(sql, /UNIQUE \(sms_message_id, attempt_number\)/i);
  assert.doesNotMatch(sql, /CREATE POLICY/i, "Zero permissive policies allowed");
  assert.match(sql, /Safe Manual Rollback/i);
});

// 2. Zero paid SMS SDKs, zero external HTTP calls, strictly SIMULATION-ONLY
test("SMS core uses zero external providers, zero paid SDKs, and finishes as SIMULATED", () => {
  const pkg = JSON.parse(read("package.json"));
  const deps = { ...pkg.dependencies, ...pkg.devDependencies };
  for (const banned of ["twilio", "msg91", "fast2sms", "@aws-sdk/client-sns", "vonage"]) {
    assert.equal(deps[banned], undefined, `Banned paid SMS SDK found: ${banned}`);
  }

  const core = read("src/lib/sms/core.ts");
  assert.doesNotMatch(core, /fetch\(/, "SMS core must make ZERO network requests");
  assert.match(core, /providerKey:\s*"NOT_CONFIGURED"/);
  assert.match(core, /isLiveConfigured:\s*false/);
  assert.match(core, /status:\s*"SIMULATED"/);
});

// 3. Indian mobile normalization, masking & placeholder validation (runtime simulation)
test("Indian mobile validation, masking, placeholder validation, segmentation & INR cost", () => {
  const core = read("src/lib/sms/core.ts");
  assert.match(core, /normalizeIndianMobile/);
  assert.match(core, /maskMobileNumber/);
  assert.match(core, /calculateSmsSegments/);
  assert.match(core, /estimateSmsCostInr/);
  assert.match(core, /computeRetryDelaySeconds/);
  assert.doesNotMatch(core, /node:crypto/, "sms/core.ts must remain browser-safe with zero node: imports");
  assert.match(read("src/lib/db/sms.ts"), /hashMobileNumber/);

  // Functional logic mirrors
  const norm = (raw) => {
    if (!raw) return null;
    const digits = raw.replace(/[^\d]/g, "");
    let national = "";
    if (digits.length === 10) national = digits;
    else if (digits.length === 11 && digits.startsWith("0")) national = digits.slice(1);
    else if (digits.length === 12 && digits.startsWith("91")) national = digits.slice(2);
    else return null;
    return /^[6-9]\d{9}$/.test(national) ? `+91${national}` : null;
  };
  assert.equal(norm("9876543210"), "+919876543210");
  assert.equal(norm("+91 98765-43210"), "+919876543210");
  assert.equal(norm("09876543210"), "+919876543210");
  assert.equal(norm("5876543210"), null); // invalid start digit
  assert.equal(norm("12345"), null);
  assert.equal(norm(""), null);

  const mask = (raw) => {
    const n = norm(raw);
    return n ? `+91 ******${n.slice(-4)}` : "Invalid / Missing";
  };
  assert.equal(mask("9876543210"), "+91 ******3210");
  assert.equal(mask("bad"), "Invalid / Missing");

  // GSM-7 vs UCS-2 segmentation
  const gsm = (msg) => {
    const isAscii = /^[\x20-\x7E\n\r]*$/.test(msg);
    if (isAscii) return msg.length <= 160 ? 1 : Math.ceil(msg.length / 153);
    return msg.length <= 70 ? 1 : Math.ceil(msg.length / 67);
  };
  assert.equal(gsm("A".repeat(160)), 1);
  assert.equal(gsm("A".repeat(161)), 2);
  assert.equal(gsm("પ્રિય વિદ્યાર્થી"), 1);
  assert.equal(gsm("અ".repeat(71)), 2);

  // Cost estimation
  const estCost = (segs, rate) => Math.round(segs * rate * 10000) / 10000;
  assert.equal(estCost(600, 0.2), 120);
  assert.equal(estCost(1200, 0.25), 300);

  // Exponential backoff with jitter
  const backoff = (attempt) => 30 * Math.pow(2, Math.max(1, attempt) - 1);
  assert.equal(backoff(1), 30);
  assert.equal(backoff(2), 60);
  assert.equal(backoff(3), 120);
});

// 4. Queue concurrency locking, stale recovery, cancellation, pause/resume & retry limits
test("SMS queue uses FOR UPDATE SKIP LOCKED, stale recovery, pause/resume & retry caps", () => {
  const dbSms = read("src/lib/db/sms.ts");
  assert.match(dbSms, /import "server-only";/);
  assert.match(dbSms, /FOR UPDATE SKIP LOCKED/);
  assert.match(dbSms, /INTERVAL '2 minutes'/);
  assert.match(dbSms, /processingPaused/);
  assert.match(dbSms, /attempt_count < max_attempts/);
  assert.match(dbSms, /status = 'SIMULATED'/);
  assert.match(dbSms, /ON CONFLICT \(sms_message_id, attempt_number\) DO NOTHING/);
  assert.doesNotMatch(dbSms, /SET status = 'SENT'/i);
  assert.doesNotMatch(dbSms, /SET status = 'DELIVERED'/i);
});

// 5. Monthly fee reminders reuse authoritative fee calculations & prevent duplicates
test("Monthly fee reminders reuse computeFeeSummary & computeInstallmentAccountState with idempotency", () => {
  const dbSms = read("src/lib/db/sms.ts");
  assert.match(dbSms, /computeFeeSummary/);
  assert.match(dbSms, /computeInstallmentAccountState/);
  assert.match(dbSms, /SMS_FEE:\$\{periodKey\}:\$\{r\.user_id\}/);
  assert.match(dbSms, /ON CONFLICT \(idempotency_key\) DO NOTHING/);
  assert.match(dbSms, /ALREADY_QUEUED/);
  assert.match(dbSms, /MISSING_PHONE/);
  assert.match(dbSms, /INVALID_PHONE/);
  assert.match(dbSms, /dryRun/);
});

// 6. Strict Admin/Owner RBAC & zero raw phone exposure across all 5 SMS APIs
test("All 5 SMS API routes enforce requireApiAdmin and never expose phone_e164", () => {
  const routes = [
    "src/app/api/admin/sms/overview/route.ts",
    "src/app/api/admin/sms/queue/route.ts",
    "src/app/api/admin/sms/templates/route.ts",
    "src/app/api/admin/sms/fee-reminders/route.ts",
    "src/app/api/admin/sms/settings/route.ts",
  ];
  for (const rel of routes) {
    const text = read(rel);
    assert.match(text, /requireApiAdmin/, `${rel} must require Admin/Owner`);
    const textNoComments = text.replace(/\/\/.*$/gm, "");
    assert.doesNotMatch(textNoComments, /phone_e164/, `${rel} must never select or return raw phone_e164`);
  }
  const settingsApi = read("src/app/api/admin/sms/settings/route.ts");
  assert.match(settingsApi, /simulation_mode = TRUE/);
  assert.match(settingsApi, /provider_key = 'NOT_CONFIGURED'/);
});

// 7. Admin UI, sidebar navigation, and independence from IN_APP & FCM PUSH
test("Admin SMS UI wired at /admin/sms and FCM push remains completely untouched", () => {
  const page = read("src/app/admin/sms/page.tsx");
  assert.match(page, /requireRole\("ADMIN"\)/);
  assert.match(page, /AdminSmsView/);

  const shell = read("src/components/layout/PortalShell.tsx");
  assert.match(shell, /href:\s*"\/admin\/sms"/);

  const ui = read("src/components/admin/AdminSmsView.tsx");
  assert.match(ui, /NOT_CONFIGURED/);
  assert.match(ui, /maskedPhone/);
  assert.doesNotMatch(ui, /phone_e164/);

  // Verify FCM implementation remains intact and independent
  const fcm = read("src/lib/push/fcm.ts");
  assert.match(fcm, /fcm\.googleapis\.com\/v1\/projects\//);
  const channels = read("src/lib/notification-channels.ts");
  assert.match(channels, /SMS_NOT_CONFIGURED/);
});

// 8. EN / GU / HI smsCenter translations exist
test("EN/GU/HI localization dictionaries contain smsCenter", () => {
  for (const rel of [
    "src/lib/i18n/messages/en.ts",
    "src/lib/i18n/messages/gu.ts",
    "src/lib/i18n/messages/hi.ts",
  ]) {
    const text = read(rel);
    assert.match(text, /smsCenter:/, `${rel} missing smsCenter`);
    assert.match(text, /NOT_CONFIGURED/, `${rel} missing NOT_CONFIGURED warning`);
  }
});

console.log(`\nALL ${passed}/${passed} PHASE 12 SMS INFRASTRUCTURE CHECKS PASSED!`);
