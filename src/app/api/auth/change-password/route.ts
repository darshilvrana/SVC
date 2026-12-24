import crypto from "node:crypto";
import { NextResponse } from "next/server";
import { getCurrentUser } from "@/lib/auth/session";
import { runInTransaction } from "@/lib/db";
import { writeAuditLog } from "@/lib/db/audit";
import { hashPassword, verifyPassword } from "@/lib/auth/password";
import { changePasswordSchema } from "@/lib/validation";

export async function POST(request: Request) {
  const user = await getCurrentUser();
  if (!user) {
    return NextResponse.json({ error: "unauthorized" }, { status: 401 });
  }

  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ error: "invalidRequest" }, { status: 400 });
  }

  const parsed = changePasswordSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { error: "validationError", fieldErrors: parsed.error.flatten().fieldErrors },
      { status: 400 }
    );
  }

  try {
    await runInTransaction(async (tx) => {
      const rows = await tx<{ password_hash: string }[]>`
        SELECT password_hash FROM users WHERE id = ${user.id} LIMIT 1
      `;
      const row = rows[0];
      if (!row || !verifyPassword(parsed.data.currentPassword, row.password_hash)) {
        throw new Error("WRONG_PASSWORD");
      }
      const newHash = hashPassword(parsed.data.newPassword);
      await tx`
        UPDATE users SET password_hash = ${newHash}, updated_at = NOW() WHERE id = ${user.id}
      `;
      await writeAuditLog(tx, {
        actorUserId: user.id,
        action: "PASSWORD_CHANGED",
        entityType: "USER",
        entityId: user.id || crypto.randomUUID(),
      });
    });
  } catch (err) {
    if (err instanceof Error && err.message === "WRONG_PASSWORD") {
      return NextResponse.json({ error: "currentPasswordIncorrect" }, { status: 400 });
    }
    return NextResponse.json({ error: "updateFailed" }, { status: 500 });
  }

  return NextResponse.json({ ok: true });
}
