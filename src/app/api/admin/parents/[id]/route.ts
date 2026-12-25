import { NextResponse } from "next/server";
import { requireApiAdmin } from "@/lib/auth/guards";
import { invalidateSessionCacheByUserId } from "@/lib/auth/session";
import { runInTransaction } from "@/lib/db";
import { writeAuditLog } from "@/lib/db/audit";
import { getParentDetail } from "@/lib/db/stage3";
import { updateParentSchema } from "@/lib/validation";

export async function GET(
  _request: Request,
  context: { params: Promise<{ id: string }> }
) {
  const auth = await requireApiAdmin();
  if (auth.error) return auth.error;

  const { id } = await context.params;
  const parent = await getParentDetail(id);
  if (!parent) return NextResponse.json({ error: "notFound" }, { status: 404 });
  return NextResponse.json({ parent });
}

export async function PATCH(
  request: Request,
  context: { params: Promise<{ id: string }> }
) {
  const auth = await requireApiAdmin();
  if (auth.error) return auth.error;

  const { id } = await context.params;
  const existing = await getParentDetail(id);
  if (!existing) return NextResponse.json({ error: "notFound" }, { status: 404 });

  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ error: "invalidRequest" }, { status: 400 });
  }

  const parsed = updateParentSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json({ error: "validationError" }, { status: 400 });
  }

  const d = parsed.data;
  await runInTransaction(async (tx) => {
    await tx`
      UPDATE users
      SET full_name = ${d.fullName ?? existing.fullName},
          phone = ${d.phone !== undefined ? d.phone || null : existing.phone},
          email = ${d.email !== undefined ? d.email || null : existing.email},
          status = ${d.status ?? existing.status},
          updated_at = NOW()
      WHERE id = ${id} AND role = 'PARENT'
    `;

    await tx`
      UPDATE parent_profiles
      SET relation_label = ${d.relationLabel !== undefined ? d.relationLabel || null : existing.relationLabel},
          occupation = ${d.occupation !== undefined ? d.occupation || null : existing.occupation},
          address = ${d.address !== undefined ? d.address || null : existing.address},
          notes = ${d.notes !== undefined ? d.notes || null : existing.notes}
      WHERE user_id = ${id}
    `;

    if (d.status && d.status !== "ACTIVE") {
      await tx`DELETE FROM sessions WHERE user_id = ${id}`;
    }

    await writeAuditLog(tx, {
      actorUserId: auth.user.id,
      action: "PARENT_UPDATED",
      entityType: "USER",
      entityId: id,
      previousValue: { status: existing.status, fullName: existing.fullName },
      newValue: { status: d.status ?? existing.status, fullName: d.fullName ?? existing.fullName },
    });
  });

  if (d.status && d.status !== "ACTIVE") {
    invalidateSessionCacheByUserId(id);
  }

  const updated = await getParentDetail(id);
  return NextResponse.json({ ok: true, parent: updated });
}

export async function DELETE(
  _request: Request,
  context: { params: Promise<{ id: string }> }
) {
  const auth = await requireApiAdmin();
  if (auth.error) return auth.error;

  const { id } = await context.params;
  const existing = await getParentDetail(id);
  if (!existing) return NextResponse.json({ error: "notFound" }, { status: 404 });

  await runInTransaction(async (tx) => {
    await tx`UPDATE users SET status = 'ARCHIVED', updated_at = NOW() WHERE id = ${id} AND role = 'PARENT'`;
    await tx`DELETE FROM sessions WHERE user_id = ${id}`;
    await writeAuditLog(tx, {
      actorUserId: auth.user.id,
      action: "PARENT_ARCHIVED",
      entityType: "USER",
      entityId: id,
    });
  });

  invalidateSessionCacheByUserId(id);
  return NextResponse.json({ ok: true });
}
