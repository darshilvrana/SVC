import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import { execSync } from "node:child_process";
import * as fontkit from "fontkit";
import { PDFDocument, rgb } from "pdf-lib";

let passed = 0;
async function test(name, fn) {
  await fn();
  console.log(`PASS ${name}`);
  passed++;
}

const read = (rel) => fs.readFileSync(path.join(process.cwd(), rel), "utf8");

// ---------- PART 1: Materials API Authorization ----------
await test("Part 1a: materials/[id] GET enforces deny-by-default RBAC for OWNER/ADMIN/STUDENT/TEACHER/PARENT", () => {
  const src = read("src/app/api/materials/[id]/route.ts");
  assert.match(src, /requireApiUser\(\)/);
  assert.match(src, /isAdminRole\(auth\.user\.role\)/);
  assert.match(src, /auth\.user\.role === "STUDENT"/);
  assert.match(src, /auth\.user\.role === "TEACHER"/);
  assert.match(src, /uploaded_by/);
  assert.match(src, /getTeacherAssignments\(auth\.user\.id,\s*true\)/);
  assert.match(src, /matchesTeacherAssignment\(assignments,\s*row\.course_id,\s*row\.batch_id\)/);
  assert.match(src, /auth\.user\.role === "PARENT"/);
  assert.match(src, /parent_student_links/);
  assert.match(src, /l\.is_verified = TRUE/);
  // Deny-by-default guard must precede any file/signed URL access inside GET
  const getBody = src.slice(src.indexOf("export async function GET"));
  const forbiddenIdx = getBody.indexOf("if (!allowed)");
  const signedIdx = getBody.indexOf("createSignedMaterialUrl(");
  const readIdx = getBody.indexOf("readMaterialFile(");
  assert.ok(forbiddenIdx > 0 && signedIdx > forbiddenIdx && readIdx > forbiddenIdx, "auth check must precede file access");
  // PATCH & DELETE remain admin-only
  const patchSlice = src.slice(src.indexOf("export async function PATCH"));
  assert.match(patchSlice, /requireApiAdmin\(\)/);
  const delSlice = src.slice(src.indexOf("export async function DELETE"));
  assert.match(delSlice, /requireApiAdmin\(\)/);
});

await test("Part 1b: materials collection GET includes OWNER and scopes TEACHER/PARENT/STUDENT", () => {
  const src = read("src/app/api/materials/route.ts");
  assert.match(src, /isAdminRole\(auth\.user\.role\)/);
  assert.doesNotMatch(src, /auth\.user\.role === "ADMIN"/);
  assert.match(src, /auth\.user\.role === "TEACHER"/);
  assert.match(src, /auth\.user\.role === "PARENT"/);
  assert.match(src, /if \(auth\.user\.role !== "STUDENT"\)/);
  assert.match(src, /l\.is_verified = TRUE/);
  assert.match(src, /matchesTeacherAssignment\(assignments,\s*m\.course_id,\s*m\.batch_id\)/);
});

// ---------- PART 2: Fee Payment PATCH Validation ----------
await test("Part 2a: fee payment PATCH enforces strict CONFIRMED immutability with integer paise", () => {
  const src = read("src/app/api/admin/fees/payments/[id]/route.ts");
  assert.match(src, /requireApiAdmin\(\)/);
  assert.match(src, /runInTransaction/);
  assert.match(src, /FROM fee_payments[\s\S]*?FOR UPDATE/);
  assert.match(src, /FROM fee_accounts[\s\S]*?FOR UPDATE/);
  assert.match(src, /toPaise\(existing\.amount\)/);
  assert.match(src, /toPaise\(d\.amount\) !== existingAmountP/);
  for (const field of [
    "amountChanged",
    "statusChanged",
    "descChanged",
    "methodChanged",
    "refChanged",
    "dateChanged",
    "planChanged",
    "instChanged",
  ]) {
    assert.ok(src.includes(field), `missing immutability check: ${field}`);
  }
  assert.match(src, /CONFIRMED_PAYMENT_LOCKED/);
  assert.match(src, /useReversalForConfirmedPayment/);
});

