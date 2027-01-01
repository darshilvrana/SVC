import crypto from "node:crypto";
import { cache } from "react";
import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { getSql, isDatabaseConfigured } from "@/lib/db";
import { generateSessionToken, hashSessionToken } from "@/lib/auth/password";
import { getPortalHome } from "@/lib/auth/permissions";
import type { Locale, SessionUser, UserRole } from "@/lib/types";

export const SESSION_COOKIE_NAME = "svc_session";
export const LOCALE_COOKIE_NAME = "svc_locale";

const SHORT_SESSION_SECONDS = 60 * 60 * 24; // 1 day
const REMEMBER_SESSION_SECONDS = 60 * 60 * 24 * 14; // 14 days
const SESSION_CACHE_TTL_MS = 60_000; // 60s in-memory cache cuts remote DB round-trips; invalidated immediately on any auth/profile change

interface CachedSession {
  user: SessionUser;
  expiresAtMs: number;
  cachedUntilMs: number;
}

const globalForSessionCache = globalThis as typeof globalThis & {
  __svcSessionCache?: Map<string, CachedSession>;
};

function getSessionCache(): Map<string, CachedSession> {
  if (!globalForSessionCache.__svcSessionCache) {
    globalForSessionCache.__svcSessionCache = new Map();
  }
  return globalForSessionCache.__svcSessionCache;
}

export function invalidateSessionCacheByUserId(userId: string): void {
  const cache = getSessionCache();
  for (const [k, v] of cache.entries()) {
    if (v.user.id === userId) cache.delete(k);
  }
}

function shouldUseSecureCookie(): boolean {
  if (process.env.SVC_COOKIE_SECURE === "false") return false;
  if (process.env.SVC_COOKIE_SECURE === "true") return true;
  return process.env.NODE_ENV === "production";
}

export async function createSession(
  userId: string,
  rememberMe: boolean,
  userAgent?: string | null
): Promise<{ token: string; expiresAt: Date }> {
  const sql = getSql();
  const token = generateSessionToken();
  const tokenHash = hashSessionToken(token);
  const maxAge = rememberMe ? REMEMBER_SESSION_SECONDS : SHORT_SESSION_SECONDS;
  const expiresAt = new Date(Date.now() + maxAge * 1000);
  const sessionId = crypto.randomUUID();

  await sql`
    INSERT INTO sessions (id, user_id, token_hash, expires_at, user_agent)
    VALUES (${sessionId}, ${userId}, ${tokenHash}, ${expiresAt.toISOString()}, ${userAgent ?? null})
  `;

  const cookieStore = await cookies();
  cookieStore.set(SESSION_COOKIE_NAME, token, {
    httpOnly: true,
    sameSite: "lax",
    secure: shouldUseSecureCookie(),
    path: "/",
    maxAge,
    expires: expiresAt,
  });

  return { token, expiresAt };
}

export async function revokeCurrentSession(): Promise<void> {
  const cookieStore = await cookies();
  const token = cookieStore.get(SESSION_COOKIE_NAME)?.value;

  if (token && isDatabaseConfigured()) {
    const sql = getSql();
    const tokenHash = hashSessionToken(token);
    getSessionCache().delete(tokenHash);
    await sql`DELETE FROM sessions WHERE token_hash = ${tokenHash}`;
  }

  cookieStore.set(SESSION_COOKIE_NAME, "", {
    httpOnly: true,
    sameSite: "lax",
    secure: shouldUseSecureCookie(),
    path: "/",
    maxAge: 0,
  });
}

