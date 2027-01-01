import { NextResponse } from "next/server";
import { getSql } from "@/lib/db";
import { verifyPassword } from "@/lib/auth/password";
import { createSession, LOCALE_COOKIE_NAME } from "@/lib/auth/session";
import { getPortalHome } from "@/lib/auth/permissions";
import { resolveSafePostLoginRedirect } from "@/lib/push/constants";
import type { UserRole } from "@/lib/types";
import {
  checkLoginRateLimitShared,
  clearLoginRateLimitShared,
  recordFailedLoginShared,
} from "@/lib/auth/rate-limit";
import { loginSchema } from "@/lib/validation";

function getClientKey(request: Request, username: string): string {
  const forwarded = request.headers.get("x-forwarded-for");
  const ip = forwarded ? forwarded.split(",")[0].trim() : "local";
  return `${ip}:${username.toLowerCase()}`;
}

export async function POST(request: Request) {
  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ error: "invalidRequest" }, { status: 400 });
  }

  const parsed = loginSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { error: "validationError", fieldErrors: parsed.error.flatten().fieldErrors },
      { status: 400 }
    );
  }

  const username = parsed.data.username.trim().toLowerCase();
  const { password, rememberMe } = parsed.data;
  const rawNext =
    typeof (body as { next?: unknown })?.next === "string"
      ? (body as { next: string }).next
      : null;
  const rateKey = getClientKey(request, username);

  const limit = await checkLoginRateLimitShared(rateKey);
  if (!limit.allowed) {
    return NextResponse.json(
      { error: "rateLimited", retryAfterSeconds: limit.retryAfterSeconds },
      {
        status: 429,
        headers: { "Retry-After": String(limit.retryAfterSeconds) },
      }
    );
  }

  const sql = getSql();
  const rows = await sql<
    {
      id: string;
      username: string;
      password_hash: string;
      full_name: string;
      role: UserRole;
      status: "ACTIVE" | "INACTIVE" | "ARCHIVED";
      preferred_locale: "en" | "gu" | "hi";
      must_change_password: boolean;
    }[]
  >`
    SELECT u.id, u.username, u.password_hash, u.full_name, u.role, u.status, u.preferred_locale,
           COALESCE(u.must_change_password, FALSE) AS must_change_password
    FROM users u
    LEFT JOIN student_profiles sp ON sp.user_id = u.id
    WHERE LOWER(u.username) = ${username} OR LOWER(sp.student_code) = ${username}
    LIMIT 1
  `;

  const user = rows[0];
  if (!user || !verifyPassword(password, user.password_hash)) {
    await recordFailedLoginShared(rateKey);
    return NextResponse.json({ error: "invalidCredentials" }, { status: 401 });
  }

  if (user.status !== "ACTIVE") {
    return NextResponse.json({ error: "accountInactive" }, { status: 403 });
  }

  await clearLoginRateLimitShared(rateKey);
  await sql`UPDATE users SET last_login_at = NOW() WHERE id = ${user.id}`;
  await createSession(user.id, rememberMe, request.headers.get("user-agent"));

  const response = NextResponse.json({
    ok: true,
    user: {
      id: user.id,
      username: user.username,
      fullName: user.full_name,
      role: user.role,
      preferredLocale: user.preferred_locale,
      mustChangePassword: Boolean(user.must_change_password),
    },
    redirectTo: user.must_change_password
      ? "/change-password"
      : resolveSafePostLoginRedirect(rawNext, user.role) ?? getPortalHome(user.role),
  });

  response.cookies.set(LOCALE_COOKIE_NAME, user.preferred_locale, {
    httpOnly: false,
    sameSite: "lax",
    path: "/",
    maxAge: 60 * 60 * 24 * 365,
  });

  return response;
}
