import { NextResponse } from "next/server";
import { generateTempPassword, requireApiAdmin } from "@/lib/auth/guards";
import { hashPassword } from "@/lib/auth/password";
import { invalidateSessionCacheByUserId } from "@/lib/auth/session";
import { runInTransaction } from "@/lib/db";
import { writeAuditLog } from "@/lib/db/audit";
import { getTeacherDetail } from "@/lib/db/teachers";
import { resetPasswordSchema } from "@/lib/validation";

export async function POST(
  request: Request,
  context: { params: Promise<{ id: string }> }
) {
  const auth = await requireApiAdmin();
  if (auth.error) return auth.error;

  const { id } = await context.params;
  const existing = await getTeacherDetail(id);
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
    return NextResponse.json({ error: "validationError" }, { status: 400 });
  }

  const newPassword = parsed.data.newPassword?.trim() || generateTempPassword(10);
  const passwordHash = hashPassword(newPassword);

  await runInTransaction(async (tx) => {
    await tx`
      UPDATE users SET password_hash = ${passwordHash}, updated_at = NOW()
      WHERE id = ${id} AND role = 'TEACHER'
    `;
    await tx`DELETE FROM sessions WHERE user_id = ${id}`;
    await writeAuditLog(tx, {
      actorUserId: auth.user.id,
      action: "TEACHER_PASSWORD_RESET",
      entityType: "USER",
      entityId: id,
      newValue: { employeeCode: existing.employeeCode },
    });
  });

  invalidateSessionCacheByUserId(id);

  return NextResponse.json({
    ok: true,
    temporaryPassword: newPassword,
  });
}
