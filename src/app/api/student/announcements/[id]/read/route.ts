import { NextResponse } from "next/server";
import { requireApiStudent } from "@/lib/auth/guards";
import { getDb } from "@/lib/db";

export async function POST(
  _request: Request,
  context: { params: Promise<{ id: string }> }
) {
  const auth = await requireApiStudent();
  if (auth.error) return auth.error;

  const { id } = await context.params;
  const db = getDb();

  db.prepare(
    `INSERT OR IGNORE INTO announcement_reads (announcement_id, user_id)
     VALUES (?, ?)`
  ).run(id, auth.user.id);

  return NextResponse.json({ ok: true });
}
