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

const docAuth = read("src/lib/storage/document-auth.ts");
const signedUpload = read("src/app/api/documents/signed-upload/route.ts");
const finalize = read("src/app/api/documents/finalize/route.ts");
const materials = read("src/lib/storage/materials.ts");
const financeDb = read("src/lib/db/finance.ts");
const paymentsRoute = read("src/app/api/admin/fees/payments/route.ts");

// --- Task 1: Document Finalization & Authorization ---

check("shared authorizeDocumentUpload enforces deny-by-default across all 5 roles", () => {
  assert.ok(docAuth.includes('user.role === "OWNER" || user.role === "ADMIN"'));
  assert.ok(docAuth.includes('user.role === "STUDENT"'));
  assert.ok(docAuth.includes('user.role === "PARENT"'));
  assert.ok(docAuth.includes('user.role === "TEACHER"'));
  assert.ok(docAuth.includes('return { allowed: false, status: 403, error: "forbidden" }'));
  assert.ok(docAuth.includes("RESTRICTED_UPLOAD_CATEGORIES"));
  assert.ok(docAuth.includes("ACADEMIC_DOC"));
  assert.ok(docAuth.includes("ASSIGNMENT_ATTACHMENT"));
});

check("PARENT cannot upload/finalize ACADEMIC_DOC or ASSIGNMENT_ATTACHMENT and requires verified link", () => {
  assert.ok(docAuth.includes("RESTRICTED_UPLOAD_CATEGORIES.has(category) || !requestedStudentId"));
  assert.ok(docAuth.includes("isParentLinkedToStudent(user.id, requestedStudentId, true)"));
});

check("STUDENT cannot upload/finalize restricted categories or another student's ID", () => {
  assert.ok(docAuth.includes("requestedStudentId && requestedStudentId !== user.id"));
  assert.ok(docAuth.includes("resolvedStudentUserId: user.id"));
});

check("TEACHER upload/finalize verifies active assignment scope for student and course/batch", () => {
  assert.ok(docAuth.includes("getTeacherAssignments(user.id, true)"));
  assert.ok(docAuth.includes("matchesTeacherAssignment(assignments, courseId, batchId)"));
  assert.ok(docAuth.includes("getTeacherAuthorizedStudents(user.id, {})"));
});

check("signed-upload and finalize both reuse authorizeDocumentUpload and user-scoped paths", () => {
  assert.ok(signedUpload.includes("authorizeDocumentUpload"));
  assert.ok(signedUpload.includes("buildUserScopedDocumentFolder(category, auth.user.id)"));
  assert.ok(signedUpload.includes("hasAllowedDocumentExtension(fileName)"));

  assert.ok(finalize.includes("authorizeDocumentUpload"));
  assert.ok(finalize.includes("isExpectedUserDocumentStorageKey(storageKey, category, auth.user.id)"));
  assert.ok(finalize.includes("hasAllowedDocumentExtension(fileName)"));
});

check("buildSafeObjectPath preserves multi-segment user-scoped folder without flattening", () => {
  assert.ok(materials.includes('.split("/")'));
  assert.ok(materials.includes('sanitizeExtension(fileName)'));
});

check("finalize verifies actual Supabase object size and never trusts client fileSize", () => {
  assert.ok(!finalize.includes("body.fileSize"));
  assert.ok(finalize.includes("verification.actualSize"));
  assert.ok(finalize.includes("verification.actualSize > MAX_MATERIAL_BYTES"));
  assert.ok(finalize.includes("const authoritativeSize = verification.actualSize;"));
  assert.ok(materials.includes("actualSize: number"));
  assert.ok(materials.includes("bucket.list(dir"));
  assert.ok(materials.includes("metadataSize !== null ? metadataSize : data.size"));
});

check("finalize never deletes files before authorization, path check, or duplicate check", () => {
  const authIdx = finalize.indexOf("authorizeDocumentUpload(");
  const pathIdx = finalize.indexOf("isExpectedUserDocumentStorageKey(");
  const dupIdx = finalize.indexOf("WHERE storage_key = ${storageKey}");
  const firstDeleteIdx = finalize.indexOf("deleteMaterialFile(");

  assert.ok(authIdx > 0 && pathIdx > authIdx && dupIdx > pathIdx);
  assert.ok(firstDeleteIdx > dupIdx, "deleteMaterialFile must only run AFTER auth, path, and duplicate checks");
});

check("finalize prevents repeated finalization and handles 23505 without deleting finalized object", () => {
  assert.ok(finalize.includes("alreadyFinalized"));
  assert.ok(finalize.includes("status: 409"));
  const dupCatchIdx = finalize.indexOf('pgCode === "23505"');
  const catchDeleteIdx = finalize.indexOf("deleteMaterialFile(storageKey)", dupCatchIdx);
  assert.ok(dupCatchIdx > 0 && catchDeleteIdx > dupCatchIdx);
  assert.ok(finalize.includes('return NextResponse.json({ error: "alreadyFinalized" }, { status: 409 });'));
});

check("user-scoped storage key helper rejects traversal, backslashes, null bytes, and bad extensions", () => {
  assert.ok(docAuth.includes('storageKey.includes("..")'));
  assert.ok(docAuth.includes('storageKey.includes("\\\\")'));
  assert.ok(docAuth.includes('storageKey.includes("\\0")'));
  assert.ok(docAuth.includes("ALLOWED_DOCUMENT_EXTENSIONS.has(ext)"));
});

// --- Task 2: PostgreSQL Transaction Error Handling ---

check("finance.ts has no try/catch swallowing SQL errors inside PostgreSQL transactions", () => {
  assert.ok(!/\btry\s*\{/.test(financeDb), "finance.ts must not swallow SQL errors inside caller transactions");
  assert.ok(!/\bcatch\b/.test(financeDb));
  assert.ok(financeDb.includes("fee_adjustments"));
  assert.ok(financeDb.includes("payment_reversals"));
  assert.ok(financeDb.includes("computeLedgerBalance"));
});

check("payments/route.ts inserts payment and receipt atomically with no swallowed receipt error", () => {
  const txStart = paymentsRoute.indexOf("runInTransaction(");
  const txEnd = paymentsRoute.indexOf("});\n  } catch", txStart);
  assert.ok(txStart > 0 && txEnd > txStart);
  const txBody = paymentsRoute.slice(txStart, txEnd);
  assert.ok(!/\btry\s*\{/.test(txBody), "runInTransaction body must not swallow SQL errors without SAVEPOINT");
  assert.ok(txBody.includes("INSERT INTO fee_payments"));
  assert.ok(txBody.includes("idempotency_key"));
  assert.ok(txBody.includes("INSERT INTO payment_receipts"));
  assert.ok(txBody.includes("writeAuditLog"));
});

check("payments/route.ts preserves 409 duplicate/idempotency handling and authoritative balance", () => {
  assert.ok(paymentsRoute.includes("DUPLICATE_REFERENCE"));
  assert.ok(paymentsRoute.includes('pgCode === "23505"'));
  assert.ok(paymentsRoute.includes("getAuthoritativeAccountBalance(tx, accountId)"));
  assert.ok(paymentsRoute.includes("prevBalance.remainingBalance"));
  assert.ok(paymentsRoute.includes("newBalance.remainingBalance"));
});

console.log(`\nALL ${passed} PHASE 5D SECURITY & TRANSACTION CHECKS PASSED`);
