-- =============================================================================
-- SVC Migration 0014: Phase 6B Free Native Android Push Notifications (FCM)
--
-- Non-destructive, backward-compatible, idempotent, atomic (BEGIN/COMMIT).
-- ROLE SCOPE: Strictly STUDENT, TEACHER, ADMIN, and OWNER only (PARENT excluded
--             at both API and database CHECK constraint level).
-- - Adds `push_device_tokens` for multi-device FCM registration, refresh,
--   logout deactivation, and invalid token cleanup.
-- - Adds `push_delivery_logs` to track FCM delivery status separately from
--   in-app `notifications.is_read` and prevent duplicate push dispatches.
-- - Enables deny-by-default RLS on all new tables (zero permissive anon access).
--
-- DO NOT execute automatically against production without explicit approval.
-- Apply manually in the Supabase SQL Editor.
-- =============================================================================

BEGIN;

-- 1. Registered Android FCM device tokens (STUDENT / TEACHER / ADMIN / OWNER only)
CREATE TABLE IF NOT EXISTS public.push_device_tokens (
  id TEXT PRIMARY KEY,
  user_id TEXT NOT NULL REFERENCES public.users(id) ON DELETE CASCADE,
  user_role TEXT NOT NULL CHECK (user_role IN ('STUDENT', 'TEACHER', 'ADMIN', 'OWNER')),
  platform TEXT NOT NULL DEFAULT 'android' CHECK (platform IN ('android')),
  fcm_token TEXT NOT NULL UNIQUE,
  device_id TEXT,
  device_label TEXT,
  app_version TEXT,
  is_active BOOLEAN NOT NULL DEFAULT TRUE,
  deactivated_reason TEXT,
  last_seen_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_push_device_tokens_user_active
  ON public.push_device_tokens (user_id, is_active)
  WHERE is_active = TRUE;

CREATE UNIQUE INDEX IF NOT EXISTS idx_push_device_tokens_user_device_active
  ON public.push_device_tokens (user_id, device_id)
  WHERE device_id IS NOT NULL AND is_active = TRUE;

-- 2. Push delivery tracking & idempotency (separate from in-app is_read)
CREATE TABLE IF NOT EXISTS public.push_delivery_logs (
  id TEXT PRIMARY KEY,
  notification_id TEXT NOT NULL REFERENCES public.notifications(id) ON DELETE CASCADE,
  device_token_id TEXT REFERENCES public.push_device_tokens(id) ON DELETE SET NULL,
  recipient_user_id TEXT NOT NULL REFERENCES public.users(id) ON DELETE CASCADE,
  channel_id TEXT NOT NULL,
  priority TEXT NOT NULL CHECK (priority IN ('NORMAL', 'IMPORTANT', 'HIGH', 'URGENT')),
  status TEXT NOT NULL CHECK (status IN ('PENDING', 'SENT', 'FAILED', 'SKIPPED', 'INVALID_TOKEN')),
  fcm_message_id TEXT,
  error_code TEXT,
  error_message TEXT,
  attempt_count INTEGER NOT NULL DEFAULT 1 CHECK (attempt_count >= 1),
  dedupe_key TEXT UNIQUE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_push_delivery_logs_notification
  ON public.push_delivery_logs (notification_id, status);

CREATE INDEX IF NOT EXISTS idx_push_delivery_logs_retryable
  ON public.push_delivery_logs (status, created_at DESC)
  WHERE status IN ('PENDING', 'FAILED');

CREATE INDEX IF NOT EXISTS idx_push_delivery_logs_recipient
  ON public.push_delivery_logs (recipient_user_id, created_at DESC);

-- 3. Row Level Security (deny-by-default; server Route Handlers enforce ownership & RBAC)
ALTER TABLE public.push_device_tokens ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.push_delivery_logs ENABLE ROW LEVEL SECURITY;

COMMIT;
