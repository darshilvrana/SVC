import { NextResponse } from "next/server";
import { requireApiUser } from "@/lib/auth/guards";
import { getSql, runInTransaction } from "@/lib/db";
import { writeAuditLog } from "@/lib/db/audit";
import { isParentLinkedToStudent } from "@/lib/db/stage3";
import { getTeacherAssignments, matchesTeacherAssignment } from "@/lib/db/teachers";
import {
  createSignedMaterialUrl,
  deleteMaterialFile,
  isSupabaseObjectKey,
  readMaterialFile,
} from "@/lib/storage/materials";

interface DocRow {
  id: string;
  category: string;
  file_name: string;
  storage_key: string;
  mime_type: string;
  student_user_id: string | null;
  course_id: string | null;
  batch_id: string | null;
  uploaded_by: string | null;
  student_course_id: string | null;
  student_batch_id: string | null;
}

async function authorizeDoc(userId: string, role: string, doc: DocRow): Promise<boolean> {
  if (role === "OWNER" || role === "ADMIN") return true;
  if (doc.uploaded_by === userId) return true;
  if (role === "STUDENT") {
    if (doc.student_user_id === userId) return true;
    const sql = getSql();
    const sp = await sql<{ course_id: string | null; batch_id: string | null }[]>`
      SELECT course_id, batch_id FROM student_profiles WHERE user_id = ${userId} LIMIT 1
    `;
    const row = sp[0];
    if (
      row &&
      (doc.category === "ACADEMIC_DOC" || doc.category === "ASSIGNMENT_ATTACHMENT") &&
      doc.course_id === row.course_id &&
      (!doc.batch_id || doc.batch_id === row.batch_id)
    ) {
      return true;
    }
    return false;
  }
  if (role === "PARENT") {
    if (!doc.student_user_id) return false;
    return isParentLinkedToStudent(userId, doc.student_user_id, true);
  }
  if (role === "TEACHER") {
    const cId = doc.course_id || doc.student_course_id;
    const bId = doc.batch_id || doc.student_batch_id;
    if (!cId) return false;
    const teacherAssignments = await getTeacherAssignments(userId, true);
    return matchesTeacherAssignment(teacherAssignments, cId, bId);
  }
  return false;
}

export async function GET(
  _request: Request,
  context: { params: Promise<{ id: string }> }
) {
  const auth = await requireApiUser();
  if (auth.error) return auth.error;

  const { id } = await context.params;
  const sql = getSql();
  const rows = await sql<DocRow[]>`
    SELECT d.id, d.category, d.file_name, d.storage_key, d.mime_type,
           d.student_user_id, d.course_id, d.batch_id, d.uploaded_by,
           sp.course_id AS student_course_id, sp.batch_id AS student_batch_id
    FROM documents d
    LEFT JOIN student_profiles sp ON sp.user_id = d.student_user_id
    WHERE d.id = ${id} AND d.is_active = TRUE
    LIMIT 1
  `;
  const doc = rows[0];
  if (!doc) return NextResponse.json({ error: "notFound" }, { status: 404 });

  if (!(await authorizeDoc(auth.user.id, auth.user.role, doc))) {
    return NextResponse.json({ error: "forbidden" }, { status: 403 });
  }

  if (isSupabaseObjectKey(doc.storage_key)) {
    const signedUrl = await createSignedMaterialUrl(doc.storage_key, doc.file_name);
    if (!signedUrl) {
      return NextResponse.json({ error: "storageUnavailable" }, { status: 502 });
    }
    return NextResponse.redirect(signedUrl, {
      status: 302,
      headers: { "Cache-Control": "no-store" },
    });
  }

  const buffer = readMaterialFile(doc.storage_key);
  if (!buffer) return NextResponse.json({ error: "fileNotFound" }, { status: 404 });

  return new NextResponse(new Uint8Array(buffer), {
    status: 200,
    headers: {
      "Content-Type": doc.mime_type,
      "Content-Disposition": `attachment; filename="${doc.file_name.replace(/["\r\n]/g, "_")}"`,
      "Cache-Control": "no-store",
    },
  });
}

export async function DELETE(
  _request: Request,
  context: { params: Promise<{ id: string }> }
) {
  const auth = await requireApiUser();
  if (auth.error) return auth.error;

  const { id } = await context.params;
  const sql = getSql();
  const rows = await sql<DocRow[]>`
    SELECT d.id, d.category, d.file_name, d.storage_key, d.mime_type,
           d.student_user_id, d.course_id, d.batch_id, d.uploaded_by,
           NULL::text AS student_course_id, NULL::text AS student_batch_id
    FROM documents d
    WHERE d.id = ${id} AND d.is_active = TRUE
    LIMIT 1
  `;
  const doc = rows[0];
  if (!doc) return NextResponse.json({ error: "notFound" }, { status: 404 });

  const isAdmin = auth.user.role === "OWNER" || auth.user.role === "ADMIN";
  if (!isAdmin && doc.uploaded_by !== auth.user.id) {
    return NextResponse.json({ error: "forbidden" }, { status: 403 });
  }

  await runInTransaction(async (tx) => {
    await tx`UPDATE documents SET is_active = FALSE WHERE id = ${id}`;
    await writeAuditLog(tx, {
      actorUserId: auth.user.id,
      action: "DOCUMENT_DELETED",
      entityType: "DOCUMENT",
      entityId: id,
    });
  });

  await deleteMaterialFile(doc.storage_key);
  return NextResponse.json({ ok: true });
}
