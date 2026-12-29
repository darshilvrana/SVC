import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";

const root = process.cwd();

// 1. Validate migration 0011 static safety guarantees
const mig = fs.readFileSync(
  path.join(root, "supabase/migrations/0011_timetable_enhancement.sql"),
  "utf8"
);
assert.match(mig, /\bBEGIN;/, "Migration 0011 must start with BEGIN;");
assert.match(mig, /\bCOMMIT;/, "Migration 0011 must end with COMMIT;");
assert.match(mig, /BETWEEN 1 AND 7/, "Migration 0011 must expand weekday to 1..7 (Sunday)");
assert.match(mig, /ENABLE ROW LEVEL SECURITY/, "Migration 0011 must enforce RLS");
assert.match(mig, /timetable_session_windows/, "Migration 0011 must create session windows table");
assert.doesNotMatch(mig, /CREATE POLICY.*USING\s*\(\s*TRUE\s*\)/i, "Must not add permissive public RLS policy");

// 2. Validate seed SQL safety guarantees (draft-only, no fabricated published entries)
const seed = fs.readFileSync(
  path.join(root, "supabase/seeds/0011_seed_gujarati_timetables.sql"),
  "utf8"
);
assert.match(seed, /ON CONFLICT \(id\) DO NOTHING/, "Seed SQL must be idempotent");
assert.match(seed, /ચિત્રકામ/, "Seed SQL must preserve original Gujarati ચિત્રકામ");
assert.match(seed, /સા\.વિ \(ઉ\)/, "Seed SQL must preserve original Gujarati સા.વિ (ઉ)");
assert.match(seed, /૬\.૧૫ થી ૭\.૩૦/, "Seed SQL must preserve printed 6:15-7:30 PM note");
assert.doesNotMatch(seed, /,\s*TRUE\s*,\s*(TRUE|FALSE)\s*,/i, "Seed rows must remain unpublished (is_published = FALSE)");

// 3. Validate timetable helper source contracts
const helper = fs.readFileSync(path.join(root, "src/lib/timetable.ts"), "utf8");
assert.match(helper, /7:\s*\{\s*short:\s*"Sun"/, "Helper must support Sunday (7) in EN");
assert.match(helper, /7:\s*\{\s*short:\s*"રવિ"/, "Helper must support Sunday (7) in GU");
assert.match(helper, /7:\s*\{\s*short:\s*"रवि"/, "Helper must support Sunday (7) in HI");

// 4. Verify all portal routes exist
for (const rel of [
  "src/app/admin/timetable/page.tsx",
  "src/app/teacher/timetable/page.tsx",
  "src/app/student/timetable/page.tsx",
  "src/app/parent/timetable/page.tsx",
  "src/components/shared/TimetableDisplay.tsx",
  "src/components/admin/AdminTimetableView.tsx",
  "src/components/teacher/TeacherTimetableView.tsx",
  "src/components/student/StudentTimetableView.tsx",
  "src/components/parent/ParentTimetableView.tsx",
]) {
  assert.ok(fs.existsSync(path.join(root, rel)), `Missing required file: ${rel}`);
}

console.log("[test-timetable] ALL STATIC, SQL, SAFETY & ROUTE CHECKS PASSED");
