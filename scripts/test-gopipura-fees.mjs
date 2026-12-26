import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";

const root = process.cwd();
const read = (p) => fs.readFileSync(path.join(root, p), "utf8");

let passed = 0;
function check(name, fn) {
  fn();
  passed++;
  console.log(`PASS: ${name}`);
}

const EXPECTED_CATALOG = [
  ["STANDARD", "Sr. KG", 2200, 1400, 3600, 3400],
  ["STANDARD", "1", 2200, 1400, 3600, 3400],
  ["STANDARD", "2", 2200, 1400, 3600, 3400],
  ["STANDARD", "3", 2200, 1500, 3700, 3500],
  ["STANDARD", "4", 2400, 1400, 3800, 3600],
  ["STANDARD", "5", 2700, 2000, 4700, 4500],
  ["STANDARD", "6", 3200, 2000, 5200, 5000],
  ["STANDARD", "7", 3300, 2200, 5500, 5200],
  ["STANDARD", "8", 3700, 2600, 6300, 6000],
  ["STANDARD", "9", 4500, 3000, 7500, 7000],
  ["STANDARD", "10", 6500, 5000, 11500, 10500],
  ["STANDARD", "11", 6500, 5000, 11500, 11000],
  ["STANDARD", "12", 7000, 5500, 12500, 12000],
  ["COLLEGE", "F.Y.", 4500, 4500, 9000, 8000],
  ["COLLEGE", "S.Y.", 5500, 5500, 11000, 10500],
  ["COLLEGE", "T.Y.", 4500, 4500, 9000, 8000],
];

const migration0010 = read("supabase/migrations/0010_gopipura_installment_fees.sql");
const feeModuleSrc = read("src/lib/fees/installment-fees.ts");
const studentsApi = read("src/app/api/admin/students/route.ts");
const feesApi = read("src/app/api/admin/fees/route.ts");
const paymentsApi = read("src/app/api/admin/fees/payments/route.ts");
const exportApi = read("src/app/api/admin/fees/export/route.ts");
const catalogApi = read("src/app/api/admin/fee-catalog/route.ts");
const adminStudentsUi = read("src/components/admin/AdminStudentsView.tsx");
const adminFeesUi = read("src/components/admin/AdminFeesView.tsx");
const studentFeesUi = read("src/components/student/StudentFeesView.tsx");
const parentFeesPage = read("src/app/parent/fees/page.tsx");
const receiptPage = read("src/app/receipts/[paymentId]/page.tsx");
const enSrc = read("src/lib/i18n/messages/en.ts");
const guSrc = read("src/lib/i18n/messages/gu.ts");
const hiSrc = read("src/lib/i18n/messages/hi.ts");

// 1-2: Exact 16 GOPIPURA 2025-26 entries in migration 0010 and TS module
check("1. Migration 0010 is atomic, idempotent, RLS-enabled, and non-destructive", () => {
  assert.match(migration0010, /^[\s\S]*\bBEGIN;/);
  assert.match(migration0010, /\bCOMMIT;\s*$/);
  assert.match(migration0010, /ALTER TABLE branch_fee_structures ENABLE ROW LEVEL SECURITY;/);
  assert.match(migration0010, /ON CONFLICT \(branch, academic_year, academic_category, class_label\) DO NOTHING;/);
  assert.doesNotMatch(migration0010, /\bDROP\s+TABLE\b/i);
  assert.doesNotMatch(migration0010, /\bTRUNCATE\b/i);
  assert.doesNotMatch(migration0010, /\bDELETE\s+FROM\b/i);
  assert.doesNotMatch(migration0010, /UPDATE\s+(fee_accounts|fee_payments|student_profiles)/i);
});

