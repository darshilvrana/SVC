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

  try {
    await runInTransaction(async (tx) => {
      const courseRows = await tx<{ id: string; category_id: string; category_slug: string }[]>`
        SELECT c.id, c.category_id, ec.slug AS category_slug
        FROM courses c
        JOIN education_categories ec ON ec.id = c.category_id
        WHERE c.id = ${d.courseId}
        LIMIT 1
      `;
      const course = courseRows[0];
      if (!course || course.category_id === "cat-diploma" || course.category_slug.toLowerCase() === "diploma") {
        throw new Error("DIPLOMA_DISCONTINUED");
      }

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
  } catch (err) {
    if (err instanceof Error && err.message === "DIPLOMA_DISCONTINUED") {
      return NextResponse.json({ error: "diplomaDiscontinued" }, { status: 400 });
    }
    return NextResponse.json({ error: "createFailed" }, { status: 500 });
  }

  return NextResponse.json({ ok: true, id }, { status: 201 });
}
