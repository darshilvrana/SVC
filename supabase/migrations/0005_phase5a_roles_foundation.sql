-- =============================================================================
-- SVC Phase 5A — Stage 1: Shared Role Foundation & Account Relationships
-- Migration: 0005_phase5a_roles_foundation.sql
--
-- Non-destructive, backward-compatible, idempotent, atomic.
-- - Preserves ALL existing users, student IDs, roles, and records.
-- - Expands users.role CHECK constraint to allow OWNER, ADMIN, TEACHER, STUDENT, PARENT.
-- - Adds teacher_profiles, teacher_assignments, parent_profiles, parent_student_links.
-- - Uses null-safe unique index on teacher_assignments (COALESCE on optional subject/batch).
-- - Adds self-link and verification timestamp checks on parent_student_links.
-- - Enables deny-by-default RLS on every new table (zero permissive anon policies).
--
-- DO NOT run automatically against production without explicit review/approval.
-- =============================================================================

BEGIN;

-- 1. Safely widen users.role CHECK constraint (preserves all existing ADMIN/STUDENT rows)
ALTER TABLE users DROP CONSTRAINT IF EXISTS users_role_check;
ALTER TABLE users
  ADD CONSTRAINT users_role_check
  CHECK (role IN ('OWNER', 'ADMIN', 'TEACHER', 'STUDENT', 'PARENT'));

-- 2. Teacher profiles linked 1:1 to users
CREATE TABLE IF NOT EXISTS teacher_profiles (
  user_id TEXT PRIMARY KEY REFERENCES users(id) ON DELETE CASCADE,
  employee_code TEXT NOT NULL UNIQUE,
  specialization TEXT,
  qualification TEXT,
  joined_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  bio TEXT,
  notes TEXT
);

-- 3. Teacher assignments (courses, subjects, batches)
CREATE TABLE IF NOT EXISTS teacher_assignments (
  id TEXT PRIMARY KEY,
  teacher_user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  course_id TEXT NOT NULL REFERENCES courses(id) ON DELETE CASCADE,
  subject_id TEXT REFERENCES subjects(id) ON DELETE SET NULL,
  batch_id TEXT REFERENCES batches(id) ON DELETE SET NULL,
  academic_year TEXT NOT NULL DEFAULT '2026-27',
  is_active BOOLEAN NOT NULL DEFAULT TRUE,
  assigned_by TEXT REFERENCES users(id) ON DELETE SET NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- Null-safe uniqueness across optional subject_id and batch_id
CREATE UNIQUE INDEX IF NOT EXISTS idx_teacher_assignments_unique_scope
  ON teacher_assignments (
    teacher_user_id,
    course_id,
    COALESCE(subject_id, ''),
    COALESCE(batch_id, ''),
    academic_year
  );

CREATE INDEX IF NOT EXISTS idx_teacher_assignments_teacher ON teacher_assignments(teacher_user_id);
CREATE INDEX IF NOT EXISTS idx_teacher_assignments_course_batch ON teacher_assignments(course_id, batch_id);

-- 4. Parent profiles linked 1:1 to users
CREATE TABLE IF NOT EXISTS parent_profiles (
  user_id TEXT PRIMARY KEY REFERENCES users(id) ON DELETE CASCADE,
  relation_label TEXT,
  occupation TEXT,
  address TEXT,
  notes TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- 5. Parent <-> Student links (many-to-many, explicitly verified by OWNER/ADMIN)
CREATE TABLE IF NOT EXISTS parent_student_links (
  id TEXT PRIMARY KEY,
  parent_user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  student_user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  relationship TEXT NOT NULL DEFAULT 'GUARDIAN' CHECK (relationship IN ('FATHER', 'MOTHER', 'GUARDIAN', 'OTHER')),
  is_verified BOOLEAN NOT NULL DEFAULT FALSE,
  verified_by TEXT REFERENCES users(id) ON DELETE SET NULL,
  verified_at TIMESTAMPTZ,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  UNIQUE (parent_user_id, student_user_id),
  CHECK (parent_user_id <> student_user_id),
  CHECK (is_verified = FALSE OR verified_at IS NOT NULL)
);

CREATE INDEX IF NOT EXISTS idx_parent_links_parent ON parent_student_links(parent_user_id);
CREATE INDEX IF NOT EXISTS idx_parent_links_student ON parent_student_links(student_user_id);

-- 6. Deny-by-default RLS on all new private tables
ALTER TABLE teacher_profiles ENABLE ROW LEVEL SECURITY;
ALTER TABLE teacher_assignments ENABLE ROW LEVEL SECURITY;
ALTER TABLE parent_profiles ENABLE ROW LEVEL SECURITY;
ALTER TABLE parent_student_links ENABLE ROW LEVEL SECURITY;

COMMIT;
