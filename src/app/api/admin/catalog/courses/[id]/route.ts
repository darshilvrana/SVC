import { NextResponse } from "next/server";
import { requireApiAdmin } from "@/lib/auth/guards";
import { runInTransaction } from "@/lib/db";
import { writeAuditLog } from "@/lib/db/audit";
import { isDiscontinuedCourseInput } from "@/lib/db/queries";
import { updateCourseSchema } from "@/lib/validation";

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

  const parsed = updateCourseSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json({ error: "validationError" }, { status: 400 });
  }

  const d = parsed.data;
  if (isDiscontinuedCourseInput({ categoryId: d.categoryId, code: d.code, nameEn: d.nameEn, nameGu: d.nameGu, nameHi: d.nameHi })) {
    return NextResponse.json({ error: "diplomaDiscontinued" }, { status: 400 });
  }

  try {
    await runInTransaction(async (tx) => {
      const rows = await tx<
        {
          name_en: string;
          name_gu: string;
          name_hi: string;
          description_en: string;
          level_label: string;
          is_active: boolean;
          category_id: string;
          category_slug: string;
        }[]
      >`
        SELECT c.name_en, c.name_gu, c.name_hi, c.description_en, c.level_label, c.is_active,
               c.category_id, ec.slug AS category_slug
        FROM courses c
        JOIN education_categories ec ON ec.id = c.category_id
        WHERE c.id = ${id}
        LIMIT 1
      `;

      const existing = rows[0];
      if (!existing) throw new Error("NOT_FOUND");
      if (existing.category_id === "cat-diploma" || existing.category_slug.toLowerCase() === "diploma") {
        throw new Error("DIPLOMA_DISCONTINUED");
      }

      await tx`
        UPDATE courses
        SET name_en = ${d.nameEn ?? existing.name_en},
            name_gu = ${d.nameGu ?? existing.name_gu},
            name_hi = ${d.nameHi ?? existing.name_hi},
            description_en = ${d.descriptionEn ?? existing.description_en},
            level_label = ${d.levelLabel ?? existing.level_label},
            is_active = ${d.isActive !== undefined ? d.isActive : existing.is_active}
        WHERE id = ${id}
      `;

      await writeAuditLog(tx, {
        actorUserId: auth.user.id,
        action: "COURSE_UPDATED",
        entityType: "COURSE",
        entityId: id,
        newValue: d,
      });
    });
  } catch (err) {
    if (err instanceof Error && err.message === "NOT_FOUND") {
      return NextResponse.json({ error: "notFound" }, { status: 404 });
    }
    if (err instanceof Error && err.message === "DIPLOMA_DISCONTINUED") {
      return NextResponse.json({ error: "diplomaDiscontinued" }, { status: 400 });
    }
    return NextResponse.json({ error: "updateFailed" }, { status: 500 });
  }

  return NextResponse.json({ ok: true });
}
