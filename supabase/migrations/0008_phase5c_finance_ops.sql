-- =============================================================================
-- SVC Phase 5C: Public Fees, Fee Snapshots, Adjustments, Ledger Reversals,
--               Receipts, Notifications, Certificates & Reminder History
-- Migration: 0008_phase5c_finance_ops.sql
--
-- Non-destructive, backward-compatible, idempotent, atomic.
-- - Does NOT modify migrations 0001–0007 or historical fee/student records.
-- - Reuses users, courses, batches, fee_accounts, fee_payments, audit_logs.
-- - Enables deny-by-default RLS on EVERY new table.
-- - Only fee_structures (active + published) has a read-only anon SELECT policy.
--
-- DO NOT execute automatically against production without explicit review.
-- =============================================================================

BEGIN;

-- 1. Public Fee Structure configuration
CREATE TABLE IF NOT EXISTS fee_structures (
  id TEXT PRIMARY KEY,
  course_id TEXT NOT NULL REFERENCES courses(id) ON DELETE CASCADE,
  stream_label TEXT,
  duration_months SMALLINT NOT NULL CHECK (duration_months IN (3, 6, 12)),
  amount NUMERIC(12, 2) NOT NULL CHECK (amount > 0),
  academic_year TEXT NOT NULL DEFAULT '2026-27',
  effective_date DATE NOT NULL DEFAULT CURRENT_DATE,
  description TEXT,
  notes TEXT,
  is_active BOOLEAN NOT NULL DEFAULT TRUE,
  is_published BOOLEAN NOT NULL DEFAULT TRUE,
  created_by TEXT REFERENCES users(id) ON DELETE SET NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE UNIQUE INDEX IF NOT EXISTS idx_fee_structures_unique_scope
  ON fee_structures (course_id, COALESCE(stream_label, ''), duration_months, academic_year);

CREATE INDEX IF NOT EXISTS idx_fee_structures_public
  ON fee_structures (is_active, is_published, academic_year);

-- 2. Immutable Fee Assignment Snapshots
CREATE TABLE IF NOT EXISTS fee_assignment_snapshots (
  id TEXT PRIMARY KEY,
  fee_account_id TEXT NOT NULL REFERENCES fee_accounts(id) ON DELETE CASCADE,
  student_user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  fee_structure_id TEXT REFERENCES fee_structures(id) ON DELETE SET NULL,
  duration_months SMALLINT CHECK (duration_months IS NULL OR duration_months IN (3, 6, 12)),
  assigned_amount NUMERIC(12, 2) NOT NULL CHECK (assigned_amount >= 0),
  academic_year TEXT NOT NULL,
  source TEXT NOT NULL CHECK (source IN ('STRUCTURE_AUTO', 'MANUAL_OVERRIDE')),
  notes TEXT,
  assigned_by TEXT REFERENCES users(id) ON DELETE SET NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_fee_snapshots_student ON fee_assignment_snapshots(student_user_id);

-- 3. Authorized Fee Adjustments / Discounts / Scholarships
CREATE TABLE IF NOT EXISTS fee_adjustments (
  id TEXT PRIMARY KEY,
  fee_account_id TEXT NOT NULL REFERENCES fee_accounts(id) ON DELETE CASCADE,
  amount NUMERIC(12, 2) NOT NULL,
  adjustment_type TEXT NOT NULL CHECK (adjustment_type IN ('DISCOUNT', 'SCHOLARSHIP', 'PENALTY', 'WAIVER', 'OTHER')),
  reason TEXT NOT NULL,
  authorized_by TEXT REFERENCES users(id) ON DELETE SET NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_fee_adjustments_account ON fee_adjustments(fee_account_id);

-- 4. Immutable Payment Reversals
CREATE TABLE IF NOT EXISTS payment_reversals (
  id TEXT PRIMARY KEY,
  payment_id TEXT NOT NULL REFERENCES fee_payments(id) ON DELETE RESTRICT,
  reversal_amount NUMERIC(12, 2) NOT NULL CHECK (reversal_amount > 0),
  reason TEXT NOT NULL,
  authorized_by TEXT REFERENCES users(id) ON DELETE SET NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_payment_reversals_payment ON payment_reversals(payment_id);

-- 5. Printable Payment Receipts
CREATE TABLE IF NOT EXISTS payment_receipts (
  id TEXT PRIMARY KEY,
  payment_id TEXT NOT NULL UNIQUE REFERENCES fee_payments(id) ON DELETE RESTRICT,
  receipt_number TEXT NOT NULL UNIQUE,
  previous_balance NUMERIC(12, 2) NOT NULL,
  remaining_balance NUMERIC(12, 2) NOT NULL,
  issued_by TEXT REFERENCES users(id) ON DELETE SET NULL,
  issued_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- 6. Internal User Notifications
CREATE TABLE IF NOT EXISTS notifications (
  id TEXT PRIMARY KEY,
  recipient_user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  category TEXT NOT NULL CHECK (
    category IN ('ASSIGNMENT', 'EXAM', 'RESULT', 'ATTENDANCE', 'LEAVE', 'SCHEDULE', 'FEE', 'PAYMENT', 'ANNOUNCEMENT', 'SYSTEM')
  ),
  title TEXT NOT NULL,
  body TEXT NOT NULL,
  link_path TEXT,
  is_read BOOLEAN NOT NULL DEFAULT FALSE,
  read_at TIMESTAMPTZ,
  dedupe_key TEXT UNIQUE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_notifications_recipient ON notifications(recipient_user_id, is_read, created_at DESC);

-- 7. Authorized Academic Certificates
CREATE TABLE IF NOT EXISTS certificates (
  id TEXT PRIMARY KEY,
  certificate_number TEXT NOT NULL UNIQUE,
  verification_code TEXT NOT NULL UNIQUE,
  student_user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  certificate_type TEXT NOT NULL,
  title TEXT NOT NULL,
  notes TEXT,
  status TEXT NOT NULL DEFAULT 'ISSUED' CHECK (status IN ('ISSUED', 'REVOKED')),
  issued_by TEXT REFERENCES users(id) ON DELETE SET NULL,
  issued_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_certificates_student ON certificates(student_user_id);

-- 8. Idempotent Reminder Execution History
CREATE TABLE IF NOT EXISTS reminder_runs (
  id TEXT PRIMARY KEY,
  job_key TEXT NOT NULL,
  period_key TEXT NOT NULL,
  created_count INTEGER NOT NULL DEFAULT 0,
  status TEXT NOT NULL CHECK (status IN ('COMPLETED', 'FAILED')),
  executed_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  UNIQUE (job_key, period_key)
);

-- 9. RLS: deny-by-default on all private tables
ALTER TABLE fee_structures ENABLE ROW LEVEL SECURITY;
ALTER TABLE fee_assignment_snapshots ENABLE ROW LEVEL SECURITY;
ALTER TABLE fee_adjustments ENABLE ROW LEVEL SECURITY;
ALTER TABLE payment_reversals ENABLE ROW LEVEL SECURITY;
ALTER TABLE payment_receipts ENABLE ROW LEVEL SECURITY;
ALTER TABLE notifications ENABLE ROW LEVEL SECURITY;
ALTER TABLE certificates ENABLE ROW LEVEL SECURITY;
ALTER TABLE reminder_runs ENABLE ROW LEVEL SECURITY;

-- Public-safe read-only policy ONLY for active & published fee structures
DROP POLICY IF EXISTS svc_public_fee_structures_read ON fee_structures;
CREATE POLICY svc_public_fee_structures_read ON fee_structures
  FOR SELECT TO anon USING (is_active = TRUE AND is_published = TRUE);

COMMIT;
