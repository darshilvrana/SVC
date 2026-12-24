import { NextResponse } from "next/server";
import { getCurrentUser, LOCALE_COOKIE_NAME } from "@/lib/auth/session";
import { getSql, isDatabaseConfigured } from "@/lib/db";
import { localeSchema } from "@/lib/validation";

export async function POST(request: Request) {
  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ error: "invalidRequest" }, { status: 400 });
  }

  const parsed = localeSchema.safeParse((body as { locale?: unknown })?.locale);
  if (!parsed.success) {
    return NextResponse.json({ error: "invalidLocale" }, { status: 400 });
  }

  const locale = parsed.data;
  const user = await getCurrentUser();
  if (user && isDatabaseConfigured()) {
    const sql = getSql();
    await sql`UPDATE users SET preferred_locale = ${locale}, updated_at = NOW() WHERE id = ${user.id}`;
  }

  const response = NextResponse.json({ ok: true, locale });
  response.cookies.set(LOCALE_COOKIE_NAME, locale, {
    httpOnly: false,
    sameSite: "lax",
    path: "/",
    maxAge: 60 * 60 * 24 * 365,
  });
  return response;
}
