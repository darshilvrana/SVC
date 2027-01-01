import crypto from "node:crypto";
import { NextResponse } from "next/server";
import {
  generateEmployeeCode,
  generateTempPassword,
  requireApiAdmin,
} from "@/lib/auth/guards";
import { hashPassword } from "@/lib/auth/password";
import { canAssignRole } from "@/lib/auth/permissions";
import { runInTransaction } from "@/lib/db";
import { writeAuditLog } from "@/lib/db/audit";
import { listTeachers } from "@/lib/db/teachers";
import { createTeacherSchema } from "@/lib/validation";

export async function GET(request: Request) {
  const auth = await requireApiAdmin();
  if (auth.error) return auth.error;

  const { searchParams } = new URL(request.url);
  const result = await listTeachers({
    q: searchParams.get("q") ?? "",
    status: searchParams.get("status") ?? "",
    sort: searchParams.get("sort") ?? "code",
    dir: searchParams.get("dir") ?? "asc",
    page: Number.parseInt(searchParams.get("page") ?? "1", 10) || 1,
    pageSize: Number.parseInt(searchParams.get("pageSize") ?? "20", 10) || 20,
  });

  return NextResponse.json(result);
}

export async function POST(request: Request) {
  const auth = await requireApiAdmin();
  if (auth.error) return auth.error;

  if (!canAssignRole(auth.user.role, "TEACHER")) {
    return NextResponse.json({ error: "forbidden" }, { status: 403 });
  }

  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ error: "invalidRequest" }, { status: 400 });
  }

  const parsed = createTeacherSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { error: "validationError", fieldErrors: parsed.error.flatten().fieldErrors },
      { status: 400 }
    );
  }

  const d = parsed.data;
  const employeeCode = (d.employeeCode?.trim() || (await generateEmployeeCode())).toUpperCase();
  const username = (d.username?.trim() || employeeCode).toLowerCase();
  const tempPassword = d.password?.trim() || generateTempPassword(10);
  const userId = crypto.randomUUID();

  try {
    await runInTransaction(async (tx) => {
      const existingUser = await tx`SELECT id FROM users WHERE LOWER(username) = ${username} LIMIT 1`;
      if (existingUser.length > 0) throw new Error("DUPLICATE_USERNAME");

      const existingCode = await tx`
        SELECT user_id FROM teacher_profiles WHERE UPPER(employee_code) = ${employeeCode} LIMIT 1
      `;
      if (existingCode.length > 0) throw new Error("DUPLICATE_CODE");

      const passwordHash = hashPassword(tempPassword);

      await tx`
        INSERT INTO users (id, username, password_hash, full_name, role, status, preferred_locale, phone, email)
        VALUES (${userId}, ${username}, ${passwordHash}, ${d.fullName}, 'TEACHER', 'ACTIVE', 'en', ${d.phone || null}, ${d.email || null})
      `;

      await tx`
        INSERT INTO teacher_profiles (user_id, employee_code, specialization, qualification, joined_at, bio, notes)
        VALUES (
          ${userId}, ${employeeCode}, ${d.specialization || null}, ${d.qualification || null},
          ${d.joinedAt || new Date().toISOString()}, ${d.bio || null}, ${d.notes || null}
        )
      `;

      await writeAuditLog(tx, {
        actorUserId: auth.user.id,
        action: "TEACHER_CREATED",
        entityType: "USER",
        entityId: userId,
        newValue: { employeeCode, username, fullName: d.fullName, role: "TEACHER" },
      });
    });
  } catch (err) {
    const msg = err instanceof Error ? err.message : "";
    if (msg === "DUPLICATE_USERNAME") {
      return NextResponse.json({ error: "usernameAlreadyExists" }, { status: 409 });
    }
    if (msg === "DUPLICATE_CODE") {
      return NextResponse.json({ error: "employeeCodeAlreadyExists" }, { status: 409 });
    }
    return NextResponse.json({ error: "createFailed" }, { status: 500 });
  }

  return NextResponse.json(
    {
      ok: true,
      teacher: { id: userId, employeeCode, username, fullName: d.fullName },
      credentials: { employeeCode, username, temporaryPassword: tempPassword },
    },
    { status: 201 }
  );
}
