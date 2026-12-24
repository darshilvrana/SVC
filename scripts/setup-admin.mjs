import crypto from "node:crypto";
import fs from "node:fs";
import path from "node:path";
import { DatabaseSync } from "node:sqlite";

/**
 * Secure Initial Administrator Provisioning Script
 *
 * Usage:
 *   SVC_ADMIN_USERNAME="admin" SVC_ADMIN_PASSWORD="StrongPassword123!" SVC_ADMIN_NAME="Institute Director" npm run setup:admin
 *
 * No credentials are ever hardcoded in source code.
 */

const username = process.env.SVC_ADMIN_USERNAME?.trim().toLowerCase();
const password = process.env.SVC_ADMIN_PASSWORD;
const fullName = process.env.SVC_ADMIN_NAME?.trim() || "SVC Administrator";

if (!username || !password) {
  console.error(
    "\n[SVC Setup] Missing required environment variables.\n" +
      "Please provide SVC_ADMIN_USERNAME and SVC_ADMIN_PASSWORD.\n\n" +
      "PowerShell example:\n" +
      '  $env:SVC_ADMIN_USERNAME="director"; $env:SVC_ADMIN_PASSWORD="YourStrongPassword!"; npm run setup:admin\n'
  );
  process.exit(1);
}

if (password.length < 10) {
  console.error("[SVC Setup] Error: SVC_ADMIN_PASSWORD must be at least 10 characters long.");
  process.exit(1);
}

const configuredDbPath = process.env.SVC_DB_PATH?.trim();
const dbPath = configuredDbPath
  ? path.isAbsolute(configuredDbPath)
    ? configuredDbPath
    : path.resolve(process.cwd(), configuredDbPath)
  : path.join(process.cwd(), "data", "svc.db");

fs.mkdirSync(path.dirname(dbPath), { recursive: true });

const db = new DatabaseSync(dbPath);
db.exec(`
  PRAGMA journal_mode = WAL;
  PRAGMA foreign_keys = ON;
  CREATE TABLE IF NOT EXISTS users (
    id TEXT PRIMARY KEY,
    username TEXT NOT NULL UNIQUE,
    password_hash TEXT NOT NULL,
    full_name TEXT NOT NULL,
    role TEXT NOT NULL CHECK(role IN ('ADMIN', 'STUDENT')),
    status TEXT NOT NULL DEFAULT 'ACTIVE' CHECK(status IN ('ACTIVE', 'INACTIVE', 'ARCHIVED')),
    preferred_locale TEXT NOT NULL DEFAULT 'en' CHECK(preferred_locale IN ('en', 'gu', 'hi')),
    phone TEXT,
    email TEXT,
    created_at TEXT NOT NULL DEFAULT (datetime('now')),
    updated_at TEXT NOT NULL DEFAULT (datetime('now'))
  );
  CREATE TABLE IF NOT EXISTS audit_logs (
    id TEXT PRIMARY KEY,
    actor_user_id TEXT,
    action TEXT NOT NULL,
    entity_type TEXT NOT NULL,
    entity_id TEXT,
    previous_value TEXT,
    new_value TEXT,
    created_at TEXT NOT NULL DEFAULT (datetime('now')),
    FOREIGN KEY (actor_user_id) REFERENCES users(id) ON DELETE SET NULL
  );
`);

const salt = crypto.randomBytes(16).toString("hex");
const derived = crypto.scryptSync(password, salt, 64).toString("hex");
const passwordHash = `scrypt:${salt}:${derived}`;

const existing = db.prepare("SELECT id, role FROM users WHERE lower(username) = ?").get(username);

if (existing) {
  if (existing.role !== "ADMIN") {
    console.error(`[SVC Setup] Error: Username "${username}" already exists as a non-admin account.`);
    process.exit(1);
  }
  db.prepare(
    "UPDATE users SET password_hash = ?, full_name = ?, status = 'ACTIVE', updated_at = datetime('now') WHERE id = ?"
  ).run(passwordHash, fullName, existing.id);
  db.prepare(
    "INSERT INTO audit_logs (id, actor_user_id, action, entity_type, entity_id, new_value) VALUES (?, ?, ?, ?, ?, ?)"
  ).run(crypto.randomUUID(), existing.id, "ADMIN_CREDENTIAL_ROTATED", "USER", existing.id, JSON.stringify({ username }));
  console.log(`[SVC Setup] Existing admin account "${username}" updated successfully.`);
} else {
  const userId = crypto.randomUUID();
  db.prepare(
    `INSERT INTO users (id, username, password_hash, full_name, role, status, preferred_locale)
     VALUES (?, ?, ?, ?, 'ADMIN', 'ACTIVE', 'en')`
  ).run(userId, username, passwordHash, fullName);
  db.prepare(
    "INSERT INTO audit_logs (id, actor_user_id, action, entity_type, entity_id, new_value) VALUES (?, ?, ?, ?, ?, ?)"
  ).run(crypto.randomUUID(), userId, "ADMIN_PROVISIONED", "USER", userId, JSON.stringify({ username, fullName }));
  console.log(`[SVC Setup] Admin account "${username}" provisioned successfully.`);
}

db.close();
