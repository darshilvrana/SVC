import fs from "node:fs";
import path from "node:path";
import postgres from "postgres";
import { createClient } from "@supabase/supabase-js";

/**
 * Safe, idempotent migration of local study materials (./data/materials)
 * into the private Supabase Storage bucket.
 *
 * NEVER deletes local source files.
 */

const dbUrl = process.env.DATABASE_URL?.trim();
const supabaseUrl = process.env.SUPABASE_URL?.trim();
const serviceKey = process.env.SUPABASE_SERVICE_ROLE_KEY?.trim();
const bucket = process.env.SUPABASE_STORAGE_BUCKET?.trim() || "svc-study-materials";
const localDir = process.env.SVC_STORAGE_DIR?.trim() || path.join(process.cwd(), "data", "materials");

if (!dbUrl || !supabaseUrl || !serviceKey) {
  console.error(
    "[Migrate Materials] Missing DATABASE_URL, SUPABASE_URL, or SUPABASE_SERVICE_ROLE_KEY."
  );
  process.exit(1);
}

const sql = postgres(dbUrl, {
  prepare: false,
  max: 1,
  ssl: process.env.DATABASE_SSL !== "false" ? "require" : false,
});

const supabase = createClient(supabaseUrl, serviceKey, {
  auth: { autoRefreshToken: false, persistSession: false },
});

try {
  const rows = await sql`
    SELECT id, storage_key, mime_type, file_size FROM study_materials
  `;

  let uploaded = 0;
  let skipped = 0;

  for (const row of rows) {
    // Skip objects already migrated with supabase: prefix
    if (String(row.storage_key).startsWith("supabase:")) {
      skipped++;
      continue;
    }

    const safeFile = path.basename(String(row.storage_key));
    const localPath = path.resolve(localDir, safeFile);
    if (!fs.existsSync(localPath)) {
      console.warn(`[Migrate Materials] Local file missing for ${row.id}: ${safeFile}`);
      continue;
    }

    const buffer = fs.readFileSync(localPath);
    const objectPath = `materials/migrated/${safeFile}`;
    const { error } = await supabase.storage.from(bucket).upload(objectPath, buffer, {
      contentType: row.mime_type,
      upsert: false,
    });

    if (error && !/already exists/i.test(error.message)) {
      throw new Error(`Upload failed for ${row.id}: ${error.message}`);
    }

    await sql`
      UPDATE study_materials
      SET storage_key = ${`supabase:${objectPath}`}, updated_at = NOW()
      WHERE id = ${row.id}
    `;
    uploaded++;
  }

  console.log(`[Migrate Materials] Done. Uploaded: ${uploaded}, Skipped: ${skipped}. Local files preserved.`);
} finally {
  await sql.end();
}
