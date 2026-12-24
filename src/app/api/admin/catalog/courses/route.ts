import crypto from "node:crypto";
import { NextResponse } from "next/server";
import { requireApiAdmin } from "@/lib/auth/guards";
import { runInTransaction } from "@/lib/db";
import { writeAuditLog } from "@/lib/db/audit";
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

  try {
    runInTransaction((db) => {
      db.prepare(
        `INSERT INTO courses (
          id, category_id, code, name_en, name_gu, name_hi, description_en, level_label, sort_order
        ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, 99)`
      ).run(
        id,
        d.categoryId,
        code,
        d.nameEn,
        d.nameGu || d.nameEn,
        d.nameHi || d.nameEn,
        d.descriptionEn || "",
        d.levelLabel || ""
      );

      writeAuditLog(db, {
        actorUserId: auth.user.id,
        action: "COURSE_CREATED",
        entityType: "COURSE",
        entityId: id,
        newValue: { code, nameEn: d.nameEn, categoryId: d.categoryId },
      });
    });
  } catch {
    return NextResponse.json({ error: "duplicateOrInvalidCourse" }, { status: 409 });
  }

  return NextResponse.json({ ok: true, id }, { status: 201 });
}
