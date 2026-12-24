# SVC — Supabase Cloud Setup, Storage Security & Recovery Guide

## 1. Create Your Supabase Project
1. Sign in at https://supabase.com/dashboard and create a new project.
2. Save the database password securely in your password manager (never paste into chat or commit to Git).
3. Copy these values into your local `.env.local` (never commit `.env.local`):
   - **Transaction Pooler URI (port `6543`)** → `DATABASE_URL`
   - **Direct Connection URI (port `5432`)** → `DIRECT_URL`
   - **Project URL** (`https://<project-ref>.supabase.co`) → `SUPABASE_URL`
   - **Service Role Key** (Project Settings → API → `service_role`, **SERVER-ONLY**) → `SUPABASE_SERVICE_ROLE_KEY`
   - **Bucket name** → `SUPABASE_STORAGE_BUCKET=svc-study-materials`

## 2. Run Migrations in Order
Execute in the Supabase **SQL Editor** (or via `psql "$DIRECT_URL" -f <file>`):
1. `supabase/migrations/0001_initial_schema.sql` — 17 canonical tables, constraints, indexes, `NUMERIC(12,2)` money fields.
2. `supabase/migrations/0002_rls_policies.sql` — deny-by-default RLS on all 17 tables + safe `anon` read policies for public content only.
3. `supabase/migrations/0003_seed_academic_catalog.sql` — idempotent academic catalog seed (Std 1–12, College Commerce, Diploma).
4. `supabase/migrations/0004_storage_bucket.sql` — private `svc-study-materials` bucket (15 MB limit, strict MIME whitelist, zero public policies).

## 3. Verify Live Cloud Setup
```powershell
$env:DATABASE_URL="postgresql://..."
$env:SUPABASE_URL="https://<project-ref>.supabase.co"
$env:SUPABASE_SERVICE_ROLE_KEY="<server-only-key>"
node scripts/verify-supabase.mjs
```

## 4. Provision First Administrator
```powershell
$env:DATABASE_URL="postgresql://..."
$env:SVC_ADMIN_USERNAME="admin"
$env:SVC_ADMIN_PASSWORD="YourStrongPassword123!"
$env:SVC_ADMIN_NAME="SVC Administrator"
npm run setup:admin
```

## 5. Migrate Existing Local Study Materials (Optional, Non-Destructive)
```powershell
node scripts/migrate-materials-to-supabase.mjs
```
This script verifies each file and uploads it to the private Supabase bucket using safe paths. It **never deletes** local files in `./data/materials/`.

## 6. Storage Security Model
- `svc-study-materials` is **private** (`public = false`).
- `SUPABASE_SERVICE_ROLE_KEY` is used **only** inside server-side API routes (`src/lib/storage/materials.ts`) and never shipped to the browser.
- Every download (`GET /api/materials/[id]`) verifies session auth and student category/course/batch targeting **before** creating a **60-second signed URL**.
- Upload validation enforces 15 MB max size, extension whitelist, MIME whitelist, and file magic-byte content checks.
- If the DB insert fails after a cloud upload, the orphaned storage object is cleaned up automatically.

## 7. Backup & Recovery Reality (Plan-Dependent)
- **Supabase Free Plan:** Does **not** include automatic daily backups or Point-in-Time Recovery (PITR). Take periodic manual SQL exports using:
  ```powershell
  pg_dump "$env:DIRECT_URL" --format=custom --file="svc-backup-$(Get-Date -Format yyyyMMdd).dump"
  ```
- **Supabase Pro Plan:** Includes automatic daily backups (PITR is a separate paid add-on — verify it is explicitly enabled in your dashboard before relying on it).
- **Restore Procedure:** Restore into a **staging/fresh** database first with `pg_restore --clean --if-exists --dbname="$env:DIRECT_URL" svc-backup-YYYYMMDD.dump`. Never test destructive restores against production data.
- **Local Fallback:** Your local `./data/svc.db` and `./data/materials/` remain untouched and gitignored.
- **Storage Recovery:** Keep offline copies of critical uploaded study materials; Supabase Storage objects are not included in `pg_dump`.
