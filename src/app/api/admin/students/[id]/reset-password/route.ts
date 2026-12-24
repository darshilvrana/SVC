import { NextResponse } from "next/server";
import { requireApiAdmin, generateTempPassword } from "@/lib/auth/guards";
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
    runInTransaction((db) => {
      const existing = db
        .prepare("SELECT id, username FROM users WHERE id = ? AND role = 'STUDENT'")
        .get(id) as { id: string; username: string } | undefined;

      if (!existing) throw new Error("NOT_FOUND");

      db.prepare("UPDATE users SET password_hash = ?, updated_at = datetime('now') WHERE id = ?").run(
        hashPassword(tempPassword),
        id
      );

      // Force re-login on existing sessions after credential reset
      db.prepare("DELETE FROM sessions WHERE user_id = ?").run(id);

      writeAuditLog(db, {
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
