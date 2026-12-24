import { NextResponse } from "next/server";
import { requireApiAdmin, generateTempPassword } from "@/lib/auth/guards";
import { invalidateSessionCacheByUserId } from "@/lib/auth/session";
import { hashPassword } from "@/lib/auth/password";
import { runInTransaction } from "@/lib/db";
import { writeAuditLog } from "@/lib/db/audit";
import { resetPasswordSchema } from "@/lib/validation";

export async function POST(
  request: Request,
  context: { params: Promise<{ id: string }> }
) {
  const auth = await requireApiAdmin();
  if (auth.error) return auth.error;

  const { id } = await context.params;
  let body: unknown = {};
  try {
    body = await request.json();
  } catch {
    body = {};
  }

  const parsed = resetPasswordSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json({ error: "validationError" }, { status: 400 });
  }

  const tempPassword = parsed.data.newPassword?.trim() || generateTempPassword(10);

  try {
    await runInTransaction(async (tx) => {
      const rows = await tx<{ id: string; username: string }[]>`
        SELECT id, username FROM users WHERE id = ${id} AND role = 'STUDENT' LIMIT 1
      `;
      const existing = rows[0];
      if (!existing) throw new Error("NOT_FOUND");

      await tx`
        UPDATE users SET password_hash = ${hashPassword(tempPassword)}, updated_at = NOW()
        WHERE id = ${id}
      `;
      await tx`DELETE FROM sessions WHERE user_id = ${id}`;
      invalidateSessionCacheByUserId(id);

      await writeAuditLog(tx, {
        actorUserId: auth.user.id,
        action: "STUDENT_PASSWORD_RESET",
        entityType: "USER",
        entityId: id,
        newValue: { username: existing.username },
      });
    });
  } catch (err) {
    if (err instanceof Error && err.message === "NOT_FOUND") {
      return NextResponse.json({ error: "notFound" }, { status: 404 });
    }
    return NextResponse.json({ error: "resetFailed" }, { status: 500 });
  }

  return NextResponse.json({ ok: true, temporaryPassword: tempPassword });
}
