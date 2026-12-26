import crypto from "node:crypto";
import { NextResponse } from "next/server";
import { z } from "zod";
import { getCurrentUser, invalidateSessionCacheByUserId } from "@/lib/auth/session";
import { isAdminRole } from "@/lib/auth/permissions";
import { verifyPassword } from "@/lib/auth/password";
import { runInTransaction } from "@/lib/db";
import { writeAuditLog } from "@/lib/db/audit";

const updateAccountSchema = z.object({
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
  currentPassword: z.string().optional(),
});

export async function PATCH(request: Request) {
  const user = await getCurrentUser();
  if (!user) {
    return NextResponse.json({ error: "unauthorized" }, { status: 401 });
  }
  if (!isAdminRole(user.role)) {
    return NextResponse.json({ error: "forbidden" }, { status: 403 });
  }

  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ error: "Invalid request body." }, { status: 400 });
  }

  const parsed = updateAccountSchema.safeParse(body);
  if (!parsed.success) {
    const firstIssue = parsed.error.issues[0]?.message ?? "Please check your inputs.";
    return NextResponse.json({ error: firstIssue }, { status: 400 });
  }

  const { fullName, username, phone, email, currentPassword } = parsed.data;
  const usernameChanged = username !== user.username.toLowerCase();

  try {
    await runInTransaction(async (tx) => {
      const currentRows = await tx<{ password_hash: string; username: string; full_name: string }[]>`
        SELECT password_hash, username, full_name
        FROM users
        WHERE id = ${user.id}
        LIMIT 1
      `;
      const current = currentRows[0];
      if (!current) {
        throw new Error("NOT_FOUND");
      }

      if (usernameChanged) {
        if (!currentPassword) {
          throw new Error("PASSWORD_REQUIRED");
        }
        if (!verifyPassword(currentPassword, current.password_hash)) {
          throw new Error("WRONG_PASSWORD");
        }
        const dup = await tx<{ id: string }[]>`
          SELECT id FROM users
          WHERE LOWER(username) = ${username} AND id <> ${user.id}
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
          updated_at = NOW()
        WHERE id = ${user.id}
      `;

      await writeAuditLog(tx, {
        actorUserId: user.id,
        action: usernameChanged ? "ADMIN_USERNAME_UPDATED" : "ADMIN_PROFILE_UPDATED",
        entityType: "USER",
        entityId: user.id || crypto.randomUUID(),
        previousValue: { username: current.username, fullName: current.full_name },
        newValue: { username, fullName },
      });
    });

    invalidateSessionCacheByUserId(user.id);
    return NextResponse.json({
      ok: true,
      user: { fullName, username, phone: phone || null, email: email || null },
    });
  } catch (err) {
    if (err instanceof Error) {
      if (err.message === "PASSWORD_REQUIRED") {
        return NextResponse.json(
          { error: "Current password is required to change your username." },
          { status: 400 }
        );
      }
      if (err.message === "WRONG_PASSWORD") {
        return NextResponse.json(
          { error: "Your current password is incorrect." },
          { status: 400 }
        );
      }
      if (err.message === "USERNAME_TAKEN") {
        return NextResponse.json(
          { error: "This username is already taken. Please choose another." },
          { status: 409 }
        );
      }
      if (err.message === "NOT_FOUND") {
        return NextResponse.json({ error: "Account not found." }, { status: 404 });
      }
    }
    return NextResponse.json({ error: "Unable to update account settings." }, { status: 500 });
  }
}
