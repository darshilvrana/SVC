import { NextResponse } from "next/server";
import { z } from "zod";
import { getCurrentUser, invalidateSessionCacheByUserId } from "@/lib/auth/session";
import { runInTransaction } from "@/lib/db";
import { writeAuditLog } from "@/lib/db/audit";

const updateAdminSchema = z.object({
  fullName: z.string().trim().min(2, "Full name must be at least 2 characters.").max(120),
  username: z
    .string()
    .trim()
    .toLowerCase()
    .min(3, "Username must be at least 3 characters.")
    .max(40, "Username must be at most 40 characters.")
    .regex(
      /^[a-z0-9._-]+$/,
      "Username can only contain lowercase letters, numbers, dots, hyphens, and underscores."
    ),
  phone: z.string().trim().max(25).optional().or(z.literal("")),
  email: z
    .string()
    .trim()
    .max(120)
    .refine((v) => v === "" || /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(v), "Invalid email address.")
    .optional()
    .or(z.literal("")),
  status: z.enum(["ACTIVE", "INACTIVE"]),
});

export async function PATCH(
  request: Request,
  context: { params: Promise<{ id: string }> }
) {
  const actor = await getCurrentUser();
  if (!actor) {
    return NextResponse.json({ error: "unauthorized" }, { status: 401 });
  }
  if (actor.role !== "OWNER") {
    return NextResponse.json({ error: "Only the Owner can manage Admin accounts." }, { status: 403 });
  }

  const { id } = await context.params;
  if (!id) {
    return NextResponse.json({ error: "Invalid account ID." }, { status: 400 });
  }

  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ error: "Invalid request body." }, { status: 400 });
  }

  const parsed = updateAdminSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { error: parsed.error.issues[0]?.message ?? "Please check your inputs." },
      { status: 400 }
    );
  }

  const { fullName, username, phone, email, status } = parsed.data;

  try {
    await runInTransaction(async (tx) => {
      const targetRows = await tx<
        { id: string; username: string; full_name: string; role: string; status: string }[]
      >`
        SELECT id, username, full_name, role, status
        FROM users
        WHERE id = ${id}
        LIMIT 1
      `;
      const target = targetRows[0];
      if (!target || target.role !== "ADMIN") {
        throw new Error("NOT_FOUND");
      }

      if (username !== target.username.toLowerCase()) {
        const dup = await tx<{ id: string }[]>`
          SELECT id FROM users
          WHERE LOWER(username) = ${username} AND id <> ${id}
          LIMIT 1
        `;
        if (dup.length > 0) {
          throw new Error("USERNAME_TAKEN");
        }
      }

      await tx`
        UPDATE users
        SET
          full_name = ${fullName},
          username = ${username},
          phone = ${phone ? phone : null},
          email = ${email ? email : null},
          status = ${status},
          updated_at = NOW()
        WHERE id = ${id} AND role = 'ADMIN'
      `;

      // Immediately revoke sessions if deactivated
      if (status === "INACTIVE") {
        await tx`DELETE FROM sessions WHERE user_id = ${id}`;
      }

      await writeAuditLog(tx, {
        actorUserId: actor.id,
        action: "OWNER_UPDATED_ADMIN",
        entityType: "USER",
        entityId: id,
        previousValue: {
          username: target.username,
          fullName: target.full_name,
          status: target.status,
        },
        newValue: { username, fullName, status },
      });
    });

    invalidateSessionCacheByUserId(id);
    return NextResponse.json({
      ok: true,
      admin: { id, fullName, username, phone: phone || null, email: email || null, status },
    });
  } catch (err) {
    if (err instanceof Error) {
      if (err.message === "NOT_FOUND") {
        return NextResponse.json({ error: "Admin account not found." }, { status: 404 });
      }
      if (err.message === "USERNAME_TAKEN") {
        return NextResponse.json(
          { error: "This username is already taken. Please choose another." },
          { status: 409 }
        );
      }
    }
    return NextResponse.json({ error: "Unable to update admin account." }, { status: 500 });
  }
}