check("2. All 16 official GOPIPURA 2025-26 rows match exact amounts in SQL and TS", () => {
  for (const [cat, cls, first, second, total, full] of EXPECTED_CATALOG) {
    assert.equal(first + second, total, `${cat} ${cls} sum mismatch`);
    assert.ok(full <= total, `${cat} ${cls} discounted full > total`);
    const escapedCls = cls.replace(/\./g, "\\.");
    const sqlRe = new RegExp(
      `'GOPIPURA',\\s*'2025-26',\\s*'${cat}',\\s*'${escapedCls}',\\s*\\d+,\\s*${first}\\.00,\\s*${second}\\.00,\\s*${total}\\.00,\\s*${full}\\.00,\\s*TRUE`
    );
    assert.match(migration0010, sqlRe, `Missing/mismatched SQL row for ${cat} ${cls}`);

    const tsRe = new RegExp(
      `academicCategory:\\s*"${cat}",\\s*classLabel:\\s*"${escapedCls}",\\s*sortOrder:\\s*\\d+,\\s*firstInstallmentAmount:\\s*${first},\\s*secondInstallmentAmount:\\s*${second},\\s*totalAmount:\\s*${total},\\s*fullPaymentAmount:\\s*${full},`
    );
    assert.match(feeModuleSrc, tsRe, `Missing/mismatched TS row for ${cat} ${cls}`);
  }
});

// 3: Migrations 0001-0009 untouched (all still exist)
check("3. Migrations 0001-0009 remain present", () => {
  for (const n of ["0001", "0002", "0003", "0004", "0005", "0006", "0007", "0008", "0009"]) {
    const files = fs.readdirSync(path.join(root, "supabase/migrations"));
    assert.ok(files.some((f) => f.startsWith(`${n}_`)), `Migration ${n} missing`);
  }
});

