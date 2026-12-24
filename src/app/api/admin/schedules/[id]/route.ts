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
  let body: { isPublished?: boolean };
  try {
    body = (await request.json()) as { isPublished?: boolean };
  } catch {
    return NextResponse.json({ error: "invalidRequest" }, { status: 400 });
  }

  runInTransaction((db) => {
    if (typeof body.isPublished === "boolean") {
      db.prepare("UPDATE schedules SET is_published = ? WHERE id = ?").run(
        body.isPublished ? 1 : 0,
        id
      );
    }
    writeAuditLog(db, {
      actorUserId: auth.user.id,
      action: "SCHEDULE_UPDATED",
      entityType: "SCHEDULE",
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
  runInTransaction((db) => {
    db.prepare("DELETE FROM schedules WHERE id = ?").run(id);
    writeAuditLog(db, {
      actorUserId: auth.user.id,
      action: "SCHEDULE_DELETED",
      entityType: "SCHEDULE",
      entityId: id,
    });
  });

  return NextResponse.json({ ok: true });
}
