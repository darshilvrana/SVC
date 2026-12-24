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
    await runInTransaction(async (tx) => {
      const existing = await tx`SELECT id FROM timetable_entries WHERE id = ${id} LIMIT 1`;
      if (existing.length === 0) throw new Error("NOT_FOUND");
      if (typeof body.isPublished === "boolean") {
        await tx`
          UPDATE timetable_entries SET is_published = ${body.isPublished}, updated_at = NOW() WHERE id = ${id}
        `;
      }
      await writeAuditLog(tx, {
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
  await runInTransaction(async (tx) => {
    await tx`DELETE FROM timetable_entries WHERE id = ${id}`;
    await writeAuditLog(tx, {
      actorUserId: auth.user.id,
      action: "TIMETABLE_DELETED",
      entityType: "TIMETABLE",
      entityId: id,
    });
  });

  return NextResponse.json({ ok: true });
}
