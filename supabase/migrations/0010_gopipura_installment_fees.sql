-- =============================================================================
-- SVC: GOPIPURA 2025-26 Standard & College Installment Fee Structure
-- Migration: 0010_gopipura_installment_fees.sql
--
-- Non-destructive, backward-compatible, idempotent, atomic.
-- - Does NOT modify migrations 0001-0009.
-- - Does NOT modify existing student_profiles, fee_accounts, or fee_payments rows.
-- - Leaves existing public duration-based fee_structures table intact.
-- - Enables deny-by-default RLS on the new branch_fee_structures table.
-- - Seeds the exact 16 official GOPIPURA 2025-26 fee entries idempotently.
--
-- DO NOT execute automatically against production without explicit review.
-- =============================================================================

BEGIN;

-- 1. Branch + Academic Year + Category + Class installment fee catalog
CREATE TABLE IF NOT EXISTS branch_fee_structures (
  id TEXT PRIMARY KEY,
  branch TEXT NOT NULL DEFAULT 'GOPIPURA',
  academic_year TEXT NOT NULL,
  academic_category TEXT NOT NULL CHECK (academic_category IN ('STANDARD', 'COLLEGE')),
  class_label TEXT NOT NULL,
  sort_order SMALLINT NOT NULL DEFAULT 0,
  first_installment_amount NUMERIC(12, 2) NOT NULL CHECK (first_installment_amount >= 0),
  second_installment_amount NUMERIC(12, 2) NOT NULL CHECK (second_installment_amount >= 0),
  total_amount NUMERIC(12, 2) NOT NULL CHECK (total_amount = first_installment_amount + second_installment_amount),
  full_payment_amount NUMERIC(12, 2) NOT NULL CHECK (full_payment_amount > 0 AND full_payment_amount <= total_amount),
  is_active BOOLEAN NOT NULL DEFAULT TRUE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  UNIQUE (branch, academic_year, academic_category, class_label)
);

CREATE INDEX IF NOT EXISTS idx_branch_fee_structures_lookup
  ON branch_fee_structures (branch, academic_year, academic_category, is_active, sort_order);

-- Enable deny-by-default RLS (zero permissive anonymous policies)
ALTER TABLE branch_fee_structures ENABLE ROW LEVEL SECURITY;

-- 2. Seed exact official GOPIPURA 2025-26 fee schedule (idempotent; never overwrites)
INSERT INTO branch_fee_structures (
  id, branch, academic_year, academic_category, class_label, sort_order,
  first_installment_amount, second_installment_amount, total_amount, full_payment_amount, is_active
) VALUES
  ('fee-gopipura-2025-26-std-sr-kg', 'GOPIPURA', '2025-26', 'STANDARD', 'Sr. KG', 0,  2200.00, 1400.00,  3600.00,  3400.00, TRUE),
  ('fee-gopipura-2025-26-std-1',     'GOPIPURA', '2025-26', 'STANDARD', '1',      1,  2200.00, 1400.00,  3600.00,  3400.00, TRUE),
  ('fee-gopipura-2025-26-std-2',     'GOPIPURA', '2025-26', 'STANDARD', '2',      2,  2200.00, 1400.00,  3600.00,  3400.00, TRUE),
  ('fee-gopipura-2025-26-std-3',     'GOPIPURA', '2025-26', 'STANDARD', '3',      3,  2200.00, 1500.00,  3700.00,  3500.00, TRUE),
  ('fee-gopipura-2025-26-std-4',     'GOPIPURA', '2025-26', 'STANDARD', '4',      4,  2400.00, 1400.00,  3800.00,  3600.00, TRUE),
  ('fee-gopipura-2025-26-std-5',     'GOPIPURA', '2025-26', 'STANDARD', '5',      5,  2700.00, 2000.00,  4700.00,  4500.00, TRUE),
  ('fee-gopipura-2025-26-std-6',     'GOPIPURA', '2025-26', 'STANDARD', '6',      6,  3200.00, 2000.00,  5200.00,  5000.00, TRUE),
  ('fee-gopipura-2025-26-std-7',     'GOPIPURA', '2025-26', 'STANDARD', '7',      7,  3300.00, 2200.00,  5500.00,  5200.00, TRUE),
  ('fee-gopipura-2025-26-std-8',     'GOPIPURA', '2025-26', 'STANDARD', '8',      8,  3700.00, 2600.00,  6300.00,  6000.00, TRUE),
  ('fee-gopipura-2025-26-std-9',     'GOPIPURA', '2025-26', 'STANDARD', '9',      9,  4500.00, 3000.00,  7500.00,  7000.00, TRUE),
  ('fee-gopipura-2025-26-std-10',    'GOPIPURA', '2025-26', 'STANDARD', '10',    10,  6500.00, 5000.00, 11500.00, 10500.00, TRUE),
  ('fee-gopipura-2025-26-std-11',    'GOPIPURA', '2025-26', 'STANDARD', '11',    11,  6500.00, 5000.00, 11500.00, 11000.00, TRUE),
  ('fee-gopipura-2025-26-std-12',    'GOPIPURA', '2025-26', 'STANDARD', '12',    12,  7000.00, 5500.00, 12500.00, 12000.00, TRUE),
  ('fee-gopipura-2025-26-col-fy',    'GOPIPURA', '2025-26', 'COLLEGE',  'F.Y.',  13,  4500.00, 4500.00,  9000.00,  8000.00, TRUE),
  ('fee-gopipura-2025-26-col-sy',    'GOPIPURA', '2025-26', 'COLLEGE',  'S.Y.',  14,  5500.00, 5500.00, 11000.00, 10500.00, TRUE),
  ('fee-gopipura-2025-26-col-ty',    'GOPIPURA', '2025-26', 'COLLEGE',  'T.Y.',  15,  4500.00, 4500.00,  9000.00,  8000.00, TRUE)
