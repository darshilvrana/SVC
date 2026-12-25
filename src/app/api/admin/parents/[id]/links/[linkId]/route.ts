import { NextResponse } from "next/server";
import { requireApiAdmin } from "@/lib/auth/guards";
import { runInTransaction } from "@/lib/db";
import { writeAuditLog } from "@/lib/db/audit";

export async function DELETE(
  _request: Request,
  context: { params: Promise<{ id: string; linkId: string }> }
) {
  const auth = await requireApiAdmin();
  if (auth.error) return auth.error;

  const { id: parentUserId, linkId } = await context.params;
  let removed = false;

  await runInTransaction(async (tx) => {
    const rows = await tx<{ id: string; student_user_id: string }[]>`
      DELETE FROM parent_student_links
      WHERE id = ${linkId} AND parent_user_id = ${parentUserId}
      RETURNING id, student_user_id
    `;
    if (rows[0]) {
      removed = true;
      await writeAuditLog(tx, {
        actorUserId: auth.user.id,
        action: "PARENT_STUDENT_UNLINKED",
        entityType: "PARENT_STUDENT_LINK",
        entityId: linkId,
        previousValue: { parentUserId, studentUserId: rows[0].student_user_id },
      });
    }
  });

  if (!removed) return NextResponse.json({ error: "notFound" }, { status: 404 });
  return NextResponse.json({ ok: true });
}
