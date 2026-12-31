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
  } catch (err) {
    if (err instanceof Error && err.message === "DIPLOMA_DISCONTINUED") {
      return NextResponse.json({ error: "diplomaDiscontinued" }, { status: 400 });
    }
    return NextResponse.json({ error: "duplicateOrInvalidSubject" }, { status: 409 });
  }

  return NextResponse.json({ ok: true, id }, { status: 201 });
}
