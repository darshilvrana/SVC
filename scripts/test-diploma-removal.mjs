import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";

const root = process.cwd();
const read = (rel) => fs.readFileSync(path.join(root, rel), "utf8");

let passed = 0;
function check(name, fn) {
  fn();
  passed += 1;
  console.log(`PASS [${passed}]: ${name}`);
}

const DIPLOMA_RE = /diploma|ડિપ્લોમા|डिप्लोमा/i;

function walkFiles(dir) {
  const results = [];
  for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
    const full = path.join(dir, entry.name);
    if (entry.isDirectory()) results.push(...walkFiles(full));
    else results.push(full);
  }
  return results;
}

check("Zero Diploma references in src/components/", () => {
  const hits = [];
  for (const file of walkFiles(path.join(root, "src/components"))) {
    const text = fs.readFileSync(file, "utf8");
    if (DIPLOMA_RE.test(text)) {
      hits.push(path.relative(root, file));
    }
  }
  assert.deepEqual(hits, [], `Unexpected Diploma refs in components: ${hits.join(", ")}`);
});

check("Zero Diploma references in EN/GU/HI i18n messages", () => {
  const files = [
    "src/lib/i18n/messages/en.ts",
    "src/lib/i18n/messages/gu.ts",
    "src/lib/i18n/messages/hi.ts",
  ];
  for (const rel of files) {
    const text = read(rel);
    assert.equal(DIPLOMA_RE.test(text), false, `Found Diploma text in ${rel}`);
    assert.match(text, /Commerce|કોમર્સ|कॉमर्स/, `Missing College Commerce in ${rel}`);
  }
});

check("EducationCategoryItem icon type excludes diploma", () => {
  const types = read("src/lib/types.ts");
  assert.equal(DIPLOMA_RE.test(types), false, "types.ts should not include diploma icon union");
  assert.match(types, /icon:\s*"school"\s*\|\s*"commerce"\s*\|\s*"layers"/);
});

check("getEducationCatalog and getPublicCourseBySlug exclude diploma", () => {
  const queries = read("src/lib/db/queries.ts");
  assert.match(queries, /DISCONTINUED_CATEGORY_ID\s*=\s*"cat-diploma"/);
  assert.match(queries, /DISCONTINUED_CATEGORY_SLUG\s*=\s*"diploma"/);
  assert.match(queries, /export function isDiscontinuedCourseInput/);
  assert.match(queries, /LOWER\(ec\.slug\)\s*<>\s*\$\{DISCONTINUED_CATEGORY_SLUG\}/);

  const pub = read("src/lib/db/public.ts");
  assert.match(pub, /ec\.id\s*<>\s*'cat-diploma'/);
  assert.match(pub, /LOWER\(ec\.slug\)\s*<>\s*'diploma'/);
});

check("Admin catalog, admissions, and student APIs block Diploma", () => {
  const catalogGet = read("src/app/api/admin/catalog/route.ts");
  assert.match(catalogGet, /LOWER\(ec\.slug\)\s*<>\s*'diploma'/);

  const coursesPost = read("src/app/api/admin/catalog/courses/route.ts");
  assert.match(coursesPost, /isDiscontinuedCourseInput/);
  assert.match(coursesPost, /diplomaDiscontinued/);

  const coursePatch = read("src/app/api/admin/catalog/courses/[id]/route.ts");
  assert.match(coursePatch, /isDiscontinuedCourseInput/);
  assert.match(coursePatch, /diplomaDiscontinued/);

  const batchesPost = read("src/app/api/admin/catalog/batches/route.ts");
  assert.match(batchesPost, /diplomaDiscontinued/);

  const subjectsPost = read("src/app/api/admin/catalog/subjects/route.ts");
  assert.match(subjectsPost, /diplomaDiscontinued/);

  const admissionsPost = read("src/app/api/admissions/route.ts");
  assert.match(admissionsPost, /JOIN education_categories ec ON ec\.id = c\.category_id/);
  assert.match(admissionsPost, /LOWER\(ec\.slug\)\s*<>\s*'diploma'/);

  const admissionConvert = read("src/app/api/admin/admissions/[id]/convert/route.ts");
  assert.match(admissionConvert, /diplomaDiscontinued/);

  const studentsPost = read("src/app/api/admin/students/route.ts");
  assert.match(studentsPost, /DIPLOMA_DISCONTINUED/);
  assert.match(studentsPost, /diplomaDiscontinued/);

  const studentPatch = read("src/app/api/admin/students/[id]/route.ts");
  assert.match(studentPatch, /DIPLOMA_DISCONTINUED/);
  assert.match(studentPatch, /diplomaDiscontinued/);
});

check("Public footer keeps Standard 1–12 and College Commerce without Diploma", () => {
  const shell = read("src/components/public/PublicShell.tsx");
  assert.match(shell, /Standard 1–12/);
  assert.match(shell, /College Commerce/);
  assert.equal(/Diploma Courses/i.test(shell), false);
});

check("Migration 0015 is additive, reversible, and non-destructive", () => {
  const sql = read("supabase/migrations/0015_deactivate_diploma.sql");
  assert.match(sql, /UPDATE courses[\s\S]*SET is_active = FALSE/i);
  assert.match(sql, /UPDATE education_categories[\s\S]*SET is_active = FALSE/i);
  assert.match(sql, /-- Rollback/i);
  assert.equal(/\bDELETE\s+FROM\b/i.test(sql), false, "Must not DELETE historical records");
  assert.equal(/\bDROP\s+TABLE\b/i.test(sql), false, "Must not DROP tables");

  // Historical seed 0003 preserved intact
  const seed = read("supabase/migrations/0003_seed_academic_catalog.sql");
  assert.match(seed, /cat-diploma/);
});

console.log(`\nALL ${passed}/${passed} DIPLOMA REMOVAL CHECKS PASSED!`);
