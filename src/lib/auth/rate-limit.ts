import { getSql, isDatabaseConfigured } from "@/lib/db";

interface RateEntry {
  count: number;
  resetAt: number;
}

const MAX_ATTEMPTS = 8;
const WINDOW_MS = 15 * 60 * 1000; // 15 minutes

const globalStore = globalThis as typeof globalThis & {
  __svcLoginRateLimit?: Map<string, RateEntry>;
};

function getStore(): Map<string, RateEntry> {
  if (!globalStore.__svcLoginRateLimit) {
    globalStore.__svcLoginRateLimit = new Map();
  }
  return globalStore.__svcLoginRateLimit;
}

export function checkLoginRateLimit(key: string): {
  allowed: boolean;
  remaining: number;
  retryAfterSeconds: number;
} {
  const store = getStore();
  const now = Date.now();
  const entry = store.get(key);

  if (!entry || entry.resetAt <= now) {
    return { allowed: true, remaining: MAX_ATTEMPTS, retryAfterSeconds: 0 };
  }

  if (entry.count >= MAX_ATTEMPTS) {
    return {
      allowed: false,
      remaining: 0,
      retryAfterSeconds: Math.max(1, Math.ceil((entry.resetAt - now) / 1000)),
    };
  }

  return {
    allowed: true,
    remaining: MAX_ATTEMPTS - entry.count,
    retryAfterSeconds: 0,
  };
}

export function recordFailedLogin(key: string): void {
  const store = getStore();
  const now = Date.now();
  const entry = store.get(key);

  if (!entry || entry.resetAt <= now) {
    store.set(key, { count: 1, resetAt: now + WINDOW_MS });
  } else {
    entry.count += 1;
    store.set(key, entry);
  }

  if (store.size > 5000) {
    for (const [k, v] of store.entries()) {
      if (v.resetAt <= now) store.delete(k);
    }
  }
}

export function clearLoginRateLimit(key: string): void {
  getStore().delete(key);
}

/**
 * Shared PostgreSQL-backed login rate limiter (atomic across serverless instances).
 * Gracefully falls back to in-memory limiter if migration 0009 is not yet applied.
 */
export async function checkLoginRateLimitShared(key: string): Promise<{
  allowed: boolean;
  remaining: number;
  retryAfterSeconds: number;
}> {
  if (!isDatabaseConfigured()) return checkLoginRateLimit(key);
  try {
    const sql = getSql();
    const rows = await sql<{ attempts: number; reset_at: Date | string }[]>`
      SELECT attempts, reset_at FROM login_rate_limits WHERE rate_key = ${key} LIMIT 1
    `;
    const row = rows[0];
    if (!row) return { allowed: true, remaining: MAX_ATTEMPTS, retryAfterSeconds: 0 };
    const resetMs = new Date(row.reset_at).getTime();
    const now = Date.now();
    if (resetMs <= now) return { allowed: true, remaining: MAX_ATTEMPTS, retryAfterSeconds: 0 };
    if (row.attempts >= MAX_ATTEMPTS) {
      return {
        allowed: false,
        remaining: 0,
        retryAfterSeconds: Math.max(1, Math.ceil((resetMs - now) / 1000)),
      };
    }
    return {
      allowed: true,
      remaining: Math.max(0, MAX_ATTEMPTS - row.attempts),
      retryAfterSeconds: 0,
    };
  } catch {
    return checkLoginRateLimit(key);
  }
}

export async function recordFailedLoginShared(key: string): Promise<void> {
  if (!isDatabaseConfigured()) {
    recordFailedLogin(key);
    return;
  }
  try {
    const sql = getSql();
    const resetAt = new Date(Date.now() + WINDOW_MS).toISOString();
    await sql`
      INSERT INTO login_rate_limits (rate_key, attempts, reset_at, updated_at)
      VALUES (${key}, 1, ${resetAt}, NOW())
      ON CONFLICT (rate_key) DO UPDATE SET
        attempts = CASE
          WHEN login_rate_limits.reset_at <= NOW() THEN 1
          ELSE login_rate_limits.attempts + 1
        END,
        reset_at = CASE
          WHEN login_rate_limits.reset_at <= NOW() THEN ${resetAt}::timestamptz
          ELSE login_rate_limits.reset_at
        END,
        updated_at = NOW()
    `;
  } catch {
    recordFailedLogin(key);
  }
}

export async function clearLoginRateLimitShared(key: string): Promise<void> {
  if (!isDatabaseConfigured()) {
    clearLoginRateLimit(key);
    return;
  }
  try {
    const sql = getSql();
    await sql`DELETE FROM login_rate_limits WHERE rate_key = ${key}`;
  } catch {
    clearLoginRateLimit(key);
  }
}