export const getCurrentUser = cache(async (): Promise<SessionUser | null> => {
  if (!isDatabaseConfigured()) return null;

  const cookieStore = await cookies();
  const token = cookieStore.get(SESSION_COOKIE_NAME)?.value;
  if (!token) return null;

  const tokenHash = hashSessionToken(token);
  const now = Date.now();
  const cached = getSessionCache().get(tokenHash);
  if (cached && cached.cachedUntilMs > now && cached.expiresAtMs > now) {
    return cached.user;
  }

  const sql = getSql();

  const rows = await sql<
    {
      id: string;
      username: string;
      full_name: string;
      role: UserRole;
      status: "ACTIVE" | "INACTIVE" | "ARCHIVED";
      preferred_locale: Locale;
      must_change_password: boolean;
      phone: string | null;
      email: string | null;
      last_login_at: Date | string | null;
      session_id: string;
      expires_at: Date | string;
      student_code: string | null;
      category_id: string | null;
      course_id: string | null;
      batch_id: string | null;
      academic_year: string | null;
      joined_at: Date | string | null;
      address: string | null;
      guardian_name: string | null;
      guardian_phone: string | null;
      category_name: string | null;
      course_name: string | null;
      batch_name: string | null;
    }[]
  >`
    SELECT
      u.id, u.username, u.full_name, u.role, u.status, u.preferred_locale,
      u.must_change_password,
      u.phone, u.email, u.last_login_at,
      s.id AS session_id, s.expires_at,
      sp.student_code, sp.category_id, sp.course_id, sp.batch_id,
      sp.academic_year, sp.joined_at, sp.address, sp.guardian_name, sp.guardian_phone,
      ec.name_en AS category_name, c.name_en AS course_name, b.name AS batch_name
    FROM sessions s
    JOIN users u ON u.id = s.user_id
    LEFT JOIN student_profiles sp ON sp.user_id = u.id
    LEFT JOIN education_categories ec ON ec.id = sp.category_id
    LEFT JOIN courses c ON c.id = sp.course_id
    LEFT JOIN batches b ON b.id = sp.batch_id
    WHERE s.token_hash = ${tokenHash}
    LIMIT 1
  `;

  const row = rows[0];
  if (!row) return null;

  const expiresMs = new Date(row.expires_at).getTime();
  if (expiresMs <= Date.now() || row.status !== "ACTIVE") {
    await sql`DELETE FROM sessions WHERE id = ${row.session_id}`;
    return null;
  }

  const user: SessionUser = {
    id: row.id,
    username: row.username,
    fullName: row.full_name,
    role: row.role,
    status: row.status,
    preferredLocale: row.preferred_locale,
    mustChangePassword: Boolean(row.must_change_password),
    studentCode: row.student_code,
    categoryId: row.category_id,
    courseId: row.course_id,
    batchId: row.batch_id,
    categoryName: row.category_name,
    courseName: row.course_name,
    batchName: row.batch_name,
    academicYear: row.academic_year,
    phone: row.phone,
    email: row.email,
    address: row.address,
    guardianName: row.guardian_name,
    guardianPhone: row.guardian_phone,
    joinedAt: row.joined_at ? new Date(row.joined_at).toISOString() : null,
    lastLoginAt: row.last_login_at ? new Date(row.last_login_at).toISOString() : null,
  };

  getSessionCache().set(tokenHash, {
    user,
    expiresAtMs: expiresMs,
    cachedUntilMs: Date.now() + SESSION_CACHE_TTL_MS,
  });

  return user;
});

export async function requireRole(
  allowed: UserRole | readonly UserRole[]
): Promise<SessionUser> {
  const user = await getCurrentUser();
  if (!user) {
    redirect("/login");
  }
  if (user.mustChangePassword) {
    redirect("/change-password");
  }
  const allowedList = Array.isArray(allowed) ? allowed : [allowed];
  // Backward-compatible: OWNER always satisfies ADMIN portal checks
  const isAuthorized =
    allowedList.includes(user.role) ||
    (user.role === "OWNER" && allowedList.includes("ADMIN"));
  if (!isAuthorized) {
    redirect(getPortalHome(user.role));
  }
  return user;
}

export async function getRequestLocale(): Promise<Locale> {
  const cookieStore = await cookies();
  const value = cookieStore.get(LOCALE_COOKIE_NAME)?.value;
  if (value === "gu" || value === "hi" || value === "en") return value;
  return "en";
}
