import crypto from "node:crypto";
import { cookies } from "next/headers";
import { NextResponse } from "next/server";
import {
  getCurrentUser,
  invalidateSessionCacheByUserId,
  SESSION_COOKIE_NAME,
} from "@/lib/auth/session";
import { getPortalHome } from "@/lib/auth/permissions";
import { runInTransaction } from "@/lib/db";
import { writeAuditLog } from "@/lib/db/audit";
import { hashPassword, hashSessionToken, verifyPassword } from "@/lib/auth/password";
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

  if (parsed.data.newPassword === parsed.data.currentPassword) {
    return NextResponse.json({ error: "newPasswordSameAsOld" }, { status: 400 });
  }

  const cookieStore = await cookies();
  const currentToken = cookieStore.get(SESSION_COOKIE_NAME)?.value;
  const currentTokenHash = currentToken ? hashSessionToken(currentToken) : null;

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
        UPDATE users
        SET password_hash = ${newHash},
            must_change_password = FALSE,
            updated_at = NOW()
        WHERE id = ${user.id}
      `;

      // Invalidate all OTHER active sessions for this user
      if (currentTokenHash) {
        await tx`
          DELETE FROM sessions
          WHERE user_id = ${user.id} AND token_hash <> ${currentTokenHash}
        `;
      } else {
        await tx`DELETE FROM sessions WHERE user_id = ${user.id}`;
      }

      await writeAuditLog(tx, {
        actorUserId: user.id,
        action: "PASSWORD_CHANGED",
        entityType: "USER",
        entityId: user.id || crypto.randomUUID(),
      });
    });
    invalidateSessionCacheByUserId(user.id);
  } catch (err) {
    if (err instanceof Error && err.message === "WRONG_PASSWORD") {
      return NextResponse.json({ error: "currentPasswordIncorrect" }, { status: 400 });
    }
    return NextResponse.json({ error: "updateFailed" }, { status: 500 });
  }

  return NextResponse.json({
    ok: true,
    redirectTo: getPortalHome(user.role),
  });
}
