-- =============================================================================
-- SVC Migration 0013: Advanced Notification & Communication Center
--
-- Non-destructive, backward-compatible, idempotent, atomic (BEGIN/COMMIT).
-- - Preserves ALL existing notifications and Phase 5C reminder_runs rows.
-- - Extends `notifications` with priority, campaign link, related child,
--   sender, event source, delivery status, and archive timestamp.
-- - Adds `notification_campaigns` (drafts, broadcasts, targeting summary,
--   delivery stats) and `notification_settings` (auto-event toggles).
-- - Enables deny-by-default RLS on all new tables (zero permissive anon access).
--
-- DO NOT execute automatically against production without explicit review.
-- Apply manually in the Supabase SQL Editor.
-- =============================================================================

BEGIN;

-- 1. Expand allowed categories on existing notifications table (preserving all legacy values)
ALTER TABLE public.notifications
  DROP CONSTRAINT IF EXISTS notifications_category_check;

ALTER TABLE public.notifications
  ADD CONSTRAINT notifications_category_check CHECK (
    category IN (
      'GENERAL', 'ANNOUNCEMENT', 'EVENT', 'EXAM', 'ASSIGNMENT', 'HOMEWORK',
      'ATTENDANCE', 'HOLIDAY', 'TIMETABLE', 'SCHEDULE', 'FEE', 'FEE_REMINDER',
      'PAYMENT', 'IMPORTANT', 'EMERGENCY', 'RESULT', 'MATERIAL', 'LEAVE',
      'SYSTEM', 'OTHER'
    )
  );

-- 2. Extend notifications table with additive nullable/defaulted columns
ALTER TABLE public.notifications
  ADD COLUMN IF NOT EXISTS priority TEXT NOT NULL DEFAULT 'NORMAL',
  ADD COLUMN IF NOT EXISTS campaign_id TEXT,
  ADD COLUMN IF NOT EXISTS related_student_user_id TEXT REFERENCES public.users(id) ON DELETE SET NULL,
  ADD COLUMN IF NOT EXISTS sender_user_id TEXT REFERENCES public.users(id) ON DELETE SET NULL,
  ADD COLUMN IF NOT EXISTS source_type TEXT,
  ADD COLUMN IF NOT EXISTS source_id TEXT,
  ADD COLUMN IF NOT EXISTS delivery_status TEXT NOT NULL DEFAULT 'DELIVERED',
  ADD COLUMN IF NOT EXISTS archived_at TIMESTAMPTZ;

ALTER TABLE public.notifications
  DROP CONSTRAINT IF EXISTS notifications_priority_check;
ALTER TABLE public.notifications
  ADD CONSTRAINT notifications_priority_check
  CHECK (priority IN ('NORMAL', 'IMPORTANT', 'HIGH', 'URGENT'));

ALTER TABLE public.notifications
  DROP CONSTRAINT IF EXISTS notifications_delivery_status_check;
ALTER TABLE public.notifications
  ADD CONSTRAINT notifications_delivery_status_check
  CHECK (delivery_status IN ('QUEUED', 'DELIVERED', 'FAILED'));

