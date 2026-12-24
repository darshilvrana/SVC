import crypto from "node:crypto";
import { NextResponse } from "next/server";
import { requireApiAdmin } from "@/lib/auth/guards";
import { runInTransaction } from "@/lib/db";
import { writeAuditLog } from "@/lib/db/audit";
import { createSubjectSchema } from "@/lib/validation";

export async function POST(request: Request) {
  const auth = await requireApiAdmin();
  if (auth.error) return auth.error;

  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ error: "invalidRequest" }, { status: 400 });
  }

  const parsed = createSubjectSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json({ error: "validationError" }, { status: 400 });
  }

  const d = parsed.data;
  const id = crypto.randomUUID();
  const code = d.code.toUpperCase();

  try {
    await runInTransaction(async (tx) => {
      await tx`
        INSERT INTO subjects (id, course_id, code, name_en, name_gu, name_hi)
        VALUES (${id}, ${d.courseId}, ${code}, ${d.nameEn}, ${d.nameGu || d.nameEn}, ${d.nameHi || d.nameEn})
      `;
      await writeAuditLog(tx, {
        actorUserId: auth.user.id,
        action: "SUBJECT_CREATED",
        entityType: "SUBJECT",
        entityId: id,
        newValue: { courseId: d.courseId, code, nameEn: d.nameEn },
      });
    });
  } catch {
    return NextResponse.json({ error: "duplicateOrInvalidSubject" }, { status: 409 });
  }

  return NextResponse.json({ ok: true, id }, { status: 201 });
}
