import { NextResponse } from "next/server";
import { requireApiAdmin } from "@/lib/auth/guards";
import { invalidateSessionCacheByUserId } from "@/lib/auth/session";
import { runInTransaction } from "@/lib/db";
import { writeAuditLog } from "@/lib/db/audit";
import { getTeacherDetail } from "@/lib/db/teachers";
import { updateTeacherSchema } from "@/lib/validation";

export async function GET(
  _request: Request,
  context: { params: Promise<{ id: string }> }
) {
  const auth = await requireApiAdmin();
  if (auth.error) return auth.error;

  const { id } = await context.params;
  const teacher = await getTeacherDetail(id);
  if (!teacher) {
    return NextResponse.json({ error: "notFound" }, { status: 404 });
  }
  return NextResponse.json({ teacher });
}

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

  const parsed = updateTeacherSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { error: "validationError", fieldErrors: parsed.error.flatten().fieldErrors },
      { status: 400 }
    );
  }

  const existing = await getTeacherDetail(id);
  if (!existing) {
    return NextResponse.json({ error: "notFound" }, { status: 404 });
  }

  const d = parsed.data;
  await runInTransaction(async (tx) => {
    await tx`
      UPDATE users
      SET
        full_name = ${d.fullName ?? existing.fullName},
        phone = ${d.phone !== undefined ? d.phone || null : existing.phone},
        email = ${d.email !== undefined ? d.email || null : existing.email},
        status = ${d.status ?? existing.status},
        updated_at = NOW()
      WHERE id = ${id} AND role = 'TEACHER'
    `;

    await tx`
      UPDATE teacher_profiles
      SET
        specialization = ${d.specialization !== undefined ? d.specialization || null : existing.specialization},
        qualification = ${d.qualification !== undefined ? d.qualification || null : existing.qualification},
        joined_at = ${d.joinedAt || existing.joinedAt},
        bio = ${d.bio !== undefined ? d.bio || null : existing.bio},
        notes = ${d.notes !== undefined ? d.notes || null : existing.notes}
      WHERE user_id = ${id}
    `;

    if (d.status && d.status !== "ACTIVE") {
      await tx`DELETE FROM sessions WHERE user_id = ${id}`;
    }

    await writeAuditLog(tx, {
      actorUserId: auth.user.id,
      action: "TEACHER_UPDATED",
      entityType: "USER",
      entityId: id,
      previousValue: { fullName: existing.fullName, status: existing.status, specialization: existing.specialization },
      newValue: {
        fullName: d.fullName ?? existing.fullName,
        status: d.status ?? existing.status,
        specialization: d.specialization ?? existing.specialization,
      },
    });
  });

  if (d.status && d.status !== "ACTIVE") {
    invalidateSessionCacheByUserId(id);
  }

  const updated = await getTeacherDetail(id);
  return NextResponse.json({ ok: true, teacher: updated });
}

export async function DELETE(
  _request: Request,
  context: { params: Promise<{ id: string }> }
) {
  const auth = await requireApiAdmin();
  if (auth.error) return auth.error;

  const { id } = await context.params;
  const existing = await getTeacherDetail(id);
  if (!existing) {
    return NextResponse.json({ error: "notFound" }, { status: 404 });
  }

  await runInTransaction(async (tx) => {
    await tx`
      UPDATE users SET status = 'ARCHIVED', updated_at = NOW()
      WHERE id = ${id} AND role = 'TEACHER'
    `;
    await tx`DELETE FROM sessions WHERE user_id = ${id}`;
    await writeAuditLog(tx, {
      actorUserId: auth.user.id,
      action: "TEACHER_ARCHIVED",
      entityType: "USER",
      entityId: id,
      previousValue: { status: existing.status },
      newValue: { status: "ARCHIVED" },
    });
  });

  invalidateSessionCacheByUserId(id);
  return NextResponse.json({ ok: true });
}
