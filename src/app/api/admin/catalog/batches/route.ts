import crypto from "node:crypto";
import { NextResponse } from "next/server";
import { requireApiAdmin } from "@/lib/auth/guards";
import { runInTransaction } from "@/lib/db";
import { writeAuditLog } from "@/lib/db/audit";
import { createBatchSchema } from "@/lib/validation";

export async function POST(request: Request) {
  const auth = await requireApiAdmin();
  if (auth.error) return auth.error;

  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ error: "invalidRequest" }, { status: 400 });
  }

  const parsed = createBatchSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json({ error: "validationError" }, { status: 400 });
  }

  const d = parsed.data;
  const id = crypto.randomUUID();

  await runInTransaction(async (tx) => {
    await tx`
      INSERT INTO batches (id, course_id, name, academic_year)
      VALUES (${id}, ${d.courseId}, ${d.name}, ${d.academicYear})
    `;
    await writeAuditLog(tx, {
      actorUserId: auth.user.id,
      action: "BATCH_CREATED",
      entityType: "BATCH",
      entityId: id,
      newValue: d,
    });
  });

  return NextResponse.json({ ok: true, id }, { status: 201 });
}
