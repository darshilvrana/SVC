import { NextResponse } from "next/server";
import { requireApiAdmin } from "@/lib/auth/guards";
import { runInTransaction } from "@/lib/db";
import { writeAuditLog } from "@/lib/db/audit";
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
  try {
    runInTransaction((db) => {
      const existing = db.prepare("SELECT * FROM courses WHERE id = ?").get(id) as
        | {
            name_en: string;
            name_gu: string;
            name_hi: string;
            description_en: string;
            level_label: string;
            is_active: number;
          }
        | undefined;
      if (!existing) throw new Error("NOT_FOUND");

      db.prepare(
        `UPDATE courses
         SET name_en = ?, name_gu = ?, name_hi = ?, description_en = ?, level_label = ?, is_active = ?
         WHERE id = ?`
      ).run(
        d.nameEn ?? existing.name_en,
        d.nameGu ?? existing.name_gu,
        d.nameHi ?? existing.name_hi,
        d.descriptionEn ?? existing.description_en,
        d.levelLabel ?? existing.level_label,
        d.isActive !== undefined ? (d.isActive ? 1 : 0) : existing.is_active,
        id
      );

      writeAuditLog(db, {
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
    return NextResponse.json({ error: "updateFailed" }, { status: 500 });
  }

  return NextResponse.json({ ok: true });
}
