-- SVC Migration 0015: Deactivate Discontinued Diploma Category & Courses
-- Purpose: Safely discontinue Diploma offerings without deleting any historical records.
-- Pre-migration read-only audit (2026-12-31):
--   - education_categories: 1 row (cat-diploma / slug 'diploma')
--   - courses: 3 rows (course-dip-comp [DIP-CE], course-dip-mech [DIP-ME], course-dip-acc [DIP-ACC])
--   - student_profiles referencing Diploma: 0
--   - admission_applications referencing Diploma: 0
--   - teacher_assignments referencing Diploma: 0
-- Note: Historical seed migration 0003_seed_academic_catalog.sql is intentionally preserved untouched.
-- This migration is additive, idempotent, non-destructive, and fully reversible.

BEGIN;

UPDATE courses
SET is_active = FALSE
WHERE category_id IN (
  SELECT id
  FROM education_categories
  WHERE id = 'cat-diploma' OR LOWER(slug) = 'diploma'
);

UPDATE education_categories
SET is_active = FALSE
WHERE id = 'cat-diploma' OR LOWER(slug) = 'diploma';

COMMIT;

-- Rollback (manual, only if Diploma courses are ever reinstated):
-- BEGIN;
-- UPDATE education_categories SET is_active = TRUE WHERE id = 'cat-diploma' OR LOWER(slug) = 'diploma';
-- UPDATE courses SET is_active = TRUE WHERE category_id IN (SELECT id FROM education_categories WHERE id = 'cat-diploma' OR LOWER(slug) = 'diploma');
-- COMMIT;
