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

  try {
    runInTransaction((db) => {
      const existing = db.prepare("SELECT id FROM timetable_entries WHERE id = ?").get(id);
      if (!existing) throw new Error("NOT_FOUND");
      if (typeof body.isPublished === "boolean") {
        db.prepare(
          "UPDATE timetable_entries SET is_published = ?, updated_at = datetime('now') WHERE id = ?"
        ).run(body.isPublished ? 1 : 0, id);
      }
      writeAuditLog(db, {
        actorUserId: auth.user.id,
        action: "TIMETABLE_UPDATED",
        entityType: "TIMETABLE",
        entityId: id,
        newValue: body,
      });
    });
  } catch (err) {
    if (err instanceof Error && err.message === "NOT_FOUND") {
      return NextResponse.json({ error: "notFound" }, { status: 404 });
    }
    return NextResponse.json({ error: "updateFailed" }, { status: 500 });
  }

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
    db.prepare("DELETE FROM timetable_entries WHERE id = ?").run(id);
    writeAuditLog(db, {
      actorUserId: auth.user.id,
      action: "TIMETABLE_DELETED",
      entityType: "TIMETABLE",
      entityId: id,
    });
  });

  return NextResponse.json({ ok: true });
}
