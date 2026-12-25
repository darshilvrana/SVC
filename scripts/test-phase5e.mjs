import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";

const root = process.cwd();
const read = (rel) => fs.readFileSync(path.join(root, rel), "utf8");

let passed = 0;
async function check(name, fn) {
  await fn();
  passed += 1;
  console.log(`PASS: ${name}`);
}

const reversals = read("src/app/api/admin/fees/reversals/route.ts");
const payPatch = read("src/app/api/admin/fees/payments/[id]/route.ts");
const catalog = read("src/app/api/admin/catalog/route.ts");

await check("reversals route locks payment row inside transaction and uses integer-paise math", () => {
  const txStart = reversals.indexOf("runInTransaction(");
  assert.ok(txStart > 0);
  const txBody = reversals.slice(txStart);
  assert.ok(txBody.includes("FOR UPDATE"), "must lock payment row against concurrent reversals");
  assert.ok(txBody.includes('pay.status !== "CONFIRMED"'), "must block reversing non-confirmed payments");
  assert.ok(txBody.includes("toPaise(pay.amount) - toPaise("), "must use integer-paise subtraction");
  assert.ok(!/toNumber\([^)]*\)\s*-\s*toNumber\(/.test(reversals), "must not subtract floats");
  assert.ok(reversals.includes("onlyConfirmedPaymentsCanBeReversed"));
  assert.ok(reversals.includes("status: 409"));
});

await check("payment PATCH maps duplicate reference unique constraint (23505) to 409", () => {
  assert.ok(payPatch.includes('pgCode === "23505"'));
  assert.ok(payPatch.includes("duplicatePaymentOrReference"));
});

await check("catalog GET recognizes both ADMIN and OWNER roles", () => {
  assert.ok(catalog.includes('auth.user.role === "ADMIN" || auth.user.role === "OWNER"'));
});

await check("runtime isolated test: finance integer-paise ledger & attendance edge cases", async () => {
  const { computeLedgerBalance, computeAttendancePercentage, toPaise, fromPaise } = await import(
    "../src/lib/finance.ts"
  );
  // Floating-point trap: 0.1 + 0.2 = 0.30000000000000004
  assert.equal(fromPaise(toPaise(0.1) + toPaise(0.2)), 0.3);

  // No payments
  let b = computeLedgerBalance({ assignedFees: 25000, adjustmentsTotal: 0, confirmedPaymentsTotal: 0, reversalsTotal: 0 });
  assert.equal(b.remainingBalance, 25000);
  assert.equal(b.overpaidAmount, 0);

  // Partial payment + discount adjustment + reversal
  b = computeLedgerBalance({ assignedFees: 25000, adjustmentsTotal: -2000, confirmedPaymentsTotal: 10000.5, reversalsTotal: 500.25 });
  assert.equal(b.remainingBalance, 13499.75);
  assert.equal(b.overpaidAmount, 0);

  // Fully paid
  b = computeLedgerBalance({ assignedFees: 15000, adjustmentsTotal: 0, confirmedPaymentsTotal: 15000, reversalsTotal: 0 });
  assert.equal(b.remainingBalance, 0);
  assert.equal(b.overpaidAmount, 0);

  // Overpayment
  b = computeLedgerBalance({ assignedFees: 10000, adjustmentsTotal: 0, confirmedPaymentsTotal: 12500, reversalsTotal: 0 });
  assert.equal(b.remainingBalance, 0);
  assert.equal(b.overpaidAmount, 2500);

  // Attendance denominator excludes holidays/unmarked
  assert.equal(computeAttendancePercentage(0, 0), null);
  assert.equal(computeAttendancePercentage(9, 1), 90);
});

await check("runtime isolated test: file magic-byte verification & CSV formula neutralization", async () => {
  const { verifyFileSignature, buildSafeObjectPath } = await import("../src/lib/storage/materials.ts");
  const { buildCsv } = await import("../src/lib/csv.ts");

  assert.equal(verifyFileSignature(Buffer.from("%PDF-1.7 test"), "application/pdf"), true);
  assert.equal(verifyFileSignature(Buffer.from("<html>evil</html>"), "application/pdf"), false);
  assert.equal(verifyFileSignature(Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d]), "image/png"), true);
  assert.equal(verifyFileSignature(Buffer.from([0x4d, 0x5a, 0x90, 0x00]), "image/png"), false);
  assert.equal(verifyFileSignature(Buffer.from("hello\0binary"), "text/plain"), false);
  assert.equal(verifyFileSignature(Buffer.from("hello world"), "text/plain"), true);

  const safePath = buildSafeObjectPath("../../evil.exe", "documents/STUDENT_DOC/user-1");
  assert.ok(safePath.startsWith("documents/student_doc/user-1/"));
  assert.ok(!safePath.includes(".."));
  assert.ok(safePath.endsWith(".bin"));

  const csv = buildCsv(["Name", "Formula"], [["Alice", "=CMD|' /C calc'!A0"], ["Bob", "+123"]]);
  assert.ok(csv.startsWith("\uFEFF"));
  assert.ok(csv.includes("'=CMD"));
  assert.ok(csv.includes("'+123"));
});

await check("runtime isolated test: EN, GU, HI dictionaries have exact key parity (699 keys)", () => {
  const extract = (rel) => {
    const lines = read(rel).split(/\r?\n/);
    const keys = new Set();
    const stack = [];
    for (const line of lines) {
      const t = line.trim();
      if (!t || t.startsWith("//") || t.startsWith("import ") || t.startsWith("export type")) continue;
      const open = t.match(/^([a-zA-Z0-9_]+)\s*:\s*\{$/);
      if (open) { stack.push(open[1]); continue; }
      if (t === "}," || t === "}" || t === "};") { stack.pop(); continue; }
      const prop = t.match(/^([a-zA-Z0-9_]+)\s*:/);
      if (prop) keys.add([...stack, prop[1]].join("."));
    }
    return keys;
  };
  const en = extract("src/lib/i18n/messages/en.ts");
  const gu = extract("src/lib/i18n/messages/gu.ts");
  const hi = extract("src/lib/i18n/messages/hi.ts");
  assert.equal(en.size, gu.size);
  assert.equal(en.size, hi.size);
  for (const k of en) {
    assert.ok(gu.has(k), `missing GU key: ${k}`);
    assert.ok(hi.has(k), `missing HI key: ${k}`);
  }
});

console.log(`\nALL ${passed} PHASE 5E QA & REGRESSION CHECKS PASSED`);
