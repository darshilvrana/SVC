# SVC — Supabase PostgreSQL Migration Guide

## 1. Architecture
- **Driver:** `postgres` (`postgres.js`) with singleton pooling (`max: 5` in serverless/runtime, `prepare: false` for Supabase Transaction Pooler compatibility).
- **Canonical database:** Supabase PostgreSQL via `DATABASE_URL` (server-side only — never exposed to browser bundles).
- **Authentication:** Existing custom `scrypt` password hashing + timing-safe verification + `HttpOnly` SQL-backed `sessions` table preserved unchanged.
- **Monetary values:** `NUMERIC(12, 2)` (never floating-point types).

## 2. How to Configure Supabase
1. Create a Supabase project in the Supabase Dashboard.
2. Go to **Project Settings → Database → Connection string**.
3. Copy the **Transaction pooler** URI (port `6543`) into `DATABASE_URL` in `.env.local` (and later Vercel/Render env vars).
4. Optionally copy the **Direct connection** URI (port `5432`) into `DIRECT_URL` for CLI migrations.

## 3. Running Migrations
Apply the three idempotent SQL files in order (via Supabase **SQL Editor**, `psql "$DIRECT_URL"`, or Supabase CLI):
1. `supabase/migrations/0001_initial_schema.sql` — creates all tables, constraints, and indexes.
2. `supabase/migrations/0002_rls_policies.sql` — enables deny-by-default RLS on all tables and safe read-only policies for public content.
3. `supabase/migrations/0003_seed_academic_catalog.sql` — seeds School (Std 1–12), College Commerce, and Diploma courses only (no fake students, payments, or admins).

## 4. Provisioning the First Administrator
Never hardcode credentials. Run locally with environment variables:
```powershell
$env:DATABASE_URL="postgresql://..."
$env:SVC_ADMIN_USERNAME="admin"
$env:SVC_ADMIN_PASSWORD="YourStrongPassword123!"
$env:SVC_ADMIN_NAME="SVC Administrator"
npm run setup:admin
```

## 5. Security & RLS Model
- All private tables (`users`, `sessions`, `student_profiles`, `fee_accounts`, `fee_payments`, `timetable_entries`, `announcement_reads`, `study_materials`, `attendance_records`, `audit_logs`, `batches`) have RLS **enabled with zero permissive policies** for `anon`.
- Only explicitly public, published rows in `education_categories`, `courses`, `subjects`, `announcements`, `schedules`, and `site_content` are readable by `anon`.
- All application writes and private reads happen exclusively in server-side code guarded by `requireApiAdmin()`, `requireApiStudent()`, `requireRole()`, and explicit ownership checks.

## 6. Local SQLite Safety & Rollback
- Your existing `./data/svc.db` and `./data/materials/` remain untouched and gitignored.
- No destructive operation is performed on local SQLite data.
