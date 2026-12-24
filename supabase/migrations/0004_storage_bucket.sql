-- =============================================================================
-- SVC — Private Supabase Storage Bucket for Study Materials
-- Migration: 0004_storage_bucket.sql
--
-- Security:
-- - Bucket is PRIVATE (`public = FALSE`). Student study materials are NEVER
--   publicly accessible via unauthenticated URLs.
-- - Zero permissive policies for `anon` or `authenticated` roles on
--   storage.objects. All uploads, deletes, and short-lived signed download URLs
--   are issued exclusively by the Next.js server after verifying session, role,
--   and student targeting permissions.
-- =============================================================================

INSERT INTO storage.buckets (
  id,
  name,
  public,
  file_size_limit,
  allowed_mime_types
) VALUES (
  'svc-study-materials',
  'svc-study-materials',
  FALSE,
  15728640, -- 15 MB
  ARRAY[
    'application/pdf',
    'image/png',
    'image/jpeg',
    'image/webp',
    'text/plain',
    'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
    'application/vnd.openxmlformats-officedocument.presentationml.presentation',
    'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet'
  ]
)
ON CONFLICT (id) DO NOTHING;
