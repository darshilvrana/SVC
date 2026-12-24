import { NextResponse } from "next/server";
import { requireApiStudent } from "@/lib/auth/guards";
import { getSql } from "@/lib/db";

export async function POST(
  _request: Request,
  context: { params: Promise<{ id: string }> }
) {
  const auth = await requireApiStudent();
  if (auth.error) return auth.error;

  const { id } = await context.params;
  const sql = getSql();

  await sql`
    INSERT INTO announcement_reads (announcement_id, user_id)
    VALUES (${id}, ${auth.user.id})
    ON CONFLICT (announcement_id, user_id) DO NOTHING
  `;

  return NextResponse.json({ ok: true });
}
