-- =============================================================================
-- SVC Migration 0016: Phase 10 Notification System Reliability Hardening
--
-- Non-destructive, additive, backward-compatible, idempotent, atomic.
-- Purpose:
--   1. Adds optional `idempotency_key` (unique when present) on
--      `notification_campaigns` to prevent duplicate campaign creation/sends
--      under double-clicks, client retries, or concurrent requests.
--   2. Adds `target_roles` JSONB on `notification_campaigns` to record
--      role-based targeting (STUDENT, TEACHER, ADMIN, OWNER) explicitly.
--   3. Adds `notification_delivery_attempts` — a channel-independent delivery
--      ledger covering IN_APP, PUSH (FCM), and future SMS without marking
--      external channels as DELIVERED merely because an in-app row exists.
--   4. Enables deny-by-default RLS on the new table (zero permissive policies).
--
-- DO NOT execute automatically against production without explicit review.
-- Apply manually in the Supabase SQL Editor after migration 0013 (and 0014).
-- =============================================================================

BEGIN;

-- 1. Campaign idempotency & role-targeting metadata (additive, nullable/defaulted)
ALTER TABLE public.notification_campaigns
  ADD COLUMN IF NOT EXISTS idempotency_key TEXT,
  ADD COLUMN IF NOT EXISTS target_roles JSONB NOT NULL DEFAULT '[]'::jsonb;

CREATE UNIQUE INDEX IF NOT EXISTS idx_notification_campaigns_idempotency_key
  ON public.notification_campaigns (idempotency_key)
  WHERE idempotency_key IS NOT NULL;

-- 2. Channel-independent delivery attempts ledger (IN_APP, PUSH, SMS)
CREATE TABLE IF NOT EXISTS public.notification_delivery_attempts (
  id TEXT PRIMARY KEY,
  notification_id TEXT NOT NULL REFERENCES public.notifications(id) ON DELETE CASCADE,
  channel TEXT NOT NULL CHECK (channel IN ('IN_APP', 'PUSH', 'SMS')),
  status TEXT NOT NULL CHECK (status IN ('CREATED', 'QUEUED', 'DELIVERED', 'FAILED', 'SKIPPED', 'READ')),
  attempt_count INTEGER NOT NULL DEFAULT 1 CHECK (attempt_count >= 1),
  provider_ref TEXT,
  error_code TEXT,
  error_message TEXT,
  last_attempt_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  UNIQUE (notification_id, channel)
);

CREATE INDEX IF NOT EXISTS idx_notif_delivery_attempts_channel_status
  ON public.notification_delivery_attempts (channel, status, last_attempt_at DESC);

CREATE INDEX IF NOT EXISTS idx_notif_delivery_attempts_notification
  ON public.notification_delivery_attempts (notification_id);

-- 3. Row Level Security (deny-by-default; server Route Handlers enforce RBAC)
ALTER TABLE public.notification_delivery_attempts ENABLE ROW LEVEL SECURITY;

COMMIT;

-- =============================================================================
-- Safe Manual Rollback (only if Phase 10 schema needs to be reverted):
-- BEGIN;
-- DROP TABLE IF EXISTS public.notification_delivery_attempts;
-- DROP INDEX IF EXISTS public.idx_notification_campaigns_idempotency_key;
-- ALTER TABLE public.notification_campaigns
--   DROP COLUMN IF EXISTS target_roles,
--   DROP COLUMN IF EXISTS idempotency_key;
-- COMMIT;
-- =============================================================================
