import { NextResponse } from "next/server";
import { getDb } from "@/lib/db";
import { verifyPassword } from "@/lib/auth/password";
import { createSession, LOCALE_COOKIE_NAME } from "@/lib/auth/session";
import {
  checkLoginRateLimit,
  clearLoginRateLimit,
  recordFailedLogin,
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
  const rateKey = getClientKey(request, username);

  const limit = checkLoginRateLimit(rateKey);
  if (!limit.allowed) {
    return NextResponse.json(
      { error: "rateLimited", retryAfterSeconds: limit.retryAfterSeconds },
      {
        status: 429,
        headers: { "Retry-After": String(limit.retryAfterSeconds) },
      }
    );
  }

  const db = getDb();
  const user = db
    .prepare(
      `SELECT u.id, u.username, u.password_hash, u.full_name, u.role, u.status, u.preferred_locale
       FROM users u
       LEFT JOIN student_profiles sp ON sp.user_id = u.id
       WHERE lower(u.username) = ? OR lower(sp.student_code) = ?
       LIMIT 1`
    )
    .get(username, username) as
    | {
        id: string;
        username: string;
        password_hash: string;
        full_name: string;
        role: "ADMIN" | "STUDENT";
        status: "ACTIVE" | "INACTIVE" | "ARCHIVED";
        preferred_locale: "en" | "gu" | "hi";
      }
    | undefined;

  if (!user || !verifyPassword(password, user.password_hash)) {
    recordFailedLogin(rateKey);
    return NextResponse.json({ error: "invalidCredentials" }, { status: 401 });
  }

  if (user.status !== "ACTIVE") {
    return NextResponse.json({ error: "accountInactive" }, { status: 403 });
  }

  clearLoginRateLimit(rateKey);
  db.prepare("UPDATE users SET last_login_at = datetime('now') WHERE id = ?").run(user.id);
  await createSession(user.id, rememberMe, request.headers.get("user-agent"));

  const response = NextResponse.json({
    ok: true,
    user: {
      id: user.id,
      username: user.username,
      fullName: user.full_name,
      role: user.role,
      preferredLocale: user.preferred_locale,
    },
    redirectTo: user.role === "ADMIN" ? "/admin" : "/student",
  });

  response.cookies.set(LOCALE_COOKIE_NAME, user.preferred_locale, {
    httpOnly: false,
    sameSite: "lax",
    path: "/",
    maxAge: 60 * 60 * 24 * 365,
  });

  return response;
}
