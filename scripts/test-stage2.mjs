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

check("CSV helper neutralizes formula injection and adds UTF-8 BOM", () => {
  const csvSrc = read("src/lib/csv.ts");
  assert.ok(csvSrc.includes("/^[=+\\-@\\t\\r]/"), "Must neutralize spreadsheet formulas");
  assert.ok(csvSrc.includes("\\uFEFF"), "Must emit UTF-8 BOM for Gujarati/Devanagari");
  assert.ok(csvSrc.includes('replace(/"/g, \'""\')'), "Must escape double quotes");
});

check("All admin Stage 2 APIs enforce requireApiAdmin and exclude password_hash", () => {
  const files = [
    "src/app/api/admin/teachers/route.ts",
    "src/app/api/admin/teachers/[id]/route.ts",
    "src/app/api/admin/teachers/[id]/reset-password/route.ts",
    "src/app/api/admin/teachers/[id]/assignments/route.ts",
    "src/app/api/admin/teachers/[id]/assignments/[assignmentId]/route.ts",
    "src/app/api/admin/teachers/export/route.ts",
    "src/app/api/admin/students/export/route.ts",
  ];
  for (const rel of files) {
    const src = read(rel);
    assert.match(src, /requireApiAdmin\(\)/, `${rel} must call requireApiAdmin()`);
    assert.ok(!/SELECT[^;]*password_hash/i.test(src), `${rel} must never SELECT password_hash`);
  }
});

check("Teacher assignment API validates role, course/subject/batch ownership, and 23505 duplicates", () => {
  const src = read("src/app/api/admin/teachers/[id]/assignments/route.ts");
  assert.ok(src.includes('role !== "TEACHER"'), "Must verify target user role is TEACHER");
  assert.ok(src.includes("SUBJECT_MISMATCH"), "Must verify subject belongs to course");
  assert.ok(src.includes("BATCH_MISMATCH"), "Must verify batch belongs to course");
  assert.ok(src.includes('"23505"'), "Must catch unique index violation");
  assert.ok(src.includes("status: 409"), "Must return 409 on duplicate assignment");
});

check("Teacher deactivate/archive/reset revokes sessions", () => {
  for (const rel of [
    "src/app/api/admin/teachers/[id]/route.ts",
    "src/app/api/admin/teachers/[id]/reset-password/route.ts",
  ]) {
    const src = read(rel);
    assert.ok(src.includes("DELETE FROM sessions"), `${rel} must delete sessions`);
    assert.ok(src.includes("invalidateSessionCacheByUserId"), `${rel} must invalidate cache`);
  }
});

check("All teacher portal APIs enforce requireApiTeacher and assignment scope", () => {
  const stuApi = read("src/app/api/teacher/students/route.ts");
  assert.match(stuApi, /requireApiTeacher\(\)/);
  assert.ok(stuApi.includes("auth.user.id"), "Must derive teacher identity from session");

  const attApi = read("src/app/api/teacher/attendance/route.ts");
  assert.match(attApi, /requireApiTeacher\(\)/);
  assert.ok(attApi.includes("matchesTeacherAssignment"), "Must check assignment scope");
  assert.ok(attApi.includes("unauthorized.length > 0"), "Must reject unauthorized student IDs");
  assert.ok(attApi.includes("status: 403"), "Must return 403 for unauthorized scope");
});

check("All Stage 2 private server pages call requireRole explicitly", () => {
  const checks = [
    ["src/app/admin/teachers/page.tsx", 'requireRole("ADMIN")'],
    ["src/app/admin/teachers/[id]/page.tsx", 'requireRole("ADMIN")'],
    ["src/app/teacher/page.tsx", 'requireRole("TEACHER")'],
    ["src/app/teacher/classes/page.tsx", 'requireRole("TEACHER")'],
    ["src/app/teacher/students/page.tsx", 'requireRole("TEACHER")'],
    ["src/app/teacher/attendance/page.tsx", 'requireRole("TEACHER")'],
    ["src/app/teacher/profile/page.tsx", 'requireRole("TEACHER")'],
  ];
  for (const [rel, expected] of checks) {
    assert.ok(read(rel).includes(expected), `${rel} must call ${expected}`);
  }
});

check("Teacher scope matching logic handles whole-course, batch, and inactive rules", () => {
  const src = read("src/lib/db/teachers.ts");
  assert.ok(src.includes("if (!a.isActive) return false;"));
  assert.ok(src.includes("if (a.courseId !== courseId) return false;"));
  assert.ok(src.includes("if (!a.batchId) return true;"));
  assert.ok(src.includes("return a.batchId === (batchId ?? null);"));
});

check("Trilingual stage2 keys exist in EN, GU, and HI dictionaries", () => {
  for (const rel of [
    "src/lib/i18n/messages/en.ts",
    "src/lib/i18n/messages/gu.ts",
    "src/lib/i18n/messages/hi.ts",
  ]) {
    const src = read(rel);
    assert.ok(src.includes("stage2:"), `${rel} missing stage2`);
    assert.ok(src.includes("teachers:"), `${rel} missing stage2.teachers`);
    assert.ok(src.includes("teacherPortal:"), `${rel} missing stage2.teacherPortal`);
    assert.ok(src.includes("exportCsv:"), `${rel} missing exportCsv`);
  }
});

console.log(`\nALL ${passed} STAGE 2 CHECKS PASSED`);
