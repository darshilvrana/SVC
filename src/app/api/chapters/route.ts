import crypto from "node:crypto";
import { NextResponse } from "next/server";
import { requireApiUser } from "@/lib/auth/guards";
import { getSql, runInTransaction } from "@/lib/db";
import { listChaptersForUser } from "@/lib/db/phase5b";
import { getTeacherAssignments, matchesTeacherAssignment } from "@/lib/db/teachers";
import { createChapterSchema, updateChapterProgressSchema } from "@/lib/validation-5b";

export async function GET() {
  const auth = await requireApiUser();
  if (auth.error) return auth.error;
  const items = await listChaptersForUser(auth.user);
  return NextResponse.json({ items });
}

export async function POST(request: Request) {
  const auth = await requireApiUser();
  if (auth.error) return auth.error;

  const isAdmin = auth.user.role === "OWNER" || auth.user.role === "ADMIN";
  const isTeacher = auth.user.role === "TEACHER";
  if (!isAdmin && !isTeacher) return NextResponse.json({ error: "forbidden" }, { status: 403 });

  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ error: "invalidRequest" }, { status: 400 });
  }
  const parsed = createChapterSchema.safeParse(body);
  if (!parsed.success) return NextResponse.json({ error: "validationError" }, { status: 400 });

  const d = parsed.data;
  if (isTeacher) {
    const assignments = await getTeacherAssignments(auth.user.id, true);
    if (!matchesTeacherAssignment(assignments, d.courseId, null)) {
      return NextResponse.json({ error: "forbidden" }, { status: 403 });
    }
  }

  const id = crypto.randomUUID();
  const sql = getSql();
  await sql`
    INSERT INTO chapters (id, course_id, subject_id, title, description, sort_order, created_by)
    VALUES (${id}, ${d.courseId}, ${d.subjectId}, ${d.title}, ${d.description || null}, ${d.sortOrder}, ${auth.user.id})
  `;
  return NextResponse.json({ ok: true, id }, { status: 201 });
}

export async function PATCH(request: Request) {
  const auth = await requireApiUser();
  if (auth.error) return auth.error;

  const isAdmin = auth.user.role === "OWNER" || auth.user.role === "ADMIN";
  const isTeacher = auth.user.role === "TEACHER";
  if (!isAdmin && !isTeacher) return NextResponse.json({ error: "forbidden" }, { status: 403 });

  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ error: "invalidRequest" }, { status: 400 });
  }
  const parsed = updateChapterProgressSchema.safeParse(body);
  if (!parsed.success) return NextResponse.json({ error: "validationError" }, { status: 400 });

  const d = parsed.data;
  const sql = getSql();
  const chRows = await sql<{ id: string; course_id: string }[]>`
    SELECT id, course_id FROM chapters WHERE id = ${d.chapterId} LIMIT 1
  `;
  if (!chRows[0]) return NextResponse.json({ error: "notFound" }, { status: 404 });

  if (isTeacher) {
    const assignments = await getTeacherAssignments(auth.user.id, true);
    if (!matchesTeacherAssignment(assignments, chRows[0].course_id, d.batchId || null)) {
      return NextResponse.json({ error: "forbidden" }, { status: 403 });
    }
  }

  await runInTransaction(async (tx) => {
    const existing = await tx<{ id: string }[]>`
      SELECT id FROM chapter_progress
      WHERE chapter_id = ${d.chapterId} AND COALESCE(batch_id, '') = ${d.batchId || ""}
      LIMIT 1
    `;
    const completedAt = d.status === "COMPLETED" ? new Date().toISOString() : null;
    if (existing[0]) {
      await tx`
        UPDATE chapter_progress
        SET status = ${d.status}, notes = ${d.notes || null}, completed_at = ${completedAt},
            updated_by = ${auth.user.id}, updated_at = NOW()
        WHERE id = ${existing[0].id}
      `;
    } else {
      await tx`
        INSERT INTO chapter_progress (id, chapter_id, batch_id, status, notes, completed_at, updated_by)
        VALUES (${crypto.randomUUID()}, ${d.chapterId}, ${d.batchId || null}, ${d.status}, ${d.notes || null}, ${completedAt}, ${auth.user.id})
      `;
    }
  });

  return NextResponse.json({ ok: true });
}
