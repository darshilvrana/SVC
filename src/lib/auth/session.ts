import crypto from "node:crypto";
import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { getDb } from "@/lib/db";
import { generateSessionToken, hashSessionToken } from "@/lib/auth/password";
import type { Locale, SessionUser, UserRole } from "@/lib/types";

export const SESSION_COOKIE_NAME = "svc_session";
export const LOCALE_COOKIE_NAME = "svc_locale";

const SHORT_SESSION_SECONDS = 60 * 60 * 24; // 1 day
const REMEMBER_SESSION_SECONDS = 60 * 60 * 24 * 14; // 14 days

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
  const db = getDb();
  const token = generateSessionToken();
  const tokenHash = hashSessionToken(token);
  const maxAge = rememberMe ? REMEMBER_SESSION_SECONDS : SHORT_SESSION_SECONDS;
  const expiresAt = new Date(Date.now() + maxAge * 1000);
  const sessionId = crypto.randomUUID();

  db.prepare(
    `INSERT INTO sessions (id, user_id, token_hash, expires_at, user_agent)
     VALUES (?, ?, ?, ?, ?)`
  ).run(sessionId, userId, tokenHash, expiresAt.toISOString(), userAgent ?? null);

  const cookieStore = await cookies();
  cookieStore.set(SESSION_COOKIE_NAME, token, {
    httpOnly: true,
    sameSite: "lax",
    secure: shouldUseSecureCookie(),
    path: "/",
    expires: expiresAt,
  });

  return { token, expiresAt };
}

export async function revokeCurrentSession(): Promise<void> {
  const cookieStore = await cookies();
  const token = cookieStore.get(SESSION_COOKIE_NAME)?.value;

  if (token) {
    const db = getDb();
    const tokenHash = hashSessionToken(token);
    db.prepare("DELETE FROM sessions WHERE token_hash = ?").run(tokenHash);
  }

  cookieStore.set(SESSION_COOKIE_NAME, "", {
    httpOnly: true,
    sameSite: "lax",
    secure: shouldUseSecureCookie(),
    path: "/",
    maxAge: 0,
  });
}

export async function getCurrentUser(): Promise<SessionUser | null> {
  const cookieStore = await cookies();
  const token = cookieStore.get(SESSION_COOKIE_NAME)?.value;
  if (!token) return null;

  const db = getDb();
  const tokenHash = hashSessionToken(token);

  const row = db
    .prepare(
      `SELECT
        u.id,
        u.username,
        u.full_name,
        u.role,
        u.status,
        u.preferred_locale,
        u.phone,
        u.email,
        s.id AS session_id,
        s.expires_at,
        sp.student_code,
        sp.category_id,
        sp.course_id,
        sp.batch_id,
        sp.academic_year,
        sp.joined_at,
        sp.address,
        sp.guardian_name,
        sp.guardian_phone,
        u.last_login_at,
        ec.name_en AS category_name,
        c.name_en AS course_name,
        b.name AS batch_name
       FROM sessions s
       JOIN users u ON u.id = s.user_id
       LEFT JOIN student_profiles sp ON sp.user_id = u.id
       LEFT JOIN education_categories ec ON ec.id = sp.category_id
       LEFT JOIN courses c ON c.id = sp.course_id
       LEFT JOIN batches b ON b.id = sp.batch_id
       WHERE s.token_hash = ?
       LIMIT 1`
    )
    .get(tokenHash) as
    | {
        id: string;
        username: string;
        full_name: string;
        role: UserRole;
        status: "ACTIVE" | "INACTIVE" | "ARCHIVED";
        preferred_locale: Locale;
        phone: string | null;
        email: string | null;
        last_login_at: string | null;
        session_id: string;
        expires_at: string;
        student_code: string | null;
        category_id: string | null;
        course_id: string | null;
        batch_id: string | null;
        academic_year: string | null;
        joined_at: string | null;
        address: string | null;
        guardian_name: string | null;
        guardian_phone: string | null;
        category_name: string | null;
        course_name: string | null;
        batch_name: string | null;
      }
    | undefined;

  if (!row) return null;

  if (new Date(row.expires_at).getTime() <= Date.now() || row.status !== "ACTIVE") {
    db.prepare("DELETE FROM sessions WHERE id = ?").run(row.session_id);
    return null;
  }

  return {
    id: row.id,
    username: row.username,
    fullName: row.full_name,
    role: row.role,
    status: row.status,
    preferredLocale: row.preferred_locale,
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
    joinedAt: row.joined_at,
    lastLoginAt: row.last_login_at,
  };
}

export async function requireRole(role: UserRole): Promise<SessionUser> {
  const user = await getCurrentUser();
  if (!user) {
    redirect("/login");
  }
  if (user.role !== role) {
    redirect(user.role === "ADMIN" ? "/admin" : "/student");
  }
  return user;
}

export async function getRequestLocale(): Promise<Locale> {
  const cookieStore = await cookies();
  const value = cookieStore.get(LOCALE_COOKIE_NAME)?.value;
  if (value === "gu" || value === "hi" || value === "en") return value;
  return "en";
}
