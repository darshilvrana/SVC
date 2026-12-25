import crypto from "node:crypto";
import { NextResponse } from "next/server";
import { requireApiAdmin } from "@/lib/auth/guards";
import { getSql, runInTransaction, toNumber } from "@/lib/db";
import { writeAuditLog } from "@/lib/db/audit";
import { upsertFeeStructureSchema } from "@/lib/validation-5c";

export async function GET() {
  const auth = await requireApiAdmin();
  if (auth.error) return auth.error;

  const sql = getSql();
  const rows = await sql`
    SELECT fs.*, c.name_en AS course_name, ec.name_en AS category_name
    FROM fee_structures fs
    JOIN courses c ON c.id = fs.course_id
    JOIN education_categories ec ON ec.id = c.category_id
    ORDER BY ec.sort_order ASC, c.sort_order ASC, fs.duration_months ASC
  `;
  return NextResponse.json({
    items: rows.map((r) => ({ ...r, amount: toNumber(r.amount) })),
  });
}

export async function POST(request: Request) {
  const auth = await requireApiAdmin();
  if (auth.error) return auth.error;

  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ error: "invalidRequest" }, { status: 400 });
  }

  const parsed = upsertFeeStructureSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json({ error: "validationError" }, { status: 400 });
  }

  const d = parsed.data;
  const stream = d.streamLabel || null;

  const id = crypto.randomUUID();
  await runInTransaction(async (tx) => {
    const existing = await tx<{ id: string }[]>`
      SELECT id FROM fee_structures
      WHERE course_id = ${d.courseId}
        AND COALESCE(stream_label, '') = ${stream ?? ""}
        AND duration_months = ${d.durationMonths}
        AND academic_year = ${d.academicYear}
      LIMIT 1
    `;
    if (existing[0]) {
      await tx`
        UPDATE fee_structures
        SET amount = ${d.amount},
            description = ${d.description || null},
            notes = ${d.notes || null},
            is_active = ${d.isActive},
            is_published = ${d.isPublished},
            updated_at = NOW()
        WHERE id = ${existing[0].id}
      `;
    } else {
      await tx`
        INSERT INTO fee_structures (
          id, course_id, stream_label, duration_months, amount, academic_year,
          effective_date, description, notes, is_active, is_published, created_by
        ) VALUES (
          ${id}, ${d.courseId}, ${stream}, ${d.durationMonths}, ${d.amount}, ${d.academicYear},
          ${d.effectiveDate || new Date().toISOString().slice(0, 10)}::date,
          ${d.description || null}, ${d.notes || null}, ${d.isActive}, ${d.isPublished}, ${auth.user.id}
        )
      `;
    }
    await writeAuditLog(tx, {
      actorUserId: auth.user.id,
      action: "FEE_STRUCTURE_UPSERTED",
      entityType: "FEE_STRUCTURE",
      entityId: existing[0]?.id ?? id,
      newValue: { courseId: d.courseId, durationMonths: d.durationMonths, amount: d.amount, academicYear: d.academicYear },
    });
  });

  return NextResponse.json({ ok: true });
}
