-- =============================================================================
-- SVC Phase 5C Hardening: Shared Login Rate Limits & Payment Idempotency
-- Migration: 0009_phase5c_hardening.sql
--
-- Non-destructive, backward-compatible, idempotent, atomic.
-- - Does NOT modify migrations 0001–0008 or existing records.
-- - Adds login_rate_limits for atomic cross-instance serverless brute-force protection.
-- - Adds optional idempotency_key column & partial unique reference_no index on fee_payments.
-- - Enables deny-by-default RLS on login_rate_limits (zero permissive policies).
--
-- DO NOT execute automatically against production without explicit review.
-- =============================================================================

BEGIN;

-- 1. Shared persistent login rate limiter (atomic across Vercel serverless instances)
CREATE TABLE IF NOT EXISTS login_rate_limits (
  rate_key TEXT PRIMARY KEY,
  attempts INTEGER NOT NULL DEFAULT 0 CHECK (attempts >= 0),
  reset_at TIMESTAMPTZ NOT NULL,
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_login_rate_limits_reset ON login_rate_limits(reset_at);

ALTER TABLE login_rate_limits ENABLE ROW LEVEL SECURITY;

-- 2. Payment idempotency key (nullable for legacy rows)
ALTER TABLE fee_payments
  ADD COLUMN IF NOT EXISTS idempotency_key TEXT;

CREATE UNIQUE INDEX IF NOT EXISTS idx_fee_payments_idempotency_key
  ON fee_payments (idempotency_key)
  WHERE idempotency_key IS NOT NULL;

-- 3. Prevent accidental reuse of active transaction/reference numbers
CREATE UNIQUE INDEX IF NOT EXISTS idx_fee_payments_unique_active_ref
  ON fee_payments (LOWER(reference_no))
  WHERE reference_no IS NOT NULL
    AND reference_no <> ''
    AND status IN ('PENDING', 'CONFIRMED');

COMMIT;
