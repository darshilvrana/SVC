import crypto from "node:crypto";
import { NextResponse } from "next/server";
import { getCurrentUser } from "@/lib/auth/session";
import { getSql } from "@/lib/db";
import type { SessionUser } from "@/lib/types";

export async function requireApiUser(): Promise<
  { user: SessionUser; error: null } | { user: null; error: NextResponse }
> {
  const user = await getCurrentUser();
  if (!user) {
    return {
      user: null,
      error: NextResponse.json({ error: "unauthorized" }, { status: 401 }),
    };
  }
  return { user, error: null };
}

export async function requireApiAdmin(): Promise<
  { user: SessionUser; error: null } | { user: null; error: NextResponse }
> {
  const res = await requireApiUser();
  if (res.error) return res;
  if (res.user.role !== "ADMIN") {
    return {
      user: null,
      error: NextResponse.json({ error: "forbidden" }, { status: 403 }),
    };
  }
  return res;
}

export async function requireApiStudent(): Promise<
  { user: SessionUser; error: null } | { user: null; error: NextResponse }
> {
  const res = await requireApiUser();
  if (res.error) return res;
  if (res.user.role !== "STUDENT") {
    return {
      user: null,
      error: NextResponse.json({ error: "forbidden" }, { status: 403 }),
    };
  }
  return res;
}

export async function generateStudentCode(academicYear = "2026-27"): Promise<string> {
  const sql = getSql();
  const yearPrefix = academicYear.replace(/[^0-9]/g, "").slice(0, 4) || "2026";
  const prefix = `SVC-${yearPrefix}-`;

  const rows = await sql<{ student_code: string }[]>`
    SELECT student_code
    FROM student_profiles
    WHERE student_code LIKE ${`${prefix}%`}
    ORDER BY student_code DESC
    LIMIT 1
  `;

  let nextNum = 1;
  const lastCode = rows[0]?.student_code;
  if (lastCode) {
    const suffix = lastCode.slice(prefix.length);
    const parsed = Number.parseInt(suffix, 10);
    if (!Number.isNaN(parsed) && parsed >= 1) {
      nextNum = parsed + 1;
    }
  }

  return `${prefix}${String(nextNum).padStart(4, "0")}`;
}

export function generateTempPassword(length = 10): string {
  const chars = "ABCDEFGHJKLMNPQRSTUVWXYZabcdefghijkmnpqrstuvwxyz23456789@#";
  const bytes = crypto.randomBytes(length);
  let out = "";
  for (let i = 0; i < length; i++) {
    out += chars[bytes[i] % chars.length];
  }
  return out;
}