-- 3. Notification Campaigns (drafts, sent broadcasts, delivery stats, audit history)
CREATE TABLE IF NOT EXISTS public.notification_campaigns (
  id TEXT PRIMARY KEY,
  title TEXT NOT NULL,
  body TEXT NOT NULL,
  category TEXT NOT NULL CHECK (
    category IN (
      'GENERAL', 'ANNOUNCEMENT', 'EVENT', 'EXAM', 'ASSIGNMENT', 'HOMEWORK',
      'ATTENDANCE', 'HOLIDAY', 'TIMETABLE', 'SCHEDULE', 'FEE', 'FEE_REMINDER',
      'PAYMENT', 'IMPORTANT', 'EMERGENCY', 'RESULT', 'MATERIAL', 'LEAVE',
      'SYSTEM', 'OTHER'
    )
  ),
  custom_category TEXT,
  priority TEXT NOT NULL DEFAULT 'NORMAL' CHECK (priority IN ('NORMAL', 'IMPORTANT', 'HIGH', 'URGENT')),
  link_path TEXT,
  attachment_url TEXT,
  target_mode TEXT NOT NULL DEFAULT 'COMBINED' CHECK (target_mode IN ('ALL_STUDENTS', 'SELECTED', 'COMBINED')),
  target_summary JSONB NOT NULL DEFAULT '{}'::jsonb,
  include_parents BOOLEAN NOT NULL DEFAULT FALSE,
  total_recipients INTEGER NOT NULL DEFAULT 0 CHECK (total_recipients >= 0),
  delivered_count INTEGER NOT NULL DEFAULT 0 CHECK (delivered_count >= 0),
  failed_count INTEGER NOT NULL DEFAULT 0 CHECK (failed_count >= 0),
  status TEXT NOT NULL DEFAULT 'DRAFT' CHECK (status IN ('DRAFT', 'SCHEDULED', 'SENT', 'CANCELLED', 'ARCHIVED')),
  scheduled_for TIMESTAMPTZ,
  sent_at TIMESTAMPTZ,
  created_by TEXT REFERENCES public.users(id) ON DELETE SET NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- Link notifications.campaign_id -> notification_campaigns.id safely
DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1
    FROM information_schema.table_constraints
    WHERE constraint_schema = 'public'
      AND table_name = 'notifications'
      AND constraint_name = 'notifications_campaign_id_fkey'
  ) THEN
    ALTER TABLE public.notifications
      ADD CONSTRAINT notifications_campaign_id_fkey
      FOREIGN KEY (campaign_id) REFERENCES public.notification_campaigns(id) ON DELETE SET NULL;
  END IF;
END $$;

-- 4. Automatic Notification Event Settings (singleton row 'default')
CREATE TABLE IF NOT EXISTS public.notification_settings (
  id TEXT PRIMARY KEY,
  auto_announcement BOOLEAN NOT NULL DEFAULT TRUE,
  auto_exam BOOLEAN NOT NULL DEFAULT TRUE,
  auto_result BOOLEAN NOT NULL DEFAULT TRUE,
  auto_assignment BOOLEAN NOT NULL DEFAULT TRUE,
  auto_attendance_absent BOOLEAN NOT NULL DEFAULT TRUE,
  auto_timetable BOOLEAN NOT NULL DEFAULT TRUE,
  auto_material BOOLEAN NOT NULL DEFAULT TRUE,
  auto_payment BOOLEAN NOT NULL DEFAULT TRUE,
  notify_parents_on_absent BOOLEAN NOT NULL DEFAULT TRUE,
  notify_parents_on_result BOOLEAN NOT NULL DEFAULT TRUE,
  notify_parents_on_payment BOOLEAN NOT NULL DEFAULT TRUE,
  updated_by TEXT REFERENCES public.users(id) ON DELETE SET NULL,
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

INSERT INTO public.notification_settings (id)
VALUES ('default')
ON CONFLICT (id) DO NOTHING;

-- 5. Performance Indexes
CREATE INDEX IF NOT EXISTS idx_notifications_recipient_active_unread
  ON public.notifications (recipient_user_id, is_read, created_at DESC)
  WHERE archived_at IS NULL;

CREATE INDEX IF NOT EXISTS idx_notifications_campaign_id
  ON public.notifications (campaign_id)
  WHERE campaign_id IS NOT NULL;

CREATE INDEX IF NOT EXISTS idx_notifications_related_student
  ON public.notifications (related_student_user_id)
  WHERE related_student_user_id IS NOT NULL;

CREATE INDEX IF NOT EXISTS idx_notification_campaigns_status_created
  ON public.notification_campaigns (status, created_at DESC);

CREATE INDEX IF NOT EXISTS idx_notification_campaigns_creator
  ON public.notification_campaigns (created_by, created_at DESC);

-- 6. Row Level Security (deny-by-default; all access goes through authorized server Route Handlers)
ALTER TABLE public.notification_campaigns ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.notification_settings ENABLE ROW LEVEL SECURITY;

COMMIT;