ON CONFLICT (branch, academic_year, academic_category, class_label) DO NOTHING;

-- 3. Optional nullable branch/category/class columns on student_profiles
--    Existing student records remain NULL and untouched.
ALTER TABLE student_profiles ADD COLUMN IF NOT EXISTS branch TEXT;
ALTER TABLE student_profiles ADD COLUMN IF NOT EXISTS academic_category TEXT;
ALTER TABLE student_profiles ADD COLUMN IF NOT EXISTS class_label TEXT;

DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_constraint WHERE conname = 'student_profiles_academic_category_check'
  ) THEN
    ALTER TABLE student_profiles
      ADD CONSTRAINT student_profiles_academic_category_check
      CHECK (academic_category IS NULL OR academic_category IN ('STANDARD', 'COLLEGE'));
  END IF;
END $$;

-- 4. Immutable installment fee snapshot columns on fee_accounts
--    Existing fee_accounts remain NULL on these columns and preserve their original total_fees.
ALTER TABLE fee_accounts ADD COLUMN IF NOT EXISTS branch TEXT;
ALTER TABLE fee_accounts ADD COLUMN IF NOT EXISTS academic_category TEXT;
ALTER TABLE fee_accounts ADD COLUMN IF NOT EXISTS class_label TEXT;
ALTER TABLE fee_accounts ADD COLUMN IF NOT EXISTS fee_plan_mode TEXT;
ALTER TABLE fee_accounts ADD COLUMN IF NOT EXISTS first_installment_amount NUMERIC(12, 2);
ALTER TABLE fee_accounts ADD COLUMN IF NOT EXISTS second_installment_amount NUMERIC(12, 2);
ALTER TABLE fee_accounts ADD COLUMN IF NOT EXISTS installment_total_amount NUMERIC(12, 2);
ALTER TABLE fee_accounts ADD COLUMN IF NOT EXISTS full_payment_discount_amount NUMERIC(12, 2);
ALTER TABLE fee_accounts ADD COLUMN IF NOT EXISTS fee_catalog_id TEXT REFERENCES branch_fee_structures(id) ON DELETE SET NULL;
ALTER TABLE fee_accounts ADD COLUMN IF NOT EXISTS fee_snapshot_locked BOOLEAN NOT NULL DEFAULT FALSE;

DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_constraint WHERE conname = 'fee_accounts_academic_category_check'
  ) THEN
    ALTER TABLE fee_accounts
      ADD CONSTRAINT fee_accounts_academic_category_check
      CHECK (academic_category IS NULL OR academic_category IN ('STANDARD', 'COLLEGE'));
  END IF;

  IF NOT EXISTS (
    SELECT 1 FROM pg_constraint WHERE conname = 'fee_accounts_fee_plan_mode_check'
  ) THEN
    ALTER TABLE fee_accounts
      ADD CONSTRAINT fee_accounts_fee_plan_mode_check
      CHECK (fee_plan_mode IS NULL OR fee_plan_mode IN ('INSTALLMENT', 'FULL_PAYMENT'));
  END IF;

  IF NOT EXISTS (
    SELECT 1 FROM pg_constraint WHERE conname = 'fee_accounts_installment_amounts_check'
  ) THEN
    ALTER TABLE fee_accounts
      ADD CONSTRAINT fee_accounts_installment_amounts_check
      CHECK (
        (first_installment_amount IS NULL AND second_installment_amount IS NULL
          AND installment_total_amount IS NULL AND full_payment_discount_amount IS NULL)
        OR (
          first_installment_amount >= 0
          AND second_installment_amount >= 0
          AND installment_total_amount = first_installment_amount + second_installment_amount
          AND full_payment_discount_amount > 0
          AND full_payment_discount_amount <= installment_total_amount
        )
      );
  END IF;
END $$;

CREATE INDEX IF NOT EXISTS idx_fee_accounts_category_class
  ON fee_accounts (branch, academic_year, academic_category, class_label);

-- 5. Payment plan type & installment number on fee_payments
--    Legacy payment rows remain NULL and untouched.
ALTER TABLE fee_payments ADD COLUMN IF NOT EXISTS payment_plan_type TEXT;
ALTER TABLE fee_payments ADD COLUMN IF NOT EXISTS installment_number SMALLINT;

DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_constraint WHERE conname = 'fee_payments_plan_type_check'
  ) THEN
    ALTER TABLE fee_payments
      ADD CONSTRAINT fee_payments_plan_type_check
      CHECK (payment_plan_type IS NULL OR payment_plan_type IN ('INSTALLMENT', 'FULL_PAYMENT'));
  END IF;

  IF NOT EXISTS (
    SELECT 1 FROM pg_constraint WHERE conname = 'fee_payments_installment_number_check'
  ) THEN
    ALTER TABLE fee_payments
      ADD CONSTRAINT fee_payments_installment_number_check
      CHECK (
        installment_number IS NULL
        OR (payment_plan_type = 'INSTALLMENT' AND installment_number IN (1, 2))
      );
  END IF;
END $$;

CREATE INDEX IF NOT EXISTS idx_fee_payments_plan_inst
  ON fee_payments (fee_account_id, payment_plan_type, installment_number, status);

COMMIT;
