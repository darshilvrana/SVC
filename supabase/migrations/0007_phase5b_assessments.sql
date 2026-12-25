-- =============================================================================
-- SVC Phase 5B: Examinations, Question Bank, Online Testing, Analytics & Chapters
-- Migration: 0007_phase5b_assessments.sql
--
-- Non-destructive, backward-compatible, idempotent, atomic.
-- - Does NOT modify migrations 0001–0006 or any existing records.
-- - Reuses users, courses, subjects, batches, schedules, teacher_assignments.
-- - Enables deny-by-default RLS on EVERY new table (zero permissive policies).
--
-- DO NOT execute automatically against production without explicit review.
-- =============================================================================

BEGIN;

-- 1. Chapters / topics under existing courses and subjects
CREATE TABLE IF NOT EXISTS chapters (
  id TEXT PRIMARY KEY,
  course_id TEXT NOT NULL REFERENCES courses(id) ON DELETE CASCADE,
  subject_id TEXT NOT NULL REFERENCES subjects(id) ON DELETE CASCADE,
  title TEXT NOT NULL,
  description TEXT,
  sort_order INTEGER NOT NULL DEFAULT 0,
  is_active BOOLEAN NOT NULL DEFAULT TRUE,
  created_by TEXT REFERENCES users(id) ON DELETE SET NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_chapters_course_subject ON chapters(course_id, subject_id);

-- 2. Chapter completion tracking per batch (or course-wide when batch_id IS NULL)
CREATE TABLE IF NOT EXISTS chapter_progress (
  id TEXT PRIMARY KEY,
  chapter_id TEXT NOT NULL REFERENCES chapters(id) ON DELETE CASCADE,
  batch_id TEXT REFERENCES batches(id) ON DELETE CASCADE,
  status TEXT NOT NULL DEFAULT 'NOT_STARTED' CHECK (status IN ('NOT_STARTED', 'IN_PROGRESS', 'COMPLETED')),
  notes TEXT,
  completed_at TIMESTAMPTZ,
  updated_by TEXT REFERENCES users(id) ON DELETE SET NULL,
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE UNIQUE INDEX IF NOT EXISTS idx_chapter_progress_unique_scope
  ON chapter_progress (chapter_id, COALESCE(batch_id, ''));

-- 3. Examinations
CREATE TABLE IF NOT EXISTS examinations (
  id TEXT PRIMARY KEY,
  name TEXT NOT NULL,
  exam_type TEXT NOT NULL DEFAULT 'UNIT_TEST'
    CHECK (exam_type IN ('UNIT_TEST', 'WEEKLY_TEST', 'MONTHLY_TEST', 'MIDTERM', 'FINAL', 'CUSTOM')),
  academic_year TEXT NOT NULL DEFAULT '2026-27',
  course_id TEXT NOT NULL REFERENCES courses(id) ON DELETE CASCADE,
  batch_id TEXT REFERENCES batches(id) ON DELETE SET NULL,
  total_marks NUMERIC(8, 2) NOT NULL DEFAULT 100 CHECK (total_marks > 0),
  passing_marks NUMERIC(8, 2) NOT NULL DEFAULT 35 CHECK (passing_marks >= 0),
  duration_minutes INTEGER CHECK (duration_minutes IS NULL OR duration_minutes > 0),
  exam_date DATE,
  instructions TEXT,
  publish_rankings BOOLEAN NOT NULL DEFAULT FALSE,
  status TEXT NOT NULL DEFAULT 'DRAFT'
    CHECK (status IN ('DRAFT', 'SCHEDULED', 'PUBLISHED', 'ARCHIVED', 'CANCELLED')),
  created_by TEXT REFERENCES users(id) ON DELETE SET NULL,
  published_at TIMESTAMPTZ,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  CHECK (passing_marks <= total_marks)
);

CREATE INDEX IF NOT EXISTS idx_examinations_course_batch ON examinations(course_id, batch_id);
CREATE INDEX IF NOT EXISTS idx_examinations_status_date ON examinations(status, exam_date);

-- 4. Subject-wise examination configuration
CREATE TABLE IF NOT EXISTS exam_subjects (
  id TEXT PRIMARY KEY,
  examination_id TEXT NOT NULL REFERENCES examinations(id) ON DELETE CASCADE,
  subject_id TEXT NOT NULL REFERENCES subjects(id) ON DELETE CASCADE,
  max_marks NUMERIC(8, 2) NOT NULL CHECK (max_marks > 0),
  passing_marks NUMERIC(8, 2) NOT NULL CHECK (passing_marks >= 0 AND passing_marks <= max_marks),
  exam_date DATE,
  start_time TEXT,
  end_time TEXT,
  examiner_user_id TEXT REFERENCES users(id) ON DELETE SET NULL,
  UNIQUE (examination_id, subject_id)
);

CREATE INDEX IF NOT EXISTS idx_exam_subjects_exam ON exam_subjects(examination_id);

-- 5. Subject-wise student marks
CREATE TABLE IF NOT EXISTS exam_marks (
  id TEXT PRIMARY KEY,
  exam_subject_id TEXT NOT NULL REFERENCES exam_subjects(id) ON DELETE CASCADE,
  student_user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  marks_obtained NUMERIC(8, 2) CHECK (marks_obtained IS NULL OR marks_obtained >= 0),
  is_absent BOOLEAN NOT NULL DEFAULT FALSE,
  is_exempt BOOLEAN NOT NULL DEFAULT FALSE,
  status TEXT NOT NULL DEFAULT 'DRAFT' CHECK (status IN ('DRAFT', 'SUBMITTED', 'PUBLISHED')),
  remarks TEXT,
  entered_by TEXT REFERENCES users(id) ON DELETE SET NULL,
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  UNIQUE (exam_subject_id, student_user_id)
);

CREATE INDEX IF NOT EXISTS idx_exam_marks_subject ON exam_marks(exam_subject_id);
CREATE INDEX IF NOT EXISTS idx_exam_marks_student ON exam_marks(student_user_id);

-- 6. Immutable mark revision audit trail
CREATE TABLE IF NOT EXISTS exam_mark_revisions (
  id TEXT PRIMARY KEY,
  exam_mark_id TEXT NOT NULL REFERENCES exam_marks(id) ON DELETE CASCADE,
  previous_marks NUMERIC(8, 2),
  new_marks NUMERIC(8, 2),
  previous_status TEXT,
  new_status TEXT,
  reason TEXT NOT NULL,
  changed_by TEXT REFERENCES users(id) ON DELETE SET NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- 7. Reusable question bank
CREATE TABLE IF NOT EXISTS questions (
  id TEXT PRIMARY KEY,
  course_id TEXT NOT NULL REFERENCES courses(id) ON DELETE CASCADE,
  subject_id TEXT NOT NULL REFERENCES subjects(id) ON DELETE CASCADE,
  chapter_id TEXT REFERENCES chapters(id) ON DELETE SET NULL,
  question_type TEXT NOT NULL
    CHECK (question_type IN ('MCQ', 'TRUE_FALSE', 'SHORT_ANSWER', 'DESCRIPTIVE', 'FILL_BLANK')),
  difficulty TEXT NOT NULL DEFAULT 'MEDIUM' CHECK (difficulty IN ('EASY', 'MEDIUM', 'HARD')),
  prompt TEXT NOT NULL,
  options_json JSONB,
  correct_answer TEXT,
  explanation TEXT,
  marks NUMERIC(6, 2) NOT NULL DEFAULT 1 CHECK (marks > 0),
  negative_marks NUMERIC(6, 2) NOT NULL DEFAULT 0 CHECK (negative_marks >= 0),
  tags TEXT,
  status TEXT NOT NULL DEFAULT 'ACTIVE' CHECK (status IN ('DRAFT', 'ACTIVE', 'ARCHIVED')),
  created_by TEXT REFERENCES users(id) ON DELETE SET NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_questions_course_subject ON questions(course_id, subject_id);
CREATE INDEX IF NOT EXISTS idx_questions_status_difficulty ON questions(status, difficulty);

-- 8. Online tests
CREATE TABLE IF NOT EXISTS online_tests (
  id TEXT PRIMARY KEY,
  title TEXT NOT NULL,
  description TEXT,
  instructions TEXT,
  course_id TEXT NOT NULL REFERENCES courses(id) ON DELETE CASCADE,
  subject_id TEXT REFERENCES subjects(id) ON DELETE SET NULL,
  batch_id TEXT REFERENCES batches(id) ON DELETE SET NULL,
  duration_minutes INTEGER NOT NULL CHECK (duration_minutes > 0),
  starts_at TIMESTAMPTZ,
  ends_at TIMESTAMPTZ,
  max_attempts INTEGER NOT NULL DEFAULT 1 CHECK (max_attempts >= 1 AND max_attempts <= 10),
  negative_marking BOOLEAN NOT NULL DEFAULT FALSE,
  results_released BOOLEAN NOT NULL DEFAULT FALSE,
  status TEXT NOT NULL DEFAULT 'DRAFT'
    CHECK (status IN ('DRAFT', 'SCHEDULED', 'PUBLISHED', 'PAUSED', 'CLOSED')),
  created_by TEXT REFERENCES users(id) ON DELETE SET NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  CHECK (ends_at IS NULL OR starts_at IS NULL OR ends_at > starts_at)
);

CREATE INDEX IF NOT EXISTS idx_online_tests_course_batch ON online_tests(course_id, batch_id);
CREATE INDEX IF NOT EXISTS idx_online_tests_status ON online_tests(status);

-- 9. Test <-> Question link (reuse without duplicating question content)
CREATE TABLE IF NOT EXISTS online_test_questions (
  id TEXT PRIMARY KEY,
  test_id TEXT NOT NULL REFERENCES online_tests(id) ON DELETE CASCADE,
  question_id TEXT NOT NULL REFERENCES questions(id) ON DELETE CASCADE,
  marks_override NUMERIC(6, 2) CHECK (marks_override IS NULL OR marks_override > 0),
  sort_order INTEGER NOT NULL DEFAULT 0,
  UNIQUE (test_id, question_id)
);

-- 10. Student online test attempts (server-authoritative timer)
CREATE TABLE IF NOT EXISTS test_attempts (
  id TEXT PRIMARY KEY,
  test_id TEXT NOT NULL REFERENCES online_tests(id) ON DELETE CASCADE,
  student_user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  attempt_number INTEGER NOT NULL CHECK (attempt_number >= 1),
  started_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  expires_at TIMESTAMPTZ NOT NULL,
  submitted_at TIMESTAMPTZ,
  status TEXT NOT NULL DEFAULT 'IN_PROGRESS'
    CHECK (status IN ('IN_PROGRESS', 'SUBMITTED', 'AUTO_SUBMITTED', 'EVALUATED')),
  auto_score NUMERIC(8, 2) NOT NULL DEFAULT 0,
  manual_score NUMERIC(8, 2) NOT NULL DEFAULT 0,
  total_score NUMERIC(8, 2) NOT NULL DEFAULT 0,
  max_score NUMERIC(8, 2) NOT NULL DEFAULT 0,
  UNIQUE (test_id, student_user_id, attempt_number)
);

CREATE INDEX IF NOT EXISTS idx_test_attempts_test ON test_attempts(test_id);
CREATE INDEX IF NOT EXISTS idx_test_attempts_student ON test_attempts(student_user_id);

-- 11. Student answers per attempt
CREATE TABLE IF NOT EXISTS test_answers (
  id TEXT PRIMARY KEY,
  attempt_id TEXT NOT NULL REFERENCES test_attempts(id) ON DELETE CASCADE,
  question_id TEXT NOT NULL REFERENCES questions(id) ON DELETE CASCADE,
  answer_text TEXT,
  is_correct BOOLEAN,
  marks_awarded NUMERIC(6, 2),
  feedback TEXT,
  graded_by TEXT REFERENCES users(id) ON DELETE SET NULL,
  graded_at TIMESTAMPTZ,
  UNIQUE (attempt_id, question_id)
);

-- 12. Deny-by-default RLS on EVERY new private table
ALTER TABLE chapters ENABLE ROW LEVEL SECURITY;
ALTER TABLE chapter_progress ENABLE ROW LEVEL SECURITY;
ALTER TABLE examinations ENABLE ROW LEVEL SECURITY;
ALTER TABLE exam_subjects ENABLE ROW LEVEL SECURITY;
ALTER TABLE exam_marks ENABLE ROW LEVEL SECURITY;
ALTER TABLE exam_mark_revisions ENABLE ROW LEVEL SECURITY;
ALTER TABLE questions ENABLE ROW LEVEL SECURITY;
ALTER TABLE online_tests ENABLE ROW LEVEL SECURITY;
ALTER TABLE online_test_questions ENABLE ROW LEVEL SECURITY;
ALTER TABLE test_attempts ENABLE ROW LEVEL SECURITY;
ALTER TABLE test_answers ENABLE ROW LEVEL SECURITY;

COMMIT;