await test("Part 2b: fee payment PATCH validates installments, duplicates, receipt sync & audit log", () => {
  const src = read("src/app/api/admin/fees/payments/[id]/route.ts");
  assert.match(src, /DUPLICATE_REFERENCE/);
  assert.match(src, /getInstallmentAccountState\(tx,\s*existing\.fee_account_id\)/);
  assert.match(src, /validateInstallmentPayment\(currentState,/);
  assert.match(src, /getAuthoritativeAccountBalance\(tx,\s*existing\.fee_account_id\)/);
  assert.match(src, /UPDATE payment_receipts/);
  assert.match(src, /previousValue:/);
  assert.match(src, /newValue:/);
  assert.match(src, /INVALID_DATE/);
});

await test("Part 2c: updatePaymentSchema allows up to 2 decimals & validates plan/installment pairing", () => {
  const valSrc = read("src/lib/validation.ts");
  const idx = valSrc.indexOf("export const updatePaymentSchema");
  assert.ok(idx > 0);
  const block = valSrc.slice(idx, idx + 1500);
  assert.match(block, /maxTwoDecimals/);
  assert.match(block, /paymentPlanType:/);
  assert.match(block, /installmentNumber:/);
  assert.match(block, /installmentNumberMismatch/);
});

// ---------- PART 3: Gujarati/Hindi/English Receipt PDF ----------
await test("Part 3a: receipt PDF route uses embedded Unicode fonts and next.config traces font files", () => {
  const routeSrc = read("src/app/api/fees/receipts/[paymentId]/pdf/route.ts");
  assert.doesNotMatch(routeSrc, /StandardFonts/);
  assert.match(routeSrc, /createSvcPdfFonts/);
  assert.match(routeSrc, /drawMultilingualText/);
  assert.match(routeSrc, /truncatePdfText/);

  const nextCfg = read("next.config.ts");
  assert.match(nextCfg, /outputFileTracingIncludes/);
  assert.match(nextCfg, /src\/assets\/fonts\/\*\*\/\*/);
});

await test("Part 3b: real PDF generation embeds Noto Sans Latin + Gujarati + Devanagari cleanly", async () => {
  const fontDir = path.join(process.cwd(), "src", "assets", "fonts");
  const required = [
    "NotoSans-Regular.ttf",
    "NotoSans-Bold.ttf",
    "NotoSansGujarati-Regular.ttf",
    "NotoSansGujarati-Bold.ttf",
    "NotoSansDevanagari-Regular.ttf",
    "NotoSansDevanagari-Bold.ttf",
    "LICENSE.txt",
  ];
  for (const f of required) {
    const p = path.join(fontDir, f);
    assert.ok(fs.existsSync(p) && fs.statSync(p).size > 100, `missing font/license: ${f}`);
  }

  const pdfDoc = await PDFDocument.create();
  pdfDoc.registerFontkit(fontkit);
  const page = pdfDoc.addPage([595.28, 841.89]);

  const latinReg = await pdfDoc.embedFont(fs.readFileSync(path.join(fontDir, "NotoSans-Regular.ttf")), { subset: false });
  const latinBold = await pdfDoc.embedFont(fs.readFileSync(path.join(fontDir, "NotoSans-Bold.ttf")), { subset: false });
  const gujReg = await pdfDoc.embedFont(fs.readFileSync(path.join(fontDir, "NotoSansGujarati-Regular.ttf")), { subset: false });
  const gujBold = await pdfDoc.embedFont(fs.readFileSync(path.join(fontDir, "NotoSansGujarati-Bold.ttf")), { subset: false });
  const devReg = await pdfDoc.embedFont(fs.readFileSync(path.join(fontDir, "NotoSansDevanagari-Regular.ttf")), { subset: false });
  const devBold = await pdfDoc.embedFont(fs.readFileSync(path.join(fontDir, "NotoSansDevanagari-Bold.ttf")), { subset: false });

  // Verify glyph coverage explicitly (real fontkit glyph IDs, not .notdef = 0)
  const fkLatin = fontkit.create(fs.readFileSync(path.join(fontDir, "NotoSans-Regular.ttf")));
  const fkGuj = fontkit.create(fs.readFileSync(path.join(fontDir, "NotoSansGujarati-Regular.ttf")));
  const fkDev = fontkit.create(fs.readFileSync(path.join(fontDir, "NotoSansDevanagari-Regular.ttf")));

  assert.ok(fkLatin.hasGlyphForCodePoint("A".codePointAt(0)), "Latin A glyph missing");
  assert.ok(fkLatin.hasGlyphForCodePoint("₹".codePointAt(0)), "INR symbol ₹ glyph missing");
  assert.ok(fkGuj.hasGlyphForCodePoint("ગ".codePointAt(0)), "Gujarati ગ glyph missing");
  assert.ok(fkGuj.hasGlyphForCodePoint("ુ".codePointAt(0)), "Gujarati matra ુ glyph missing");
  assert.ok(fkGuj.hasGlyphForCodePoint(" ".codePointAt(0)), "Gujarati font space glyph missing");
  assert.ok(fkDev.hasGlyphForCodePoint("ह".codePointAt(0)), "Devanagari ह glyph missing");
  assert.ok(fkDev.hasGlyphForCodePoint("ि".codePointAt(0)), "Devanagari matra ि glyph missing");
  assert.ok(fkDev.hasGlyphForCodePoint(" ".codePointAt(0)), "Devanagari font space glyph missing");

  // Draw English, Gujarati, Hindi, INR symbol, and mixed-script student names
  const samples = [
    ["Shree Vidhya Coaching Classes (SVC) — ₹3,400", latinBold],
    ["English Receipt: Student Aarav Patel (Std 10)", latinReg],
    ["રમેશભાઈ પટેલ - ધોરણ ૧૦ (ગોપીપુરા)", gujBold],
    ["શિક્ષણ ફી રસીદ - પ્રથમ હપ્તો", gujReg],
    ["प्रिया शर्मा - कक्षा १२ (वार्षिक शुल्क)", devBold],
    ["शिक्षण शुल्क रसीद - प्रथम किस्त", devReg],
  ];

  let y = 780;
  for (const [text, font] of samples) {
    page.drawText(text, { x: 50, y, size: 13, font, color: rgb(0.05, 0.1, 0.35) });
    assert.ok(font.widthOfTextAtSize(text, 13) > 0, `zero width for: ${text}`);
    y -= 32;
  }

  // Test mixed-script rendering like drawMultilingualText does
  const mixedRuns = [
    ["Aarav", latinBold],
    ["ભાઈ ", gujBold],
    ["शर्मा ", devBold],
    ["(Std 10) ₹2,200", latinBold],
  ];
  let cx = 50;
  for (const [run, font] of mixedRuns) {
    page.drawText(run, { x: cx, y, size: 12, font, color: rgb(0.1, 0.1, 0.1) });
    cx += font.widthOfTextAtSize(run, 12);
  }

  const bytes = await pdfDoc.save();
  assert.ok(bytes.length > 5000, "generated PDF unexpectedly tiny");
  assert.equal(Buffer.from(bytes.subarray(0, 5)).toString("ascii"), "%PDF-");

  // Re-parse saved PDF to confirm structural validity
  const reloaded = await PDFDocument.load(bytes);
  assert.equal(reloaded.getPageCount(), 1);
  console.log(`   -> Generated valid multilingual PDF (${bytes.length} bytes, 1 page)`);
});

// ---------- PART 4: Online Test Scoring & Concurrency ----------
await test("Part 4: test attempt route serializes start, locks submit, and grades ALL saved answers", () => {
  const src = read("src/app/api/tests/[id]/attempt/route.ts");
  assert.match(src, /pg_advisory_xact_lock/);
  assert.match(src, /FOR UPDATE OF ot/);
  assert.match(src, /FOR UPDATE OF ta/);
  assert.match(src, /attemptAlreadySubmitted/);
  // Never leaks answer keys during attempt start (check actual SQL query, ignoring comments)
  const startSection = src.slice(0, src.indexOf("// Case B:"));
  const qQueryStart = startSection.indexOf("FROM online_test_questions");
  const qQueryBlock = startSection.slice(Math.max(0, qQueryStart - 220), qQueryStart + 200);
  assert.doesNotMatch(qQueryBlock, /correct_answer|explanation/);
  // Upsert clears client-forged scores and ignores unknown questionIds
  assert.match(src, /if \(!qMap\.has\(ans\.questionId\)\) continue;/);
  assert.match(src, /VALUES \(\$\{crypto\.randomUUID\(\)\}, \$\{attempt\.id\}, \$\{ans\.questionId\}, \$\{ans\.answerText \?\? null\}, NULL, NULL\)/);
  // Finalize reloads ALL saved test_answers rows from DB before grading
  assert.match(src, /SELECT question_id, answer_text FROM test_answers WHERE attempt_id = \$\{attempt\.id\}/);
  assert.match(src, /Math\.round\(autoScore \* 100\) \/ 100/);
  assert.match(src, /WHERE id = \$\{attempt\.id\} AND status = 'IN_PROGRESS'\s*\n\s*RETURNING id/);
});

// ---------- PART 5: Homepage Performance ----------
await test("Part 5: homepage caches strictly public data and parallelizes catalog queries", () => {
  const homeSrc = read("src/app/page.tsx");
  assert.match(homeSrc, /unstable_cache/);
  const cacheStart = homeSrc.indexOf("unstable_cache(");
  const cacheEnd = homeSrc.indexOf("[\"svc-public-home-data-v1\"]");
  const cacheBody = homeSrc.slice(cacheStart, cacheEnd);
  assert.doesNotMatch(cacheBody, /getCurrentUser/);
  assert.match(homeSrc, /Promise\.all\(\[\s*getCurrentUser\(\),\s*getCachedPublicHomeData\(\)/);

  const queriesSrc = read("src/lib/db/queries.ts");
  const catStart = queriesSrc.indexOf("export async function getEducationCatalog");
  const catSlice = queriesSrc.slice(catStart, catStart + 350);
  assert.match(catSlice, /const \[categories, courses\] = await Promise\.all\(\[/);
});

// ---------- PART 6: Temporary Credential Workflow Preserved ----------
await test("Part 6: temp-credentials endpoint remains untouched relative to HEAD", () => {
  const diff = execSync("git diff HEAD -- src/app/api/admin/students/temp-credentials/route.ts", {
    encoding: "utf8",
  }).trim();
  assert.equal(diff, "", "temp-credentials endpoint must remain untouched");
});

console.log(`\nALL ${passed} SECURITY REMEDIATION CHECKS PASSED`);
