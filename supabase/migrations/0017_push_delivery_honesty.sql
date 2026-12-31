-- =============================================================================
-- SVC Migration 0017: Phase 11 Honest Push Delivery Acceptance Status
--
-- Non-destructive, additive, idempotent, atomic.
-- Purpose:
--   Expands `notification_delivery_attempts.status` CHECK constraint to include
--   'ACCEPTED_BY_FCM' so an FCM HTTP v1 200 OK response is recorded honestly as
--   accepted by Firebase Cloud Messaging — NOT falsely marked 'DELIVERED'
--   (which is reserved for true device-level delivery acknowledgement).
--
-- DO NOT execute automatically against production without explicit review.
-- Apply manually in the Supabase SQL Editor after migration 0016.
-- =============================================================================

BEGIN;

ALTER TABLE public.notification_delivery_attempts
  DROP CONSTRAINT IF EXISTS notification_delivery_attempts_status_check;

ALTER TABLE public.notification_delivery_attempts
  ADD CONSTRAINT notification_delivery_attempts_status_check
  CHECK (status IN ('CREATED', 'QUEUED', 'ACCEPTED_BY_FCM', 'DELIVERED', 'FAILED', 'SKIPPED', 'READ'));

COMMIT;

-- =============================================================================
-- Safe Manual Rollback (only if reverting Phase 11 status constraint):
-- BEGIN;
-- UPDATE public.notification_delivery_attempts
--   SET status = 'QUEUED' WHERE status = 'ACCEPTED_BY_FCM';
-- ALTER TABLE public.notification_delivery_attempts
--   DROP CONSTRAINT IF EXISTS notification_delivery_attempts_status_check;
-- ALTER TABLE public.notification_delivery_attempts
--   ADD CONSTRAINT notification_delivery_attempts_status_check
--   CHECK (status IN ('CREATED', 'QUEUED', 'DELIVERED', 'FAILED', 'SKIPPED', 'READ'));
-- COMMIT;
-- =============================================================================
