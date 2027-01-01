import { NextResponse, type NextRequest } from "next/server";

const SESSION_COOKIE_NAME = "svc_session";

/**
 * Defense-in-depth Edge gate for all private portals (preserves P0 fix 856d031).
 *
 * Immediately redirects unauthenticated requests (no session cookie) to /login
 * BEFORE any Server Component layout/page executes in parallel.
 * Full server-side session & role verification still runs in requireRole() on every page.
 */
export function middleware(request: NextRequest) {
  const { pathname } = request.nextUrl;
  const hasSessionCookie = Boolean(request.cookies.get(SESSION_COOKIE_NAME)?.value);

  if (!hasSessionCookie) {
    const loginUrl = new URL("/login", request.url);
    loginUrl.searchParams.set("next", pathname);
    return NextResponse.redirect(loginUrl, 307);
  }

  return NextResponse.next();
}

export const config = {
  matcher: [
    "/admin/:path*",
    "/teacher/:path*",
    "/student/:path*",
    "/parent/:path*",
    "/report-cards/:path*",
    "/receipts/:path*",
    "/notifications",
    "/change-password",
  ],
};
