import crypto from "node:crypto";
import { NextResponse } from "next/server";
import { requireApiAdmin } from "@/lib/auth/guards";
import { runInTransaction } from "@/lib/db";
import { writeAuditLog } from "@/lib/db/audit";
import { isDiscontinuedCourseInput } from "@/lib/db/queries";
import { createCourseSchema } from "@/lib/validation";

export async function POST(request: Request) {
  const auth = await requireApiAdmin();
  if (auth.error) return auth.error;

  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ error: "invalidRequest" }, { status: 400 });
  }

  const parsed = createCourseSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { error: "validationError", fieldErrors: parsed.error.flatten().fieldErrors },
      { status: 400 }
    );
  }

  const d = parsed.data;
  const id = crypto.randomUUID();
  const code = d.code.toUpperCase();

  if (isDiscontinuedCourseInput({ categoryId: d.categoryId, code, nameEn: d.nameEn, nameGu: d.nameGu, nameHi: d.nameHi })) {
    return NextResponse.json({ error: "diplomaDiscontinued" }, { status: 400 });
  }

  try {
    await runInTransaction(async (tx) => {
      const catRows = await tx<{ id: string; slug: string; is_active: boolean }[]>`
        SELECT id, slug, is_active FROM education_categories WHERE id = ${d.categoryId} LIMIT 1
      `;
      const cat = catRows[0];
      if (!cat || cat.id === "cat-diploma" || cat.slug.toLowerCase() === "diploma") {
        throw new Error("DIPLOMA_DISCONTINUED");
      }
      if (!cat.is_active) {
        throw new Error("INACTIVE_CATEGORY");
      }

      await tx`
        INSERT INTO courses (
          id, category_id, code, name_en, name_gu, name_hi, description_en, level_label, sort_order
        ) VALUES (
          ${id}, ${d.categoryId}, ${code}, ${d.nameEn}, ${d.nameGu || d.nameEn},
          ${d.nameHi || d.nameEn}, ${d.descriptionEn || ""}, ${d.levelLabel || ""}, 99
        )
      `;
      await writeAuditLog(tx, {
        actorUserId: auth.user.id,
        action: "COURSE_CREATED",
        entityType: "COURSE",
        entityId: id,
        newValue: { code, nameEn: d.nameEn, categoryId: d.categoryId },
      });
    });
  } catch (err) {
    if (err instanceof Error && err.message === "DIPLOMA_DISCONTINUED") {
      return NextResponse.json({ error: "diplomaDiscontinued" }, { status: 400 });
    }
    if (err instanceof Error && err.message === "INACTIVE_CATEGORY") {
      return NextResponse.json({ error: "inactiveCategory" }, { status: 400 });
    }
    return NextResponse.json({ error: "duplicateOrInvalidCourse" }, { status: 409 });
  }

  return NextResponse.json({ ok: true, id }, { status: 201 });
}
