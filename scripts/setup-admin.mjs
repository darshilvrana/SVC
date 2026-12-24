import crypto from "node:crypto";
import postgres from "postgres";

/**
 * Secure Initial Administrator Provisioning Script (PostgreSQL / Supabase)
 *
 * Usage (PowerShell):
 *   $env:DATABASE_URL="postgresql://..."
 *   $env:SVC_ADMIN_USERNAME="admin"
 *   $env:SVC_ADMIN_PASSWORD="YourStrongPassword123!"
 *   $env:SVC_ADMIN_NAME="SVC Administrator"
 *   npm run setup:admin
 *
 * No credentials are ever hardcoded in source code.
 */

const connectionString = process.env.DATABASE_URL?.trim();
const username = process.env.SVC_ADMIN_USERNAME?.trim().toLowerCase();
const password = process.env.SVC_ADMIN_PASSWORD;
const fullName = process.env.SVC_ADMIN_NAME?.trim() || "SVC Administrator";

if (!connectionString) {
  console.error(
    "\n[SVC Setup] Missing DATABASE_URL environment variable.\n" +
      "Set DATABASE_URL to your Supabase PostgreSQL URI before running setup:admin.\n"
  );
  process.exit(1);
}

if (!username || !password) {
  console.error(
    "\n[SVC Setup] Missing required environment variables.\n" +
      "Please provide SVC_ADMIN_USERNAME and SVC_ADMIN_PASSWORD.\n"
  );
  process.exit(1);
}

if (password.length < 10) {
  console.error("[SVC Setup] Error: SVC_ADMIN_PASSWORD must be at least 10 characters long.");
  process.exit(1);
}

const useSsl = process.env.DATABASE_SSL !== "false";
const sql = postgres(connectionString, {
  prepare: false,
  max: 1,
  ssl: useSsl ? "require" : false,
});

try {
  const salt = crypto.randomBytes(16).toString("hex");
  const derived = crypto.scryptSync(password, salt, 64).toString("hex");
  const passwordHash = `scrypt:${salt}:${derived}`;

  await sql.begin(async (tx) => {
    const existingRows = await tx`
      SELECT id, role FROM users WHERE LOWER(username) = ${username} LIMIT 1
    `;
    const existing = existingRows[0];

    if (existing) {
      if (existing.role !== "ADMIN") {
        throw new Error(`Username "${username}" already exists as a non-admin account.`);
      }
      await tx`
        UPDATE users
        SET password_hash = ${passwordHash}, full_name = ${fullName}, status = 'ACTIVE', updated_at = NOW()
        WHERE id = ${existing.id}
      `;
      await tx`
        INSERT INTO audit_logs (id, actor_user_id, action, entity_type, entity_id, new_value)
        VALUES (${crypto.randomUUID()}, ${existing.id}, 'ADMIN_CREDENTIAL_ROTATED', 'USER', ${existing.id}, ${JSON.stringify({ username })})
      `;
      console.log(`[SVC Setup] Existing admin account "${username}" updated successfully.`);
    } else {
      const userId = crypto.randomUUID();
      await tx`
        INSERT INTO users (id, username, password_hash, full_name, role, status, preferred_locale)
        VALUES (${userId}, ${username}, ${passwordHash}, ${fullName}, 'ADMIN', 'ACTIVE', 'en')
      `;
      await tx`
        INSERT INTO audit_logs (id, actor_user_id, action, entity_type, entity_id, new_value)
        VALUES (${crypto.randomUUID()}, ${userId}, 'ADMIN_PROVISIONED', 'USER', ${userId}, ${JSON.stringify({ username, fullName })})
      `;
      console.log(`[SVC Setup] Admin account "${username}" provisioned successfully.`);
    }
  });
} catch (err) {
  console.error("[SVC Setup] Failed:", err instanceof Error ? err.message : err);
  process.exitCode = 1;
} finally {
  await sql.end();
}
