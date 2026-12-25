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

const migration = read("supabase/migrations/0009_phase5c_hardening.sql");
check("migration 0009 is atomic, non-destructive, and enables RLS on login_rate_limits", () => {
  assert.ok(migration.includes("BEGIN;") && migration.includes("COMMIT;"));
  assert.ok(!/\bDROP\s+TABLE\b/i.test(migration));
  assert.ok(!/\bTRUNCATE\b/i.test(migration));
  assert.ok(migration.includes("CREATE TABLE IF NOT EXISTS login_rate_limits"));
  assert.ok(migration.includes("ALTER TABLE login_rate_limits ENABLE ROW LEVEL SECURITY"));
  assert.ok(migration.includes("idx_fee_payments_idempotency_key"));
  assert.ok(migration.includes("idx_fee_payments_unique_active_ref"));
});

check("next.config.ts sets hardened HTTP security headers and preserves poweredByHeader: false", () => {
  const cfg = read("next.config.ts");
  assert.ok(cfg.includes("poweredByHeader: false"));
  assert.ok(cfg.includes("X-Content-Type-Options"));
  assert.ok(cfg.includes("nosniff"));
  assert.ok(cfg.includes("X-Frame-Options"));
  assert.ok(cfg.includes("Referrer-Policy"));
  assert.ok(cfg.includes("Permissions-Policy"));
  assert.ok(cfg.includes("Content-Security-Policy"));
  assert.ok(cfg.includes("frame-ancestors 'none'"));
});

check("payment recording creates receipts, blocks duplicate references, and locks confirmed edits", () => {
  const create = read("src/app/api/admin/fees/payments/route.ts");
  assert.ok(create.includes("idempotencyKey"));
  assert.ok(create.includes("DUPLICATE_REFERENCE"));
  assert.ok(create.includes("payment_receipts"));
  assert.ok(create.includes("getAuthoritativeAccountBalance"));
  assert.ok(create.includes("status: 409"));

  const patch = read("src/app/api/admin/fees/payments/[id]/route.ts");
  assert.ok(patch.includes("CONFIRMED_PAYMENT_LOCKED"));
  assert.ok(patch.includes("useReversalForConfirmedPayment"));
  assert.ok(patch.includes("status: 409"));
});

check("shared PostgreSQL login rate limiter is wired into login route with graceful fallback", () => {
  const rl = read("src/lib/auth/rate-limit.ts");
  assert.ok(rl.includes("checkLoginRateLimitShared"));
  assert.ok(rl.includes("recordFailedLoginShared"));
  assert.ok(rl.includes("clearLoginRateLimitShared"));
  assert.ok(rl.includes("ON CONFLICT (rate_key) DO UPDATE"));

  const login = read("src/app/api/auth/login/route.ts");
  assert.ok(login.includes("checkLoginRateLimitShared"));
  assert.ok(login.includes("recordFailedLoginShared"));
  assert.ok(login.includes("clearLoginRateLimitShared"));
});

check("direct-to-Supabase signed upload APIs enforce auth, MIME, size, prefix, and magic bytes", () => {
  const sign = read("src/app/api/documents/signed-upload/route.ts");
  assert.match(sign, /requireApiUser\(\)/);
  assert.ok(sign.includes("MAX_MATERIAL_BYTES"));
  assert.ok(sign.includes("ALLOWED_MATERIAL_MIME_TYPES"));
  assert.ok(sign.includes("createSignedUploadTarget"));

  const fin = read("src/app/api/documents/finalize/route.ts");
  assert.match(fin, /requireApiUser\(\)/);
  assert.ok(fin.includes("authorizeDocumentUpload"));
  assert.ok(fin.includes("isExpectedUserDocumentStorageKey"));
  assert.ok(fin.includes("verifyUploadedObject"));
  assert.ok(fin.includes("deleteMaterialFile"));
});

check("teacher CSV export has no 100-record cap", () => {
  const src = read("src/app/api/admin/teachers/export/route.ts");
  assert.ok(!src.includes("pageSize: 100"));
  assert.ok(src.includes("buildCsv"));
});

check("multilingual print keys exist in EN, GU, and HI dictionaries", () => {
  for (const rel of [
    "src/lib/i18n/messages/en.ts",
    "src/lib/i18n/messages/gu.ts",
    "src/lib/i18n/messages/hi.ts",
  ]) {
    const src = read(rel);
    assert.ok(src.includes("print:"), `${rel} missing print`);
    assert.ok(src.includes("printSavePdf:"), `${rel} missing printSavePdf`);
    assert.ok(src.includes("reportCardTitle:"), `${rel} missing reportCardTitle`);
    assert.ok(src.includes("receiptTitle:"), `${rel} missing receiptTitle`);
    assert.ok(src.includes("parentFeesTitle:"), `${rel} missing parentFeesTitle`);
    assert.ok(src.includes("idCardsTitle:"), `${rel} missing idCardsTitle`);
  }
});

console.log(`\nALL ${passed} HARDENING CHECKS PASSED`);
