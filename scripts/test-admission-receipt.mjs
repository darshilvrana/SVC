import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";

const root = process.cwd();

function read(rel) {
  const full = path.join(root, rel);
  assert.ok(fs.existsSync(full), `Missing expected file: ${rel}`);
  return fs.readFileSync(full, "utf8");
}

console.log("=== SVC Admission, Slogan & PDF Receipt Verification ===");

// 1. Migration 0012 safety checks
const migration = read("supabase/migrations/0012_admission_management.sql");
assert.match(migration, /\bBEGIN;/i, "Migration must start with BEGIN;");
assert.match(migration, /\bCOMMIT;/i, "Migration must end with COMMIT;");
assert.match(
  migration,
  /CREATE TABLE IF NOT EXISTS public\.admission_applications/i,
  "Migration must create admission_applications idempotently"
);
assert.match(
  migration,
  /CHECK\s*\(\s*last_exam_percentage\s*>=\s*0\s+AND\s+last_exam_percentage\s*<=\s*100\s*\)/i,
  "Migration must enforce 0..100 percentage check"
);
assert.match(
  migration,
  /ENABLE ROW LEVEL SECURITY/i,
  "Migration must enable RLS on admission_applications"
);
assert.doesNotMatch(
  migration,
  /CREATE POLICY/i,
  "Migration must stay deny-by-default with zero permissive public policies"
);
assert.match(
  migration,
  /idx_student_profiles_admission_app_unique/i,
  "Migration must enforce unique admission_application_id on student_profiles"
);
assert.match(
  migration,
  /idx_admission_applications_fingerprint/i,
  "Migration must index submission_fingerprint"
);
assert.match(
  migration,
  /converted_student_user_id\s+TEXT\s+UNIQUE/i,
  "Migration must enforce unique converted_student_user_id"
);
console.log("PASS: Migration 0012 safety checks");

// 2. Required routes & components exist
const requiredFiles = [
  "src/app/admission/page.tsx",
  "src/components/public/PublicAdmissionForm.tsx",
  "src/app/admin/admissions/page.tsx",
  "src/components/admin/AdminAdmissionsView.tsx",
  "src/app/api/admissions/route.ts",
  "src/app/api/admin/admissions/route.ts",
  "src/app/api/admin/admissions/[id]/route.ts",
  "src/app/api/admin/admissions/[id]/convert/route.ts",
  "src/app/api/fees/receipts/[paymentId]/pdf/route.ts",
  "src/components/shared/DownloadPdfButton.tsx",
  "src/lib/admissions.ts",
];
for (const file of requiredFiles) {
  read(file);
}
console.log(`PASS: All ${requiredFiles.length} admission/receipt files exist`);

// 3. Official slogan in EN/GU/HI
const en = read("src/lib/i18n/messages/en.ts");
const gu = read("src/lib/i18n/messages/gu.ts");
const hi = read("src/lib/i18n/messages/hi.ts");
assert.match(
  en,
  /Knowledge is the best wealth which cannot be stolen by anyone\./,
  "English dictionary must contain exact official slogan"
);
assert.match(gu, /slogan:\s*"/, "Gujarati dictionary must define brand.slogan");
assert.match(hi, /slogan:\s*"/, "Hindi dictionary must define brand.slogan");
console.log("PASS: Official slogan defined in EN/GU/HI");

// 4. All 5 required receipt labels in PDF route + receipt page
const pdfRoute = read("src/app/api/fees/receipts/[paymentId]/pdf/route.ts");
for (const label of ["Standard", "Date", "RECEIVED", "Receipt No.", "Signature"]) {
  assert.ok(
    pdfRoute.includes(label),
    `PDF receipt route missing required field label: ${label}`
  );
}
assert.match(
  pdfRoute,
  /Knowledge is the best wealth which cannot be stolen by anyone\./,
  "PDF receipt must include official SVC slogan"
);
assert.match(pdfRoute, /application\/pdf/, "PDF receipt must return application/pdf");
assert.match(pdfRoute, /Content-Disposition/, "PDF receipt must set Content-Disposition");
assert.match(pdfRoute, /isParentLinkedToStudent/, "PDF receipt must enforce parent-child auth");

const receiptPage = read("src/app/receipts/[paymentId]/page.tsx");
for (const key of [
  "t.admission.receiptStandard",
  "t.admission.receiptDate",
  "t.admission.receiptReceived",
  "t.admission.receiptNo",
  "t.admission.receiptSignature",
  "t.brand.slogan",
  "DownloadPdfButton",
]) {
  assert.ok(receiptPage.includes(key), `Receipt page missing: ${key}`);
}
console.log("PASS: Receipt PDF route and printable page contain all 5 required fields, slogan, and auth");

// 5. Public submission must NOT auto-create users; convert route locks FOR UPDATE
const publicApi = read("src/app/api/admissions/route.ts");
assert.doesNotMatch(
  publicApi,
  /INSERT INTO users/i,
  "Public admission submission must never create a login user"
);
const convertApi = read("src/app/api/admin/admissions/[id]/convert/route.ts");
assert.match(convertApi, /FOR UPDATE/i, "Convert route must lock admission row FOR UPDATE");
assert.match(convertApi, /ALREADY_CONVERTED/, "Convert route must reject duplicate conversions");
assert.match(convertApi, /MUST_APPROVE_FIRST/, "Convert route must require APPROVED status");
assert.match(
  convertApi,
  /findActiveBranchFeeStructure/,
  "Convert route must reuse authoritative fee catalog lookup"
);
console.log("PASS: Admission security & conversion invariants verified");

console.log("=== All static admission & receipt checks PASSED ===");
