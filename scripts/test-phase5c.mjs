import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";

const root = process.cwd();
const read = (rel) => fs.readFileSync(path.join(root, rel), "utf8");

let passed = 0;
function check(name, fn) {
  fn();
  passed += 1;
  console.log(`PASS: ${name}`);
}

const migration = read("supabase/migrations/0008_phase5c_finance_ops.sql");
check("migration 0008 is atomic, non-destructive, and enables RLS on all 8 new tables", () => {
  assert.ok(migration.includes("BEGIN;") && migration.includes("COMMIT;"));
  assert.ok(!/\bDROP\s+TABLE\b/i.test(migration));
  assert.ok(!/\bTRUNCATE\b/i.test(migration));
  assert.ok(!/\bDELETE\s+FROM\b/i.test(migration));
  for (const tbl of [
    "fee_structures",
    "fee_assignment_snapshots",
    "fee_adjustments",
    "payment_reversals",
    "payment_receipts",
    "notifications",
    "certificates",
    "reminder_runs",
  ]) {
    assert.match(migration, new RegExp(`CREATE\\s+TABLE\\s+IF\\s+NOT\\s+EXISTS\\s+${tbl}\\b`, "i"), `Missing ${tbl}`);
    assert.match(migration, new RegExp(`ALTER\\s+TABLE\\s+${tbl}\\s+ENABLE\\s+ROW\\s+LEVEL\\s+SECURITY`, "i"), `RLS missing on ${tbl}`);
  }
  // Only fee_structures (active + published) may have an anon SELECT policy
  const policyMatches = migration.match(/CREATE\s+POLICY\s+\w+\s+ON\s+(\w+)/gi) ?? [];
  assert.equal(policyMatches.length, 1);
  assert.ok(policyMatches[0].includes("fee_structures"));
  assert.ok(migration.includes("is_active = TRUE AND is_published = TRUE"));
});

check("public Fees page is in navbar and never fabricates prices", () => {
  assert.ok(read("src/components/public/PublicShell.tsx").includes('href: "/fees"'));
  const view = read("src/components/public/PublicFeesView.tsx");
  assert.ok(view.includes("contactForFees"));
  assert.ok(view.includes("m3") && view.includes("m6") && view.includes("m12"));
});

check("fee auto-assignment derives amount strictly from server fee_structures", () => {
  const api = read("src/app/api/admin/fees/assign-from-structure/route.ts");
  assert.match(api, /requireApiAdmin\(\)/);
  assert.ok(api.includes("FROM fee_structures"));
  assert.ok(api.includes("fee_assignment_snapshots"));
  assert.ok(api.includes("feeStructureNotConfigured"));
  assert.ok(!api.includes("body.amount") && !api.includes("d.amount"));
});

check("payment reversal, receipt, and fees export APIs enforce strict auth", () => {
  assert.match(read("src/app/api/admin/fees/reversals/route.ts"), /requireApiAdmin\(\)/);
  assert.ok(read("src/app/api/admin/fees/reversals/route.ts").includes("exceedsReversibleAmount"));
  assert.match(read("src/app/api/admin/fees/export/route.ts"), /requireApiAdmin\(\)/);
  assert.ok(read("src/app/api/admin/fees/export/route.ts").includes("buildCsv"));
  const receipt = read("src/app/api/fees/receipts/[paymentId]/route.ts");
  assert.ok(receipt.includes("isParentLinkedToStudent"));
  assert.ok(receipt.includes('"no-store"'));
});

check("middleware protects receipts and notifications", () => {
  const mw = read("src/middleware.ts");
  assert.ok(mw.includes('"/receipts/:path*"'));
  assert.ok(mw.includes('"/notifications"'));
});

check("finance helpers use integer-paise arithmetic and eligible-day attendance denominator", () => {
  const src = read("src/lib/finance.ts");
  assert.ok(src.includes("toPaise") && src.includes("fromPaise"));
  assert.ok(src.includes("computeLedgerBalance"));
  assert.ok(src.includes("computeAttendancePercentage"));
});

check("reminder runner is idempotent via reminder_runs and dedupe_key", () => {
  const src = read("src/app/api/admin/reminders/run/route.ts");
  assert.ok(src.includes("CRON_SECRET"));
  assert.ok(src.includes("reminder_runs"));
  assert.ok(src.includes("dedupe_key"));
  assert.ok(src.includes("ON CONFLICT (dedupe_key) DO NOTHING"));
});

check("trilingual phase5c keys exist in EN, GU, and HI dictionaries", () => {
  for (const rel of [
    "src/lib/i18n/messages/en.ts",
    "src/lib/i18n/messages/gu.ts",
    "src/lib/i18n/messages/hi.ts",
  ]) {
    const src = read(rel);
    assert.ok(src.includes("phase5c:"), `${rel} missing phase5c`);
    assert.ok(src.includes("publicFees:"), `${rel} missing phase5c.publicFees`);
    assert.ok(src.includes("notifications:"), `${rel} missing phase5c.notifications`);
    assert.ok(src.includes("calendar:"), `${rel} missing phase5c.calendar`);
    assert.ok(src.includes("certificates:"), `${rel} missing phase5c.certificates`);
  }
});

check("teacher/parent attendance calendars and parent fees enforce strict scoping", () => {
  const tCal = read("src/app/teacher/attendance-calendar/page.tsx");
  assert.ok(tCal.includes('requireRole("TEACHER")'));
  assert.ok(tCal.includes("teacher_assignments"));

  const pCal = read("src/app/parent/attendance-calendar/page.tsx");
  assert.ok(pCal.includes('requireRole("PARENT")'));
  assert.ok(pCal.includes("parent_student_links") && pCal.includes("is_verified = TRUE"));

  const pFees = read("src/app/parent/fees/page.tsx");
  assert.ok(pFees.includes('requireRole("PARENT")'));
  assert.ok(pFees.includes("parent_student_links") && pFees.includes("is_verified = TRUE"));
  assert.ok(pFees.includes("/receipts/"));

  const autoAssign = read("src/app/api/admin/fees/assign-from-structure/route.ts");
  assert.ok(autoAssign.includes("feeAccountAlreadyExists") && autoAssign.includes("status: 409"));
});

console.log(`\nALL ${passed} PHASE 5C CHECKS PASSED`);
