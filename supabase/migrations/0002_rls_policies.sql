-- =============================================================================
-- SVC — Row Level Security (RLS) Policies (Deny by Default)
-- Migration: 0002_rls_policies.sql
--
-- Security Architecture:
-- - SVC uses custom scrypt + HttpOnly SQL-backed sessions (NOT Supabase Auth).
-- - All application queries run exclusively on the server via DATABASE_URL
--   (never exposed to the browser) with explicit role & ownership checks in
--   src/lib/auth/guards.ts and every API Route Handler / Server Component.
-- - Enabling RLS with NO permissive policies on private tables ensures that
--   even if the Supabase anon/authenticated PostgREST keys are ever exposed,
--   zero private student, fee, attendance, session, or admin data can be read
--   or modified directly through the Data API.
-- =============================================================================

ALTER TABLE users ENABLE ROW LEVEL SECURITY;
ALTER TABLE sessions ENABLE ROW LEVEL SECURITY;
ALTER TABLE student_profiles ENABLE ROW LEVEL SECURITY;
ALTER TABLE fee_accounts ENABLE ROW LEVEL SECURITY;
ALTER TABLE fee_payments ENABLE ROW LEVEL SECURITY;
ALTER TABLE timetable_entries ENABLE ROW LEVEL SECURITY;
ALTER TABLE announcement_reads ENABLE ROW LEVEL SECURITY;
ALTER TABLE study_materials ENABLE ROW LEVEL SECURITY;
ALTER TABLE attendance_records ENABLE ROW LEVEL SECURITY;
ALTER TABLE audit_logs ENABLE ROW LEVEL SECURITY;
ALTER TABLE batches ENABLE ROW LEVEL SECURITY;

-- Public-safe catalog & explicitly public website tables
ALTER TABLE education_categories ENABLE ROW LEVEL SECURITY;
ALTER TABLE courses ENABLE ROW LEVEL SECURITY;
ALTER TABLE subjects ENABLE ROW LEVEL SECURITY;
ALTER TABLE announcements ENABLE ROW LEVEL SECURITY;
ALTER TABLE schedules ENABLE ROW LEVEL SECURITY;
ALTER TABLE site_content ENABLE ROW LEVEL SECURITY;

-- Explicit read-only policies for anon role (safe public content only)
DROP POLICY IF EXISTS svc_public_categories_read ON education_categories;
CREATE POLICY svc_public_categories_read ON education_categories
  FOR SELECT TO anon USING (is_active = TRUE);

DROP POLICY IF EXISTS svc_public_courses_read ON courses;
CREATE POLICY svc_public_courses_read ON courses
  FOR SELECT TO anon USING (is_active = TRUE);

DROP POLICY IF EXISTS svc_public_subjects_read ON subjects;
CREATE POLICY svc_public_subjects_read ON subjects
  FOR SELECT TO anon USING (is_active = TRUE);

DROP POLICY IF EXISTS svc_public_announcements_read ON announcements;
CREATE POLICY svc_public_announcements_read ON announcements
  FOR SELECT TO anon USING (is_public = TRUE AND is_published = TRUE AND target_scope = 'ALL');

DROP POLICY IF EXISTS svc_public_schedules_read ON schedules;
CREATE POLICY svc_public_schedules_read ON schedules
  FOR SELECT TO anon USING (is_public = TRUE AND is_published = TRUE AND target_scope = 'ALL');

DROP POLICY IF EXISTS svc_public_site_content_read ON site_content;
CREATE POLICY svc_public_site_content_read ON site_content
  FOR SELECT TO anon USING (is_published = TRUE);
