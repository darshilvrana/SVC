import { NextResponse } from "next/server";
import { requireApiAdmin } from "@/lib/auth/guards";
import { runInTransaction } from "@/lib/db";
import { writeAuditLog } from "@/lib/db/audit";
import { updateAdmissionStatusSchema } from "@/lib/validation";

export async function PATCH(
  request: Request,
  context: { params: Promise<{ id: string }> }
) {
  const auth = await requireApiAdmin();
  if (auth.error) return auth.error;

  const { id } = await context.params;
  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ error: "invalidRequest" }, { status: 400 });
  }

  const parsed = updateAdmissionStatusSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json({ error: "validationError" }, { status: 400 });
  }

  try {
    await runInTransaction(async (tx) => {
      const existingRows = await tx<{ id: string; status: string }[]>`
        SELECT id, status FROM admission_applications WHERE id = ${id} LIMIT 1
      `;
      const existing = existingRows[0];
      if (!existing) throw new Error("NOT_FOUND");
      if (existing.status === "CONVERTED") throw new Error("ALREADY_CONVERTED");

      await tx`
        UPDATE admission_applications
        SET
          status = ${parsed.data.status},
          review_notes = ${parsed.data.reviewNotes || null},
          reviewed_by = ${auth.user.id},
          reviewed_at = NOW(),
          updated_at = NOW()
        WHERE id = ${id}
      `;

      await writeAuditLog(tx, {
        actorUserId: auth.user.id,
        action: `ADMISSION_${parsed.data.status}`,
        entityType: "ADMISSION",
        entityId: id,
        previousValue: { status: existing.status },
        newValue: { status: parsed.data.status, reviewNotes: parsed.data.reviewNotes || null },
      });
    });

    return NextResponse.json({ ok: true });
  } catch (err) {
    if (err instanceof Error) {
      if (err.message === "NOT_FOUND") return NextResponse.json({ error: "notFound" }, { status: 404 });
      if (err.message === "ALREADY_CONVERTED") {
        return NextResponse.json({ error: "alreadyConverted" }, { status: 409 });
      }
    }
    return NextResponse.json({ error: "updateFailed" }, { status: 500 });
  }
}

export async function DELETE(
  _request: Request,
  context: { params: Promise<{ id: string }> }
) {
  const auth = await requireApiAdmin();
  if (auth.error) return auth.error;

  const { id } = await context.params;
  try {
    await runInTransaction(async (tx) => {
      const existing = await tx<{ id: string; status: string }[]>`
        SELECT id, status FROM admission_applications WHERE id = ${id} LIMIT 1
      `;
      if (!existing[0]) throw new Error("NOT_FOUND");
      if (existing[0].status === "CONVERTED") throw new Error("ALREADY_CONVERTED");

      await tx`DELETE FROM admission_applications WHERE id = ${id}`;
      await writeAuditLog(tx, {
        actorUserId: auth.user.id,
        action: "ADMISSION_DELETED",
        entityType: "ADMISSION",
        entityId: id,
      });
    });
    return NextResponse.json({ ok: true });
  } catch (err) {
    if (err instanceof Error) {
      if (err.message === "NOT_FOUND") return NextResponse.json({ error: "notFound" }, { status: 404 });
      if (err.message === "ALREADY_CONVERTED") {
        return NextResponse.json({ error: "alreadyConverted" }, { status: 409 });
      }
    }
    return NextResponse.json({ error: "deleteFailed" }, { status: 500 });
  }
}
