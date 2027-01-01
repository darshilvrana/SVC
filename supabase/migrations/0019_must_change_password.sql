-- Phase: Mandatory first-login password change support (additive, idempotent, safe)
-- Existing accounts default to FALSE so no staff/admin/owner/existing student is impacted.

BEGIN;

ALTER TABLE users
  ADD COLUMN IF NOT EXISTS must_change_password BOOLEAN NOT NULL DEFAULT FALSE;

CREATE INDEX IF NOT EXISTS idx_users_must_change_password
  ON users (must_change_password)
  WHERE must_change_password = TRUE;

COMMIT;
