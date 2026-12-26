import { cookies } from "next/headers";
import { NextResponse } from "next/server";
import {
  getCurrentUser,
  invalidateSessionCacheByUserId,
  SESSION_COOKIE_NAME,
} from "@/lib/auth/session";
import { isAdminRole } from "@/lib/auth/permissions";
import { hashSessionToken } from "@/lib/auth/password";
import { runInTransaction } from "@/lib/db";
import { writeAuditLog } from "@/lib/db/audit";

export async function POST() {
  const user = await getCurrentUser();
  if (!user) {
    return NextResponse.json({ error: "unauthorized" }, { status: 401 });
  }
  if (!isAdminRole(user.role)) {
    return NextResponse.json({ error: "forbidden" }, { status: 403 });
  }

  const cookieStore = await cookies();
  const currentToken = cookieStore.get(SESSION_COOKIE_NAME)?.value;
  if (!currentToken) {
    return NextResponse.json({ error: "unauthorized" }, { status: 401 });
  }
  const currentHash = hashSessionToken(currentToken);

  try {
    let revokedCount = 0;
    await runInTransaction(async (tx) => {
      const deleted = await tx<{ id: string }[]>`
        DELETE FROM sessions
        WHERE user_id = ${user.id}
          AND token_hash <> ${currentHash}
        RETURNING id
      `;
      revokedCount = deleted.length;
      await writeAuditLog(tx, {
        actorUserId: user.id,
        action: "OTHER_SESSIONS_REVOKED",
        entityType: "SESSION",
        entityId: user.id,
        newValue: { revokedCount },
      });
    });

    invalidateSessionCacheByUserId(user.id);
    return NextResponse.json({ ok: true, revokedCount });
  } catch {
    return NextResponse.json({ error: "Unable to revoke other sessions." }, { status: 500 });
  }
}
