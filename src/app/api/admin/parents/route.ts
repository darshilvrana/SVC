import crypto from "node:crypto";
import { NextResponse } from "next/server";
import { generateTempPassword, requireApiAdmin } from "@/lib/auth/guards";
import { hashPassword } from "@/lib/auth/password";
import { canAssignRole } from "@/lib/auth/permissions";
import { runInTransaction } from "@/lib/db";
import { writeAuditLog } from "@/lib/db/audit";
import { listParents } from "@/lib/db/stage3";
import { createParentSchema } from "@/lib/validation";

export async function GET(request: Request) {
  const auth = await requireApiAdmin();
  if (auth.error) return auth.error;

  const { searchParams } = new URL(request.url);
  const items = await listParents({
    q: searchParams.get("q") ?? "",
    status: searchParams.get("status") ?? "",
  });

  return NextResponse.json({ items });
}

export async function POST(request: Request) {
  const auth = await requireApiAdmin();
  if (auth.error) return auth.error;

  if (!canAssignRole(auth.user.role, "PARENT")) {
    return NextResponse.json({ error: "forbidden" }, { status: 403 });
  }

  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ error: "invalidRequest" }, { status: 400 });
  }

  const parsed = createParentSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { error: "validationError", fieldErrors: parsed.error.flatten().fieldErrors },
      { status: 400 }
    );
  }

  const d = parsed.data;
  const userId = crypto.randomUUID();
  const baseSlug = d.fullName.toLowerCase().replace(/[^a-z0-9]/g, "").slice(0, 12) || "parent";
  const username = (d.username?.trim() || `par-${baseSlug}-${userId.slice(0, 4)}`).toLowerCase();
  const tempPassword = d.password?.trim() || generateTempPassword(10);

  try {
    await runInTransaction(async (tx) => {
      const existing = await tx`SELECT id FROM users WHERE LOWER(username) = ${username} LIMIT 1`;
      if (existing.length > 0) throw new Error("DUPLICATE_USERNAME");

      const passwordHash = hashPassword(tempPassword);
      await tx`
        INSERT INTO users (id, username, password_hash, full_name, role, status, preferred_locale, phone, email)
        VALUES (${userId}, ${username}, ${passwordHash}, ${d.fullName}, 'PARENT', 'ACTIVE', 'en', ${d.phone || null}, ${d.email || null})
      `;

      await tx`
        INSERT INTO parent_profiles (user_id, relation_label, occupation, address, notes)
        VALUES (${userId}, ${d.relationLabel || null}, ${d.occupation || null}, ${d.address || null}, ${d.notes || null})
      `;

      await writeAuditLog(tx, {
        actorUserId: auth.user.id,
        action: "PARENT_CREATED",
        entityType: "USER",
        entityId: userId,
        newValue: { username, fullName: d.fullName, role: "PARENT" },
      });
    });
  } catch (err) {
    if (err instanceof Error && err.message === "DUPLICATE_USERNAME") {
      return NextResponse.json({ error: "usernameAlreadyExists" }, { status: 409 });
    }
    return NextResponse.json({ error: "createFailed" }, { status: 500 });
  }

  return NextResponse.json(
    {
      ok: true,
      parent: { id: userId, username, fullName: d.fullName },
      credentials: { username, temporaryPassword: tempPassword },
    },
    { status: 201 }
  );
}
