import { NextResponse } from "next/server";
import { requireApiAdmin } from "@/lib/auth/guards";
import { runInTransaction } from "@/lib/db";
import { writeAuditLog } from "@/lib/db/audit";

export async function PATCH(
  request: Request,
  context: { params: Promise<{ id: string }> }
) {
  const auth = await requireApiAdmin();
  if (auth.error) return auth.error;

  const { id } = await context.params;
  let body: { isPublished?: boolean; isImportant?: boolean; isPublic?: boolean };
  try {
    body = (await request.json()) as { isPublished?: boolean; isImportant?: boolean; isPublic?: boolean };
  } catch {
    return NextResponse.json({ error: "invalidRequest" }, { status: 400 });
  }

  await runInTransaction(async (tx) => {
    if (typeof body.isPublished === "boolean") {
      await tx`UPDATE announcements SET is_published = ${body.isPublished} WHERE id = ${id}`;
    }
    if (typeof body.isImportant === "boolean") {
      await tx`UPDATE announcements SET is_important = ${body.isImportant} WHERE id = ${id}`;
    }
    if (typeof body.isPublic === "boolean") {
      await tx`UPDATE announcements SET is_public = ${body.isPublic} WHERE id = ${id} AND target_scope = 'ALL'`;
    }
    await writeAuditLog(tx, {
      actorUserId: auth.user.id,
      action: "ANNOUNCEMENT_UPDATED",
      entityType: "ANNOUNCEMENT",
      entityId: id,
      newValue: body,
    });
  });

  return NextResponse.json({ ok: true });
}

export async function DELETE(
  _request: Request,
  context: { params: Promise<{ id: string }> }
) {
  const auth = await requireApiAdmin();
  if (auth.error) return auth.error;

  const { id } = await context.params;
  await runInTransaction(async (tx) => {
    await tx`DELETE FROM announcements WHERE id = ${id}`;
    await writeAuditLog(tx, {
      actorUserId: auth.user.id,
      action: "ANNOUNCEMENT_DELETED",
      entityType: "ANNOUNCEMENT",
      entityId: id,
    });
  });

  return NextResponse.json({ ok: true });
}
