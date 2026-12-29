-- SVC Migration 0012: Admission Management & Student Admission Profile Fields
-- Safe, idempotent, backward-compatible migration wrapped in BEGIN/COMMIT.
-- Does NOT modify or drop any existing student, fee, payment, or user records.

BEGIN;

-- 1. Add missing admission fields to student_profiles (nullable so existing students stay 100% valid)
ALTER TABLE public.student_profiles
  ADD COLUMN IF NOT EXISTS school_name TEXT,
  ADD COLUMN IF NOT EXISTS school_time TEXT,
  ADD COLUMN IF NOT EXISTS last_exam_percentage NUMERIC(5, 2),
  ADD COLUMN IF NOT EXISTS parent_occupation TEXT,
  ADD COLUMN IF NOT EXISTS admission_application_id TEXT;

ALTER TABLE public.student_profiles
  DROP CONSTRAINT IF EXISTS student_profiles_last_exam_pct_check;

ALTER TABLE public.student_profiles
  ADD CONSTRAINT student_profiles_last_exam_pct_check
  CHECK (last_exam_percentage IS NULL OR (last_exam_percentage >= 0 AND last_exam_percentage <= 100));

-- 2. Public Admission Applications table (submitted without login; NO automatic user/account creation)
CREATE TABLE IF NOT EXISTS public.admission_applications (
  id TEXT PRIMARY KEY,
  application_no TEXT NOT NULL UNIQUE,
  student_full_name TEXT NOT NULL,
  parent_full_name TEXT NOT NULL,
  address TEXT NOT NULL,
  school_name TEXT NOT NULL,
  school_time TEXT NOT NULL,
  course_id TEXT REFERENCES public.courses(id) ON DELETE SET NULL,
  academic_category TEXT CHECK (academic_category IS NULL OR academic_category IN ('STANDARD', 'COLLEGE')),
  class_label TEXT,
  standard_label TEXT NOT NULL,
  last_exam_percentage NUMERIC(5, 2) NOT NULL CHECK (last_exam_percentage >= 0 AND last_exam_percentage <= 100),
  parent_occupation TEXT NOT NULL,
  status TEXT NOT NULL DEFAULT 'PENDING' CHECK (status IN ('PENDING', 'APPROVED', 'REJECTED', 'CONVERTED')),
  review_notes TEXT,
  reviewed_by TEXT REFERENCES public.users(id) ON DELETE SET NULL,
  reviewed_at TIMESTAMPTZ,
  converted_student_user_id TEXT UNIQUE REFERENCES public.users(id) ON DELETE SET NULL,
  converted_at TIMESTAMPTZ,
  submission_fingerprint TEXT,
  submitted_ip_hash TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- Link student_profiles.admission_application_id safely (unique so one application can never spawn two students)
CREATE UNIQUE INDEX IF NOT EXISTS idx_student_profiles_admission_app_unique
  ON public.student_profiles(admission_application_id)
  WHERE admission_application_id IS NOT NULL;

CREATE INDEX IF NOT EXISTS idx_admission_applications_status_created
  ON public.admission_applications(status, created_at DESC);

CREATE INDEX IF NOT EXISTS idx_admission_applications_fingerprint
  ON public.admission_applications(submission_fingerprint, created_at DESC)
  WHERE submission_fingerprint IS NOT NULL;

-- 3. RLS enabled with deny-by-default (zero permissive anon/public read or write policies;
--    all public inserts go through our validated & rate-limited server Route Handler).
ALTER TABLE public.admission_applications ENABLE ROW LEVEL SECURITY;

COMMIT;
