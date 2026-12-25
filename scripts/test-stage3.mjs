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

const migration = read("supabase/migrations/0006_phase5a_stage3.sql");
check("migration 0006 is atomic, non-destructive, and enables deny-by-default RLS", () => {
  assert.ok(migration.includes("BEGIN;") && migration.includes("COMMIT;"));
  assert.ok(!/\bDROP\s+TABLE\b/i.test(migration));
  assert.ok(!/\bTRUNCATE\b/i.test(migration));
  assert.ok(!/\bDELETE\s+FROM\b/i.test(migration));
  for (const tbl of ["documents", "assignments", "assignment_submissions", "leave_requests"]) {
    assert.match(migration, new RegExp(`CREATE\\s+TABLE\\s+IF\\s+NOT\\s+EXISTS\\s+${tbl}\\b`, "i"));
    assert.match(migration, new RegExp(`ALTER\\s+TABLE\\s+${tbl}\\s+ENABLE\\s+ROW\\s+LEVEL\\s+SECURITY`, "i"));
  }
  assert.ok(!/USING\s*\(\s*true\s*\)/i.test(migration));
  assert.ok(!/TO\s+anon\b/i.test(migration));
});

check("parent linking API rejects self-link, duplicates, and non-matching roles", () => {
  const src = read("src/app/api/admin/parents/[id]/links/route.ts");
  assert.match(src, /requireApiAdmin\(\)/);
  assert.ok(src.includes("cannotSelfLink"));
  assert.ok(src.includes('role !== "PARENT"'));
  assert.ok(src.includes('role !== "STUDENT"'));
  assert.ok(src.includes('"23505"'));
});

check("assignments APIs enforce role and teacher assignment scope", () => {
  const main = read("src/app/api/assignments/route.ts");
  assert.match(main, /requireApiUser\(\)/);
  assert.ok(main.includes("matchesTeacherAssignment"));

  const submit = read("src/app/api/assignments/[id]/submit/route.ts");
  assert.match(submit, /requireApiStudent\(\)/);
  assert.ok(submit.includes("sp.user_id = ${auth.user.id}"));

  const review = read("src/app/api/assignments/[id]/submissions/route.ts");
  assert.ok(review.includes("canManageAssignment"));
});

check("leaves API enforces linked-parent check, overlap check, and authorized review", () => {
  const leaves = read("src/app/api/leaves/route.ts");
  assert.ok(leaves.includes("isParentLinkedToStudent"));
  assert.ok(leaves.includes("overlappingLeave"));

  const review = read("src/app/api/leaves/[id]/route.ts");
  assert.ok(review.includes("matchesTeacherAssignment"));
  assert.ok(review.includes("cannotCancelReviewed"));
});

check("documents API validates magic bytes, size, MIME, and signed URLs with ownership checks", () => {
  const docs = read("src/app/api/documents/route.ts");
  assert.ok(docs.includes("verifyFileSignature"));
  assert.ok(docs.includes("ALLOWED_MATERIAL_MIME_TYPES"));
  assert.ok(docs.includes("MAX_MATERIAL_BYTES"));
  assert.ok(docs.includes("isParentLinkedToStudent"));

  const docById = read("src/app/api/documents/[id]/route.ts");
  assert.ok(docById.includes("authorizeDoc"));
  assert.ok(docById.includes("createSignedMaterialUrl"));
  assert.ok(docById.includes('"no-store"'));
});

check("all Stage 3 private pages explicitly invoke requireRole", () => {
  const pages = [
    ["src/app/admin/parents/page.tsx", 'requireRole("ADMIN")'],
    ["src/app/admin/parents/[id]/page.tsx", 'requireRole("ADMIN")'],
    ["src/app/admin/assignments/page.tsx", 'requireRole("ADMIN")'],
    ["src/app/admin/leaves/page.tsx", 'requireRole("ADMIN")'],
    ["src/app/admin/documents/page.tsx", 'requireRole("ADMIN")'],
    ["src/app/parent/page.tsx", 'requireRole("PARENT")'],
    ["src/app/parent/assignments/page.tsx", 'requireRole("PARENT")'],
    ["src/app/parent/leaves/page.tsx", 'requireRole("PARENT")'],
    ["src/app/parent/documents/page.tsx", 'requireRole("PARENT")'],
    ["src/app/teacher/assignments/page.tsx", 'requireRole("TEACHER")'],
    ["src/app/teacher/leaves/page.tsx", 'requireRole("TEACHER")'],
    ["src/app/teacher/documents/page.tsx", 'requireRole("TEACHER")'],
    ["src/app/student/assignments/page.tsx", 'requireRole("STUDENT")'],
    ["src/app/student/leaves/page.tsx", 'requireRole("STUDENT")'],
    ["src/app/student/documents/page.tsx", 'requireRole("STUDENT")'],
  ];
  for (const [rel, expected] of pages) {
    assert.ok(read(rel).includes(expected), `${rel} must call ${expected}`);
  }
});

check("trilingual stage3 keys exist in EN, GU, and HI dictionaries", () => {
  for (const rel of [
    "src/lib/i18n/messages/en.ts",
    "src/lib/i18n/messages/gu.ts",
    "src/lib/i18n/messages/hi.ts",
  ]) {
    const src = read(rel);
    assert.ok(src.includes("stage3:"), `${rel} missing stage3`);
    assert.ok(src.includes("parents:"), `${rel} missing stage3.parents`);
    assert.ok(src.includes("assignments:"), `${rel} missing stage3.assignments`);
    assert.ok(src.includes("leaves:"), `${rel} missing stage3.leaves`);
    assert.ok(src.includes("documents:"), `${rel} missing stage3.documents`);
  }
});

console.log(`\nALL ${passed} STAGE 3 CHECKS PASSED`);