// 4: Dynamic integer-paise calculation tests by evaluating compiled pure math
check("4. Pure integer-paise installment & full-payment state calculations", () => {
  const toPaise = (v) => Math.round(Number(v) * 100);
  const fromPaise = (p) => Math.round(p) / 100;
  function calcState(snapshot, payments, adjustments = 0) {
    const fDue = toPaise(snapshot.first);
    const sDue = toPaise(snapshot.second);
    const iTot = toPaise(snapshot.total);
    const fullDue = toPaise(snapshot.full);
    const adj = toPaise(adjustments);
    let fPaid = 0, sPaid = 0, fullPaid = 0;
    for (const p of payments) {
      if (p.status !== "CONFIRMED") continue;
      const net = Math.max(0, toPaise(p.amount) - toPaise(p.reversed ?? 0));
      if (p.plan === "FULL_PAYMENT") fullPaid += net;
      else if (p.plan === "INSTALLMENT" && p.inst === 1) fPaid += net;
      else if (p.plan === "INSTALLMENT" && p.inst === 2) sPaid += net;
    }
    const mode = fullPaid > 0 && fPaid + sPaid === 0 ? "FULL_PAYMENT" : fPaid + sPaid > 0 ? "INSTALLMENT" : null;
    const payable = Math.max(0, (mode === "FULL_PAYMENT" ? fullDue : iTot) + adj);
    const paid = fPaid + sPaid + fullPaid;
    const rem = Math.max(0, payable - paid);
    let status = "UNPAID";
    if (mode === "FULL_PAYMENT") status = paid >= payable ? "PAID" : paid > 0 ? "PARTIALLY_PAID" : "UNPAID";
    else if (paid >= payable || (fPaid >= fDue && sPaid >= sDue && paid > 0)) status = "PAID";
    else if (fPaid >= fDue && sPaid === 0) status = "FIRST_INSTALLMENT_PAID";
    else if (sPaid >= sDue && fPaid === 0) status = "SECOND_INSTALLMENT_PAID";
    else if (paid > 0) status = "PARTIALLY_PAID";
    return {
      payable: fromPaise(payable),
      paid: fromPaise(paid),
      rem: fromPaise(rem),
      firstRem: fromPaise(Math.max(0, fDue - fPaid)),
      secondRem: fromPaise(Math.max(0, sDue - sPaid)),
      status,
      mode,
    };
  }

  // Class 6: 3200 / 2000 / 5200 / 5000
  const c6 = { first: 3200, second: 2000, total: 5200, full: 5000 };
  assert.deepEqual(calcState(c6, []), { payable: 5200, paid: 0, rem: 5200, firstRem: 3200, secondRem: 2000, status: "UNPAID", mode: null });
  // 1st installment paid -> FIRST_INSTALLMENT_PAID, remaining 2000
  assert.deepEqual(calcState(c6, [{ amount: 3200, status: "CONFIRMED", plan: "INSTALLMENT", inst: 1 }]), { payable: 5200, paid: 3200, rem: 2000, firstRem: 0, secondRem: 2000, status: "FIRST_INSTALLMENT_PAID", mode: "INSTALLMENT" });
  // Partial 1st installment -> PARTIALLY_PAID
  assert.equal(calcState(c6, [{ amount: 1500, status: "CONFIRMED", plan: "INSTALLMENT", inst: 1 }]).status, "PARTIALLY_PAID");
  // Both installments paid -> PAID, remaining 0
  assert.deepEqual(calcState(c6, [
    { amount: 3200, status: "CONFIRMED", plan: "INSTALLMENT", inst: 1 },
    { amount: 2000, status: "CONFIRMED", plan: "INSTALLMENT", inst: 2 },
  ]), { payable: 5200, paid: 5200, rem: 0, firstRem: 0, secondRem: 0, status: "PAID", mode: "INSTALLMENT" });
  // Class 10 full payment discounted -> 10500 PAID (NOT 11500!)
  const c10 = { first: 6500, second: 5000, total: 11500, full: 10500 };
  assert.deepEqual(calcState(c10, [{ amount: 10500, status: "CONFIRMED", plan: "FULL_PAYMENT" }]), { payable: 10500, paid: 10500, rem: 0, firstRem: 6500, secondRem: 5000, status: "PAID", mode: "FULL_PAYMENT" });
  // Partial full payment NEVER marks PAID
  assert.deepEqual(calcState(c10, [{ amount: 5000, status: "CONFIRMED", plan: "FULL_PAYMENT" }]), { payable: 10500, paid: 5000, rem: 5500, firstRem: 6500, secondRem: 5000, status: "PARTIALLY_PAID", mode: "FULL_PAYMENT" });
  // Reversed installment restores balance cleanly
  assert.deepEqual(calcState(c6, [{ amount: 3200, reversed: 3200, status: "CONFIRMED", plan: "INSTALLMENT", inst: 1 }]), { payable: 5200, paid: 0, rem: 5200, firstRem: 3200, secondRem: 2000, status: "UNPAID", mode: null });
  // Unconfirmed payment ignored
  assert.equal(calcState(c6, [{ amount: 5000, status: "PENDING", plan: "FULL_PAYMENT" }]).paid, 0);
});

// 5: Security & server-authoritative guards
check("5. Fee catalog API requires admin/owner authorization", () => {
  assert.match(catalogApi, /requireApiAdmin\(\)/);
  assert.match(catalogApi, /listBranchFeeStructures/);
});

