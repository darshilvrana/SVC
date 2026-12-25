import { NextResponse } from "next/server";
import { generateTempPassword, requireApiAdmin } from "@/lib/auth/guards";
import { hashPassword } from "@/lib/auth/password";
import { invalidateSessionCacheByUserId } from "@/lib/auth/session";
import { runInTransaction } from "@/lib/db";
import { writeAuditLog } from "@/lib/db/audit";
import { getParentDetail } from "@/lib/db/stage3";
import { resetPasswordSchema } from "@/lib/validation";

export async function POST(
  request: Request,
  context: { params: Promise<{ id: string }> }
) {
  const auth = await requireApiAdmin();
  if (auth.error) return auth.error;

  const { id } = await context.params;
  const existing = await getParentDetail(id);
  if (!existing) {
    return NextResponse.json({ error: "notFound" }, { status: 404 });
  }

  let body: unknown = {};
  try {
    body = await request.json();
  } catch {
    body = {};
  }

  const parsed = resetPasswordSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { error: "validationError", fieldErrors: parsed.error.flatten().fieldErrors },
      { status: 400 }
    );
  }

  const newPassword = parsed.data.newPassword?.trim() || generateTempPassword(10);
  const passwordHash = hashPassword(newPassword);

  await runInTransaction(async (tx) => {
    await tx`
      UPDATE users SET password_hash = ${passwordHash}, updated_at = NOW()
      WHERE id = ${id} AND role = 'PARENT'
    `;
    await tx`DELETE FROM sessions WHERE user_id = ${id}`;
    await writeAuditLog(tx, {
      actorUserId: auth.user.id,
      action: "PARENT_PASSWORD_RESET",
      entityType: "USER",
      entityId: id,
      newValue: { username: existing.username },
    });
  });

  invalidateSessionCacheByUserId(id);

  return NextResponse.json({
    ok: true,
    temporaryPassword: newPassword,
  });
}
