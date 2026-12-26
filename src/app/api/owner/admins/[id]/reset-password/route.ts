import { NextResponse } from "next/server";
import { z } from "zod";
import { getCurrentUser, invalidateSessionCacheByUserId } from "@/lib/auth/session";
import { hashPassword } from "@/lib/auth/password";
import { runInTransaction } from "@/lib/db";
import { writeAuditLog } from "@/lib/db/audit";

const resetPasswordSchema = z.object({
  newPassword: z.string().min(10, "New password must be at least 10 characters.").max(128),
});

export async function POST(
  request: Request,
  context: { params: Promise<{ id: string }> }
) {
  const actor = await getCurrentUser();
  if (!actor) {
    return NextResponse.json({ error: "unauthorized" }, { status: 401 });
  }
  if (actor.role !== "OWNER") {
    return NextResponse.json(
      { error: "Only the Owner can reset Admin passwords." },
      { status: 403 }
    );
  }

  const { id } = await context.params;
  if (!id) {
    return NextResponse.json({ error: "Invalid account ID." }, { status: 400 });
  }

  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ error: "Invalid request body." }, { status: 400 });
  }

  const parsed = resetPasswordSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { error: parsed.error.issues[0]?.message ?? "Invalid password." },
      { status: 400 }
    );
  }

  try {
    await runInTransaction(async (tx) => {
      const targetRows = await tx<{ id: string; username: string; role: string }[]>`
        SELECT id, username, role FROM users WHERE id = ${id} LIMIT 1
      `;
      const target = targetRows[0];
      if (!target || target.role !== "ADMIN") {
        throw new Error("NOT_FOUND");
      }

      const newHash = hashPassword(parsed.data.newPassword);
      await tx`
        UPDATE users
        SET password_hash = ${newHash}, updated_at = NOW()
        WHERE id = ${id} AND role = 'ADMIN'
      `;
      await tx`DELETE FROM sessions WHERE user_id = ${id}`;

      await writeAuditLog(tx, {
        actorUserId: actor.id,
        action: "OWNER_RESET_ADMIN_PASSWORD",
        entityType: "USER",
        entityId: id,
        newValue: { username: target.username },
      });
    });

    invalidateSessionCacheByUserId(id);
    return NextResponse.json({ ok: true });
  } catch (err) {
    if (err instanceof Error && err.message === "NOT_FOUND") {
      return NextResponse.json({ error: "Admin account not found." }, { status: 404 });
    }
    return NextResponse.json({ error: "Unable to reset admin password." }, { status: 500 });
  }
}
