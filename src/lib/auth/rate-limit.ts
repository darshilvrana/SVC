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

  // Periodic cleanup to prevent unbounded growth
  if (store.size > 5000) {
    for (const [k, v] of store.entries()) {
      if (v.resetAt <= now) store.delete(k);
    }
  }
}

export function clearLoginRateLimit(key: string): void {
  getStore().delete(key);
}
