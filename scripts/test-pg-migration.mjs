import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";

const root = process.cwd();
const m1 = fs.readFileSync(path.join(root, "supabase/migrations/0001_initial_schema.sql"), "utf8");
const m2 = fs.readFileSync(path.join(root, "supabase/migrations/0002_rls_policies.sql"), "utf8");
const m3 = fs.readFileSync(path.join(root, "supabase/migrations/0003_seed_academic_catalog.sql"), "utf8");

// 1. All canonical tables present
const requiredTables = [
  "users",
  "sessions",
  "education_categories",
  "courses",
  "subjects",
  "batches",
  "student_profiles",
  "fee_accounts",
  "fee_payments",
  "timetable_entries",
  "announcements",
  "announcement_reads",
  "schedules",
  "study_materials",
  "attendance_records",
  "audit_logs",
  "site_content",
];

for (const tbl of requiredTables) {
  assert.match(m1, new RegExp(`CREATE TABLE IF NOT EXISTS ${tbl}\\b`), `Missing table ${tbl}`);
  assert.match(m2, new RegExp(`ALTER TABLE ${tbl} ENABLE ROW LEVEL SECURITY`), `RLS not enabled for ${tbl}`);
}
console.log(`PASS: All ${requiredTables.length} tables created with RLS enabled`);

// 2. Monetary fields use NUMERIC, never float/real
assert.match(m1, /total_fees\s+NUMERIC\(12,\s*2\)/, "total_fees must use NUMERIC(12,2)");
assert.match(m1, /amount\s+NUMERIC\(12,\s*2\)/, "amount must use NUMERIC(12,2)");
assert.doesNotMatch(m1, /\b(FLOAT|DOUBLE PRECISION|REAL)\b/i, "No floating-point monetary types allowed");
console.log("PASS: Monetary fields use NUMERIC(12, 2)");

// 3. Seed is idempotent and contains zero fake users/payments
assert.match(m3, /ON CONFLICT \(id\) DO NOTHING/g);
assert.doesNotMatch(m3, /INSERT INTO (users|fee_payments|fee_accounts|attendance_records|student_profiles)/i);
console.log("PASS: Academic seed is idempotent and free of fake students/payments/admins");

// 4. Zero node:sqlite imports remain anywhere in src/
function walk(dir) {
  const results = [];
  for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
    const full = path.join(dir, entry.name);
    if (entry.isDirectory()) results.push(...walk(full));
    else if (/\.(ts|tsx)$/.test(entry.name)) results.push(full);
  }
  return results;
}

const sqliteRefs = walk(path.join(root, "src")).filter((f) =>
  fs.readFileSync(f, "utf8").includes("node:sqlite")
);
assert.equal(sqliteRefs.length, 0, `Found leftover node:sqlite imports: ${sqliteRefs.join(", ")}`);
console.log("PASS: Zero node:sqlite references remain in src/");

// 5. Public content defaults private
assert.match(m1, /is_public BOOLEAN NOT NULL DEFAULT FALSE/g);
console.log("PASS: announcements & schedules default to is_public = FALSE");

console.log("\nALL POSTGRESQL MIGRATION STATIC CHECKS PASSED!");