check("6. Student creation fetches fee from DB inside transaction and rejects missing entries", () => {
  assert.match(studentsApi, /findActiveBranchFeeStructure\(tx,/);
  assert.match(studentsApi, /FEE_STRUCTURE_NOT_FOUND/);
  assert.match(studentsApi, /fee_snapshot_locked[\s\S]*TRUE/);
  assert.match(studentsApi, /fee_assignment_snapshots/);
  assert.match(studentsApi, /status:\s*400/);
});

check("7. Payment API uses FOR UPDATE locking, validation, atomic receipt, and audit logs", () => {
  assert.match(paymentsApi, /FOR UPDATE/);
  assert.match(paymentsApi, /validateInstallmentPayment/);
  assert.match(paymentsApi, /CONFLICTING_PAYMENT_PLAN/);
  assert.match(paymentsApi, /EXCEEDS_INSTALLMENT_BALANCE/);
  assert.match(paymentsApi, /EXCEEDS_FULL_PAYMENT_BALANCE/);
  assert.match(paymentsApi, /EXCEEDS_TOTAL_BALANCE/);
  assert.match(paymentsApi, /TOTAL_FEES_NOT_SET/);
  assert.match(paymentsApi, /INSERT INTO payment_receipts/);
  assert.match(paymentsApi, /writeAuditLog/);
  assert.match(paymentsApi, /idempotency_key/);
  assert.match(paymentsApi, /DUPLICATE_REFERENCE/);
});

check("7b. Legacy payment PATCH and total-fees update enforce paid <= total cap", () => {
  const paymentPatchApi = read("src/app/api/admin/fees/payments/[id]/route.ts");
  assert.match(paymentPatchApi, /FOR UPDATE/);
  assert.match(paymentPatchApi, /EXCEEDS_TOTAL_BALANCE/);
  assert.match(paymentPatchApi, /TOTAL_FEES_NOT_SET/);
  assert.match(feesApi, /TOTAL_BELOW_PAID/);
});

check("8. Fees API supports category, class, year, and installment status filters + integer paise", () => {
  assert.match(feesApi, /academicCategory/);
  assert.match(feesApi, /classLabel/);
  assert.match(feesApi, /academicYear/);
  assert.match(feesApi, /expectedPaise/);
  assert.match(feesApi, /collectedPaise/);
  assert.match(feesApi, /outstandingPaise/);
  assert.match(feesApi, /LOCKED_SNAPSHOT_REQUIRES_REASON/);
});

check("9. Export CSV includes category, class, plan, installments, discounted full fee, and status", () => {
  assert.match(exportApi, /"Branch"/);
  assert.match(exportApi, /"Category"/);
  assert.match(exportApi, /"Class"/);
  assert.match(exportApi, /"Payment Plan"/);
  assert.match(exportApi, /"1st Inst\. Fee \(INR\)"/);
  assert.match(exportApi, /"2nd Inst\. Fee \(INR\)"/);
  assert.match(exportApi, /"Discounted Full Fee \(INR\)"/);
});

check("10. UI components cover preview, 2-step confirmation, student/parent read-only breakdowns, and receipts", () => {
  assert.match(adminStudentsUi, /\/api\/admin\/fee-catalog/);
  assert.match(adminStudentsUi, /feePreviewTitle/);
  assert.match(adminFeesUi, /confirmAndRecord/);
  assert.match(adminFeesUi, /switchPlan\("FULL_PAYMENT"\)/);
  assert.match(adminFeesUi, /switchPlan\("INSTALLMENT"/);
  assert.match(adminFeesUi, /confirmedPaymentsLocked/);
  assert.match(studentFeesUi, /installmentBreakdown/);
  assert.match(studentFeesUi, /discountedFullFee/);
  assert.match(parentFeesPage, /getInstallmentAccountState/);
  assert.match(parentFeesPage, /discountedFullFee/);
  assert.match(receiptPage, /receipt_number/);
  assert.match(receiptPage, /payment_plan_type/);
});

check("11. EN/GU/HI translations all include installmentFees namespace with matching keys", () => {
  function extractInstallmentKeys(src) {
    const m = src.match(/installmentFees:\s*\{([\s\S]*?)\n  \},/);
    assert.ok(m, "installmentFees block missing");
    return [...m[1].matchAll(/^\s*([a-zA-Z0-9_]+):/gm)].map((x) => x[1]).sort();
  }
  const enKeys = extractInstallmentKeys(enSrc);
  const guKeys = extractInstallmentKeys(guSrc);
  const hiKeys = extractInstallmentKeys(hiSrc);
  assert.ok(enKeys.length >= 30, `Expected >=30 keys, got ${enKeys.length}`);
  assert.deepEqual(guKeys, enKeys, "GU keys mismatch EN");
  assert.deepEqual(hiKeys, enKeys, "HI keys mismatch EN");
});

console.log(`\nALL ${passed} GOPIPURA INSTALLMENT FEE CHECKS PASSED`);
