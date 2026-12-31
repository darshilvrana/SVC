-- =============================================================================
-- SVC Migration 0018: Phase 12 Provider-Independent SMS Infrastructure
--
-- Non-destructive, additive, idempotent, atomic (BEGIN/COMMIT).
-- IMPORTANT:
--   - SIMULATION-ONLY infrastructure: zero live SMS provider configured.
--   - Hard DB CHECK enforces `simulation_mode = TRUE` in sms_settings.
--   - Enables deny-by-default RLS on ALL new tables (zero permissive policies).
--   - Does NOT modify or delete any existing notifications, push, or fee tables.
--
-- DO NOT execute automatically against production without explicit review.
-- Apply manually in the Supabase SQL Editor.
-- =============================================================================

BEGIN;

-- 1. SMS Settings (singleton row 'default')
CREATE TABLE IF NOT EXISTS public.sms_settings (
  id TEXT PRIMARY KEY,
  sms_enabled BOOLEAN NOT NULL DEFAULT FALSE,
  simulation_mode BOOLEAN NOT NULL DEFAULT TRUE CHECK (simulation_mode = TRUE),
  processing_paused BOOLEAN NOT NULL DEFAULT FALSE,
  provider_key TEXT NOT NULL DEFAULT 'NOT_CONFIGURED',
  monthly_reminder_enabled BOOLEAN NOT NULL DEFAULT FALSE,
  estimated_rate_inr NUMERIC(10, 4) NOT NULL DEFAULT 0.2000
    CHECK (estimated_rate_inr >= 0 AND estimated_rate_inr <= 100),
  max_retries INTEGER NOT NULL DEFAULT 3 CHECK (max_retries >= 0 AND max_retries <= 10),
  updated_by TEXT REFERENCES public.users(id) ON DELETE SET NULL,
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

INSERT INTO public.sms_settings (id)
VALUES ('default')
ON CONFLICT (id) DO NOTHING;

-- 2. Editable Multilingual SMS Templates
CREATE TABLE IF NOT EXISTS public.sms_templates (
  id TEXT PRIMARY KEY,
  code TEXT NOT NULL UNIQUE,
  name TEXT NOT NULL,
  category TEXT NOT NULL CHECK (
    category IN ('FEE_REMINDER', 'GENERAL', 'EXAM', 'ATTENDANCE', 'HOLIDAY', 'OTHER')
  ),
  locale TEXT NOT NULL DEFAULT 'en' CHECK (locale IN ('en', 'gu', 'hi')),
  body TEXT NOT NULL,
  is_active BOOLEAN NOT NULL DEFAULT TRUE,
  created_by TEXT REFERENCES public.users(id) ON DELETE SET NULL,
  updated_by TEXT REFERENCES public.users(id) ON DELETE SET NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

INSERT INTO public.sms_templates (id, code, name, category, locale, body, is_active)
VALUES
  (
    'tpl-fee-en', 'FEE_REMINDER_EN', 'Monthly Fee Reminder (English)', 'FEE_REMINDER', 'en',
    'Dear {{student_name}}, your fee of {{amount}} is pending. Please contact Shree Vidhya Coaching Classes for details.',
    TRUE
  ),
  (
    'tpl-fee-gu', 'FEE_REMINDER_GU', 'Monthly Fee Reminder (Gujarati)', 'FEE_REMINDER', 'gu',
    'પ્રિય {{student_name}}, તમારી {{amount}} ફી બાકી છે. વિગતો માટે શ્રી વિદ્યા કોચિંગ ક્લાસીસનો સંપર્ક કરો.',
    TRUE
  ),
  (
    'tpl-fee-hi', 'FEE_REMINDER_HI', 'Monthly Fee Reminder (Hindi)', 'FEE_REMINDER', 'hi',
    'प्रिय {{student_name}}, आपकी {{amount}} फ़ीस बकाया है। विवरण के लिए श्री विद्या कोचिंग क्लासेस से संपर्क करें।',
    TRUE
  ),
  (
    'tpl-gen-en', 'GENERAL_EN', 'General Announcement (English)', 'GENERAL', 'en',
    'Dear {{student_name}}, {{message}}',
    TRUE
  ),
  (
    'tpl-gen-gu', 'GENERAL_GU', 'General Announcement (Gujarati)', 'GENERAL', 'gu',
    'પ્રિય {{student_name}}, {{message}}',
    TRUE
  ),
  (
    'tpl-gen-hi', 'GENERAL_HI', 'General Announcement (Hindi)', 'GENERAL', 'hi',
    'प्रिय {{student_name}}, {{message}}',
    TRUE
  )
ON CONFLICT (code) DO NOTHING;

-- 3. Monthly Fee Reminder Run History (1 automatic run per calendar month YYYY-MM)
CREATE TABLE IF NOT EXISTS public.sms_reminder_runs (
  id TEXT PRIMARY KEY,
  period_key TEXT NOT NULL UNIQUE,
  status TEXT NOT NULL CHECK (status IN ('COMPLETED', 'FAILED')),
  eligible_count INTEGER NOT NULL DEFAULT 0 CHECK (eligible_count >= 0),
  queued_count INTEGER NOT NULL DEFAULT 0 CHECK (queued_count >= 0),
  skipped_count INTEGER NOT NULL DEFAULT 0 CHECK (skipped_count >= 0),
  duplicate_count INTEGER NOT NULL DEFAULT 0 CHECK (duplicate_count >= 0),
  triggered_by TEXT REFERENCES public.users(id) ON DELETE SET NULL,
  executed_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- 4. Durable SMS Queue & Message Records
CREATE TABLE IF NOT EXISTS public.sms_messages (
  id TEXT PRIMARY KEY,
  recipient_user_id TEXT REFERENCES public.users(id) ON DELETE SET NULL,
  student_code TEXT,
  recipient_name TEXT NOT NULL,
  masked_phone TEXT NOT NULL,
  phone_hash TEXT,
  phone_e164 TEXT,
  template_id TEXT REFERENCES public.sms_templates(id) ON DELETE SET NULL,
  category TEXT NOT NULL CHECK (
    category IN ('FEE_REMINDER', 'GENERAL', 'EXAM', 'ATTENDANCE', 'HOLIDAY', 'OTHER')
  ),
  locale TEXT NOT NULL DEFAULT 'en' CHECK (locale IN ('en', 'gu', 'hi')),
  message_body TEXT NOT NULL,
  char_count INTEGER NOT NULL DEFAULT 0 CHECK (char_count >= 0),
  segment_count INTEGER NOT NULL DEFAULT 1 CHECK (segment_count >= 1),
  estimated_cost_inr NUMERIC(10, 4) NOT NULL DEFAULT 0 CHECK (estimated_cost_inr >= 0),
  status TEXT NOT NULL DEFAULT 'QUEUED' CHECK (
    status IN ('QUEUED', 'PROCESSING', 'SIMULATED', 'SENT', 'DELIVERED', 'FAILED', 'CANCELLED', 'SKIPPED')
  ),
  attempt_count INTEGER NOT NULL DEFAULT 0 CHECK (attempt_count >= 0),
  max_attempts INTEGER NOT NULL DEFAULT 3 CHECK (max_attempts >= 0 AND max_attempts <= 10),
  next_retry_at TIMESTAMPTZ,
  failure_reason TEXT,
  skip_reason TEXT,
  provider_key TEXT NOT NULL DEFAULT 'NOT_CONFIGURED',
  provider_message_id TEXT,
  idempotency_key TEXT UNIQUE,
  source_type TEXT NOT NULL DEFAULT 'MANUAL',
  period_key TEXT,
  scheduled_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  locked_at TIMESTAMPTZ,
  processed_at TIMESTAMPTZ,
  created_by TEXT REFERENCES public.users(id) ON DELETE SET NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_sms_messages_queue_poll
  ON public.sms_messages (status, next_retry_at, scheduled_at)
  WHERE status IN ('QUEUED', 'FAILED', 'PROCESSING');

CREATE INDEX IF NOT EXISTS idx_sms_messages_created
  ON public.sms_messages (created_at DESC);

CREATE INDEX IF NOT EXISTS idx_sms_messages_period
  ON public.sms_messages (period_key, status)
  WHERE period_key IS NOT NULL;

CREATE INDEX IF NOT EXISTS idx_sms_messages_recipient
  ON public.sms_messages (recipient_user_id)
  WHERE recipient_user_id IS NOT NULL;

-- 5. SMS Delivery Attempts Audit Table
CREATE TABLE IF NOT EXISTS public.sms_delivery_attempts (
  id TEXT PRIMARY KEY,
  sms_message_id TEXT NOT NULL REFERENCES public.sms_messages(id) ON DELETE CASCADE,
  attempt_number INTEGER NOT NULL CHECK (attempt_number >= 1),
  provider_key TEXT NOT NULL,
  status TEXT NOT NULL CHECK (status IN ('SIMULATED', 'SENT', 'DELIVERED', 'FAILED', 'SKIPPED')),
  provider_ref TEXT,
  error_code TEXT,
  error_message TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  UNIQUE (sms_message_id, attempt_number)
);

CREATE INDEX IF NOT EXISTS idx_sms_delivery_attempts_msg
  ON public.sms_delivery_attempts (sms_message_id, attempt_number DESC);

-- 6. Strict Deny-by-Default RLS (all access via authorized server Route Handlers)
ALTER TABLE public.sms_settings ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.sms_templates ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.sms_reminder_runs ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.sms_messages ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.sms_delivery_attempts ENABLE ROW LEVEL SECURITY;

COMMIT;

-- =============================================================================
-- Safe Manual Rollback (only if Phase 12 schema needs to be reverted):
-- BEGIN;
-- DROP TABLE IF EXISTS public.sms_delivery_attempts;
-- DROP TABLE IF EXISTS public.sms_messages;
-- DROP TABLE IF EXISTS public.sms_reminder_runs;
-- DROP TABLE IF EXISTS public.sms_templates;
-- DROP TABLE IF EXISTS public.sms_settings;
-- COMMIT;
-- =============================================================================
