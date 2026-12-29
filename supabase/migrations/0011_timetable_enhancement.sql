-- SVC Migration 0011: Complete Timetable System Enhancement
-- Backward-compatible expansion supporting:
--   - Sunday (weekday 7) alongside Mon-Sat (1-6)
--   - Session types (MORNING, AFTERNOON, EVENING, WEEKEND, EXAM, GENERAL)
--   - Academic years (e.g., 2025-26, 2026-27)
--   - Teacher FK (teacher_user_id) for My Timetable & conflict detection
--   - Preserved multilingual & original Gujarati printed labels (no guessed abbreviations)
--   - Nullable timings for unconfirmed/blank printed slots (e.g., Friday evening)
--   - Verification workflow flags for handwritten corrections / transcription discrepancies
--   - Separate reference session windows table (timetable_session_windows)
-- Safe & idempotent: wrapped in BEGIN/COMMIT, preserves all existing rows & RLS.

BEGIN;

-- 1. Expand weekday constraint to include Sunday (7)
ALTER TABLE public.timetable_entries
  DROP CONSTRAINT IF EXISTS timetable_entries_weekday_check;

ALTER TABLE public.timetable_entries
  ADD CONSTRAINT timetable_entries_weekday_check
  CHECK (weekday BETWEEN 1 AND 7);

-- 2. Allow multi-subject/printed labels when no single subject catalog row matches
ALTER TABLE public.timetable_entries
  ALTER COLUMN subject_id DROP NOT NULL;

-- 3. Allow NULL times when printed timing is blank/unclear (never invent fake times)
ALTER TABLE public.timetable_entries
  ALTER COLUMN start_time DROP NOT NULL;

ALTER TABLE public.timetable_entries
  ALTER COLUMN end_time DROP NOT NULL;

ALTER TABLE public.timetable_entries
  DROP CONSTRAINT IF EXISTS timetable_entries_time_range_check;

ALTER TABLE public.timetable_entries
  ADD CONSTRAINT timetable_entries_time_range_check
  CHECK (
    (start_time IS NULL AND end_time IS NULL)
    OR (start_time IS NOT NULL AND end_time IS NOT NULL AND end_time > start_time)
  );

-- 4. Add enhanced columns
ALTER TABLE public.timetable_entries
  ADD COLUMN IF NOT EXISTS session_type TEXT NOT NULL DEFAULT 'GENERAL',
  ADD COLUMN IF NOT EXISTS academic_year TEXT NOT NULL DEFAULT '2026-27',
  ADD COLUMN IF NOT EXISTS teacher_user_id TEXT REFERENCES public.users(id) ON DELETE SET NULL,
  ADD COLUMN IF NOT EXISTS display_label_en TEXT,
  ADD COLUMN IF NOT EXISTS display_label_gu TEXT,
  ADD COLUMN IF NOT EXISTS display_label_hi TEXT,
  ADD COLUMN IF NOT EXISTS original_label_gu TEXT,
  ADD COLUMN IF NOT EXISTS printed_time_note TEXT,
  ADD COLUMN IF NOT EXISTS needs_verification BOOLEAN NOT NULL DEFAULT FALSE,
  ADD COLUMN IF NOT EXISTS verification_note TEXT,
  ADD COLUMN IF NOT EXISTS notes TEXT,
  ADD COLUMN IF NOT EXISTS is_active BOOLEAN NOT NULL DEFAULT TRUE,
  ADD COLUMN IF NOT EXISTS sort_order SMALLINT NOT NULL DEFAULT 0;

ALTER TABLE public.timetable_entries
  DROP CONSTRAINT IF EXISTS timetable_entries_session_type_check;

ALTER TABLE public.timetable_entries
  ADD CONSTRAINT timetable_entries_session_type_check
  CHECK (session_type IN ('MORNING', 'AFTERNOON', 'EVENING', 'WEEKEND', 'EXAM', 'GENERAL'));

-- 5. Indexes for fast multi-portal querying & conflict checks
CREATE INDEX IF NOT EXISTS idx_timetable_year_course_day
  ON public.timetable_entries(academic_year, course_id, weekday);

CREATE INDEX IF NOT EXISTS idx_timetable_teacher_day
  ON public.timetable_entries(teacher_user_id, weekday)
  WHERE teacher_user_id IS NOT NULL;

CREATE INDEX IF NOT EXISTS idx_timetable_needs_verification
  ON public.timetable_entries(needs_verification)
  WHERE needs_verification = TRUE;

-- 6. Reference session windows table (stores printed top-row Morning/Afternoon/Evening time bands
--    without fabricating individual subject start/end periods)
CREATE TABLE IF NOT EXISTS public.timetable_session_windows (
  id TEXT PRIMARY KEY,
  course_id TEXT NOT NULL REFERENCES public.courses(id) ON DELETE CASCADE,
  academic_year TEXT NOT NULL DEFAULT '2026-27',
  session_type TEXT NOT NULL CHECK (session_type IN ('MORNING', 'AFTERNOON', 'EVENING', 'WEEKEND')),
  day_scope TEXT NOT NULL DEFAULT 'MON_SAT' CHECK (day_scope IN ('MON_THU', 'MON_FRI', 'MON_SAT', 'ALL_DAYS', 'SUNDAY', 'SATURDAY')),
  start_time TEXT NOT NULL,
  end_time TEXT NOT NULL,
  source_label_gu TEXT,
  needs_verification BOOLEAN NOT NULL DEFAULT FALSE,
  verification_note TEXT,
  is_active BOOLEAN NOT NULL DEFAULT TRUE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  CHECK (end_time > start_time)
);

CREATE UNIQUE INDEX IF NOT EXISTS idx_tt_session_windows_scope
  ON public.timetable_session_windows(course_id, academic_year, session_type, day_scope);

-- Ensure RLS is enabled with deny-by-default (zero permissive anon/public policies)
ALTER TABLE public.timetable_entries ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.timetable_session_windows ENABLE ROW LEVEL SECURITY;

COMMIT;
