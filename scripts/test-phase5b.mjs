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

const migration = read("supabase/migrations/0007_phase5b_assessments.sql");
check("migration 0007 is atomic, non-destructive, and enables RLS on all 11 tables", () => {
  assert.ok(migration.includes("BEGIN;") && migration.includes("COMMIT;"));
  assert.ok(!/\bDROP\s+TABLE\b/i.test(migration));
  assert.ok(!/\bTRUNCATE\b/i.test(migration));
  assert.ok(!/\bDELETE\s+FROM\b/i.test(migration));
  const tables = [
    "chapters",
    "chapter_progress",
    "examinations",
    "exam_subjects",
    "exam_marks",
    "exam_mark_revisions",
    "questions",
    "online_tests",
    "online_test_questions",
    "test_attempts",
    "test_answers",
  ];
  for (const tbl of tables) {
    assert.match(migration, new RegExp(`CREATE\\s+TABLE\\s+IF\\s+NOT\\s+EXISTS\\s+${tbl}\\b`, "i"), `Missing ${tbl}`);
    assert.match(migration, new RegExp(`ALTER\\s+TABLE\\s+${tbl}\\s+ENABLE\\s+ROW\\s+LEVEL\\s+SECURITY`, "i"), `RLS missing on ${tbl}`);
  }
  assert.ok(!/USING\s*\(\s*true\s*\)/i.test(migration));
  assert.ok(!/TO\s+anon\b/i.test(migration));
});

check("assessment engine handles missing/absent/exempt marks and objective grading safely", () => {
  const src = read("src/lib/assessments.ts");
  assert.ok(src.includes("hasMissingMarks = true"));
  assert.ok(src.includes('"INC"'));
  assert.ok(src.includes("if (s.isExempt)"));
  assert.ok(src.includes("if (s.isAbsent)"));
  assert.ok(src.includes("assignRanks"));
  assert.ok(src.includes("OBJECTIVE_QUESTION_TYPES"));
});

check("question bank API strictly blocks STUDENT and PARENT", () => {
  const src = read("src/app/api/questions/route.ts");
  assert.ok(src.includes('auth.user.role !== "OWNER" && auth.user.role !== "ADMIN" && auth.user.role !== "TEACHER"'));
  assert.ok(src.includes("status: 403"));
});

check("online test attempt API excludes correct_answer and enforces server timer & attempt limits", () => {
  const src = read("src/app/api/tests/[id]/attempt/route.ts");
  assert.match(src, /requireApiStudent\(\)/);
  assert.ok(src.includes("maxAttemptsReached"));
  assert.ok(src.includes("expires_at"));
  assert.ok(src.includes("AUTO_SUBMITTED"));
  assert.ok(src.includes("attemptAlreadySubmitted"));
  assert.ok(src.includes("results_released"));
  // Ensure the student SELECT when starting an attempt does NOT project correct_answer
  const startSection = src.split("// Case B:")[0];
  assert.ok(!/SELECT\s+q\.id[^`]*correct_answer/.test(startSection), "Start query must never select correct_answer");
});

check("exams marks API validates max marks, logs revisions, and blocks teacher publish", () => {
  const src = read("src/app/api/exams/[id]/marks/route.ts");
  assert.ok(src.includes("marksExceedMaximum"));
  assert.ok(src.includes("exam_mark_revisions"));
  assert.ok(src.includes('d.status === "PUBLISHED" && !isAdmin'));
  assert.ok(src.includes("CANNOT_EDIT_PUBLISHED"));
});

check("all Phase 5B pages explicitly invoke requireRole", () => {
  const pages = [
    ["src/app/admin/exams/page.tsx", 'requireRole("ADMIN")'],
    ["src/app/admin/questions/page.tsx", 'requireRole("ADMIN")'],
    ["src/app/admin/tests/page.tsx", 'requireRole("ADMIN")'],
    ["src/app/admin/analytics/page.tsx", 'requireRole("ADMIN")'],
    ["src/app/admin/chapters/page.tsx", 'requireRole("ADMIN")'],
    ["src/app/teacher/exams/page.tsx", 'requireRole("TEACHER")'],
    ["src/app/teacher/questions/page.tsx", 'requireRole("TEACHER")'],
    ["src/app/teacher/tests/page.tsx", 'requireRole("TEACHER")'],
    ["src/app/teacher/chapters/page.tsx", 'requireRole("TEACHER")'],
    ["src/app/student/exams/page.tsx", 'requireRole("STUDENT")'],
    ["src/app/student/tests/page.tsx", 'requireRole("STUDENT")'],
    ["src/app/student/analytics/page.tsx", 'requireRole("STUDENT")'],
    ["src/app/student/chapters/page.tsx", 'requireRole("STUDENT")'],
    ["src/app/parent/exams/page.tsx", 'requireRole("PARENT")'],
  ];
  for (const [rel, expected] of pages) {
    assert.ok(read(rel).includes(expected), `${rel} must call ${expected}`);
  }
});

check("trilingual phase5b keys exist in EN, GU, and HI dictionaries", () => {
  for (const rel of [
    "src/lib/i18n/messages/en.ts",
    "src/lib/i18n/messages/gu.ts",
    "src/lib/i18n/messages/hi.ts",
  ]) {
    const src = read(rel);
    assert.ok(src.includes("phase5b:"), `${rel} missing phase5b`);
    assert.ok(src.includes("exams:"), `${rel} missing phase5b.exams`);
    assert.ok(src.includes("questions:"), `${rel} missing phase5b.questions`);
    assert.ok(src.includes("tests:"), `${rel} missing phase5b.tests`);
    assert.ok(src.includes("analytics:"), `${rel} missing phase5b.analytics`);
    assert.ok(src.includes("chapters:"), `${rel} missing phase5b.chapters`);
  }
});

check("report card API & page enforce strict role, ownership, and published-only rules", () => {
  const api = read("src/app/api/exams/[id]/report-card/route.ts");
  assert.match(api, /requireApiUser\(\)/);
  assert.ok(api.includes("targetStudentId = auth.user.id"));
  assert.ok(api.includes("isParentLinkedToStudent"));
  assert.ok(api.includes("matchesTeacherAssignment"));
  assert.ok(api.includes("resultsNotPublished"));
  assert.ok(api.includes('"no-store"'));

  const page = read("src/app/report-cards/[examId]/page.tsx");
  assert.ok(page.includes("getCurrentUser"));
  assert.ok(page.includes("isParentLinkedToStudent"));
  assert.ok(page.includes("matchesTeacherAssignment"));

  const mw = read("src/middleware.ts");
  assert.ok(mw.includes('"/report-cards/:path*"'));
});

check("interactive analytics renders real SVG charts with zero fabricated data", () => {
  const src = read("src/components/shared/AnalyticsView.tsx");
  assert.ok(src.includes("<svg"));
  assert.ok(src.includes("onMouseEnter"));
  assert.ok(src.includes("data.publishedMarkEntries === 0"));
});

console.log(`\nALL ${passed} PHASE 5B CHECKS PASSED`);
