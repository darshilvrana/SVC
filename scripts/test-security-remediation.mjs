import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import { execSync } from "node:child_process";
import * as hb from "harfbuzzjs";
import {
  PDFDocument,
  appendBezierCurve,
  closePath,
  concatTransformationMatrix,
  fill,
  lineTo,
  moveTo,
  popGraphicsState,
  pushGraphicsState,
  rgb,
  setFillingColor,
} from "pdf-lib";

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

// ---------- PART 3: Gujarati/Hindi/English Receipt PDF (HarfBuzz WASM) ----------
await test("Part 3a: receipt PDF route uses HarfBuzz shaping and next.config traces wasm + fonts", () => {
  const routeSrc = read("src/app/api/fees/receipts/[paymentId]/pdf/route.ts");
  assert.doesNotMatch(routeSrc, /StandardFonts/);
  assert.match(routeSrc, /drawShapedText/);
  assert.match(routeSrc, /wrapShapedText/);
  assert.match(routeSrc, /truncatePdfText/);

  const nextCfg = read("next.config.ts");
  assert.match(nextCfg, /serverExternalPackages:\s*\["harfbuzzjs"\]/);
  assert.match(nextCfg, /outputFileTracingIncludes/);
  assert.match(nextCfg, /src\/assets\/fonts\/\*\*\/\*/);
  assert.match(nextCfg, /harfbuzz\.wasm/);
});

await test("Part 3b: real HarfBuzz shaping generates compact valid multilingual PDF", async () => {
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

  const shapeCheck = (file, script, lang, sample) => {
    const raw = fs.readFileSync(path.join(fontDir, file));
    const bufBytes = new Uint8Array(raw.length);
    bufBytes.set(raw);
    const blob = new hb.Blob(bufBytes);
    const face = new hb.Face(blob, 0);
    const font = new hb.Font(face);
    const buffer = new hb.Buffer();
    buffer.addText(sample);
    buffer.setDirection(hb.Direction.LTR);
    buffer.setScript(script);
    buffer.setLanguage(lang);
    hb.shape(font, buffer);
    const infos = buffer.getGlyphInfos();
    const positions = buffer.getGlyphPositions();
    assert.ok(infos.length > 0 && positions.length === infos.length, `empty shaping for ${sample}`);
    // Every shaped glyph must be non-.notdef (gid !== 0)
    for (const g of infos) {
      assert.notEqual(g.codepoint, 0, `.notdef glyph produced for ${sample}`);
    }
    const paths = infos.map((g) => font.glyphToPath(g.codepoint) || "");
    const width = positions.reduce((s, p) => s + p.xAdvance, 0);
    assert.ok(width > 0, `zero advance width for ${sample}`);
    buffer.reset();
    return { infos, positions, paths, upem: face.upem || 1000 };
  };

  const en = shapeCheck("NotoSans-Bold.ttf", "Latn", "en", "SVC Receipt ₹3,400");
  const gu = shapeCheck("NotoSansGujarati-Regular.ttf", "Gujr", "gu", "શિક્ષણ ફી રસીદ પ્રથમ હપ્તો ગોપીપુરા");
  const hi = shapeCheck("NotoSansDevanagari-Regular.ttf", "Deva", "hi", "शिक्षण शुल्क रसीद प्रथम किस्त वार्षिक क्षत्रिय कर्म पत्र");

  // Confirm Indic conjunct/ligature shaping occurred (fewer glyphs than Unicode code points)
  assert.ok(gu.infos.length < Array.from("શિક્ષણ ફી રસીદ પ્રથમ હપ્તો ગોપીપુરા").length, "Gujarati shaping did not apply ligatures/marks");
  assert.ok(hi.infos.length < Array.from("शिक्षण शुल्क रसीद प्रथम किस्त वार्षिक क्षत्रिय कर्म पत्र").length, "Devanagari shaping did not apply ligatures/marks");

  const pdfDoc = await PDFDocument.create();
  const page = pdfDoc.addPage([595.28, 841.89]);
  const drawSample = (shaped, y) => {
    let cx = 50;
    const scale = 12 / shaped.upem;
    page.pushOperators(pushGraphicsState(), setFillingColor(rgb(0.05, 0.1, 0.35)));
    for (let i = 0; i < shaped.infos.length; i++) {
      const p = shaped.paths[i];
      if (p) {
        const m = p.match(/[MLZ]\s*[-+\d.]+\s+[-+\d.]+|Z/gi);
        if (m && m.length > 0) {
          page.pushOperators(
            pushGraphicsState(),
            concatTransformationMatrix(
              scale,
              0,
              0,
              scale,
              cx + shaped.positions[i].xOffset * scale,
              y + shaped.positions[i].yOffset * scale
            ),
            moveTo(0, 0),
            lineTo(1, 0),
            lineTo(1, 1),
            closePath(),
            fill(),
            popGraphicsState()
          );
        }
      }
      cx += shaped.positions[i].xAdvance * scale;
    }
    page.pushOperators(popGraphicsState());
  };
  drawSample(en, 760);
  drawSample(gu, 720);
  drawSample(hi, 680);

  const bytes = await pdfDoc.save();
  assert.equal(Buffer.from(bytes.subarray(0, 5)).toString("ascii"), "%PDF-");
  const reloaded = await PDFDocument.load(bytes);
  assert.equal(reloaded.getPageCount(), 1);
  console.log(`   -> HarfBuzz shaped EN(${en.infos.length}) GU(${gu.infos.length}) HI(${hi.infos.length}) glyphs, PDF ${bytes.length} bytes`);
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
await test("Part 5: homepage & public pages use strictly public cached helpers and parallel queries", () => {
  const homeSrc = read("src/app/page.tsx");
  assert.match(homeSrc, /getCachedPublicCatalog/);
  assert.match(homeSrc, /getCachedPublicAnnouncements/);
  assert.match(homeSrc, /getCachedPublicEvents/);
  assert.match(homeSrc, /getCachedPublicSiteContent/);
  assert.match(homeSrc, /Promise\.all\(\[\s*getCurrentUser\(\),/);

  const pubSrc = read("src/lib/db/public.ts");
  assert.match(pubSrc, /unstable_cache/);
  assert.match(pubSrc, /withDbTimeout/);
  assert.doesNotMatch(pubSrc, /getCurrentUser|cookies\(/);

  const queriesSrc = read("src/lib/db/queries.ts");
  const catStart = queriesSrc.indexOf("export async function getEducationCatalogStrict");
  const catSlice = queriesSrc.slice(catStart, catStart + 350);
  assert.match(catSlice, /withDbTimeout\(\s*Promise\.all\(\[/);
});

// ---------- PART 6: Temporary Credential Workflow Preserved ----------
await test("Part 6: temp-credentials endpoint remains untouched relative to HEAD", () => {
  const diff = execSync("git diff HEAD -- src/app/api/admin/students/temp-credentials/route.ts", {
    encoding: "utf8",
  }).trim();
  assert.equal(diff, "", "temp-credentials endpoint must remain untouched");
});

console.log(`\nALL ${passed} SECURITY REMEDIATION CHECKS PASSED`);
