import crypto from "node:crypto";
import { NextResponse } from "next/server";
import { requireApiAdmin } from "@/lib/auth/guards";
import { runInTransaction } from "@/lib/db";
import { writeAuditLog } from "@/lib/db/audit";
import { getLinkedChildren } from "@/lib/db/stage3";
import { linkParentStudentSchema } from "@/lib/validation";

export async function POST(
  request: Request,
  context: { params: Promise<{ id: string }> }
) {
  const auth = await requireApiAdmin();
  if (auth.error) return auth.error;

  const { id: parentUserId } = await context.params;
  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ error: "invalidRequest" }, { status: 400 });
  }

  const parsed = linkParentStudentSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json({ error: "validationError" }, { status: 400 });
  }

  const d = parsed.data;
  if (d.studentUserId === parentUserId) {
    return NextResponse.json({ error: "cannotSelfLink" }, { status: 400 });
  }

  const linkId = crypto.randomUUID();
  try {
    await runInTransaction(async (tx) => {
      const parentRows = await tx<{ id: string; role: string }[]>`
        SELECT id, role FROM users WHERE id = ${parentUserId} LIMIT 1
      `;
      if (!parentRows[0] || parentRows[0].role !== "PARENT") throw new Error("NOT_A_PARENT");

      const studentRows = await tx<{ id: string; role: string }[]>`
        SELECT id, role FROM users WHERE id = ${d.studentUserId} LIMIT 1
      `;
      if (!studentRows[0] || studentRows[0].role !== "STUDENT") throw new Error("NOT_A_STUDENT");

      await tx`
        INSERT INTO parent_student_links (
          id, parent_user_id, student_user_id, relationship, is_verified, verified_by, verified_at
        ) VALUES (
          ${linkId}, ${parentUserId}, ${d.studentUserId}, ${d.relationship},
          ${d.isVerified}, ${d.isVerified ? auth.user.id : null},
          ${d.isVerified ? new Date().toISOString() : null}
        )
      `;

      await writeAuditLog(tx, {
        actorUserId: auth.user.id,
        action: "PARENT_STUDENT_LINKED",
        entityType: "PARENT_STUDENT_LINK",
        entityId: linkId,
        newValue: {
          parentUserId,
          studentUserId: d.studentUserId,
          relationship: d.relationship,
          isVerified: d.isVerified,
        },
      });
    });
  } catch (err) {
    const pgCode = typeof err === "object" && err && "code" in err ? String((err as { code?: unknown }).code) : "";
    const msg = err instanceof Error ? err.message : "";
    if (pgCode === "23505") return NextResponse.json({ error: "duplicateLink" }, { status: 409 });
    if (msg === "NOT_A_PARENT" || msg === "NOT_A_STUDENT") {
      return NextResponse.json({ error: msg }, { status: 400 });
    }
    return NextResponse.json({ error: "createFailed" }, { status: 500 });
  }

  const links = await getLinkedChildren(parentUserId, false);
  return NextResponse.json({ ok: true, id: linkId, links }, { status: 201 });
}
