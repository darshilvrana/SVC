import postgres from "postgres";
import { createClient } from "@supabase/supabase-js";

const dbUrl = process.env.DATABASE_URL?.trim();
const supabaseUrl = process.env.SUPABASE_URL?.trim();
const serviceKey = process.env.SUPABASE_SERVICE_ROLE_KEY?.trim();
const bucket = process.env.SUPABASE_STORAGE_BUCKET?.trim() || "svc-study-materials";

if (!dbUrl) {
  console.error("[Verify] DATABASE_URL is not set. Cannot run live PostgreSQL verification.");
  process.exit(1);
}

const useSsl = process.env.DATABASE_SSL !== "false";
const sql = postgres(dbUrl, { prepare: false, max: 1, ssl: useSsl ? "require" : false });

const expectedTables = [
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

try {
  const ping = await sql`SELECT NOW() AS server_time`;
  console.log("[Verify] PostgreSQL connected OK:", ping[0]?.server_time);

  const tables = await sql`
    SELECT tablename, rowsecurity
    FROM pg_tables
    WHERE schemaname = 'public'
  `;
  const tableMap = new Map(tables.map((t) => [t.tablename, t.rowsecurity]));

  for (const name of expectedTables) {
    if (!tableMap.has(name)) throw new Error(`Missing table: ${name}`);
    if (!tableMap.get(name)) throw new Error(`RLS not enabled on table: ${name}`);
  }
  console.log(`[Verify] All ${expectedTables.length} tables exist with RLS enabled.`);

  const counts = await sql`
    SELECT
      (SELECT COUNT(*)::int FROM education_categories) AS categories,
      (SELECT COUNT(*)::int FROM courses) AS courses,
      (SELECT COUNT(*)::int FROM users WHERE role = 'ADMIN' AND status = 'ACTIVE') AS active_admins
  `;
  console.log("[Verify] Counts:", counts[0]);

  if (supabaseUrl && serviceKey) {
    const supabase = createClient(supabaseUrl, serviceKey, {
      auth: { autoRefreshToken: false, persistSession: false },
    });
    const { data, error } = await supabase.storage.getBucket(bucket);
    if (error || !data) {
      throw new Error(`Storage bucket "${bucket}" not accessible: ${error?.message ?? "missing"}`);
    }
    if (data.public) {
      throw new Error(`SECURITY ERROR: Bucket "${bucket}" is PUBLIC. Set public = false.`);
    }
    console.log(`[Verify] Storage bucket "${bucket}" exists and is PRIVATE.`);
  } else {
    console.log("[Verify] Skipping Storage check (SUPABASE_URL or SUPABASE_SERVICE_ROLE_KEY not set).");
  }

  console.log("\n[Verify] LIVE SUPABASE VERIFICATION PASSED!");
} catch (err) {
  console.error("[Verify] FAILED:", err instanceof Error ? err.message : err);
  process.exitCode = 1;
} finally {
  await sql.end();
}
