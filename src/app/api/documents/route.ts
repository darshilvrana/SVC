import crypto from "node:crypto";
import { NextResponse } from "next/server";
import { requireApiUser } from "@/lib/auth/guards";
import { runInTransaction } from "@/lib/db";
import { writeAuditLog } from "@/lib/db/audit";
import { isParentLinkedToStudent, listDocumentsForUser } from "@/lib/db/stage3";
import {
  ALLOWED_MATERIAL_MIME_TYPES,
  deleteMaterialFile,
  MAX_MATERIAL_BYTES,
  saveScopedFile,
  verifyFileSignature,
} from "@/lib/storage/materials";

const VALID_CATEGORIES = new Set([
  "STUDENT_DOC",
  "PARENT_DOC",
  "ASSIGNMENT_ATTACHMENT",
  "SUBMISSION_ATTACHMENT",
  "LEAVE_DOC",
  "ACADEMIC_DOC",
]);

export async function GET() {
  const auth = await requireApiUser();
  if (auth.error) return auth.error;
  const items = await listDocumentsForUser(auth.user);
  return NextResponse.json({ items });
}

export async function POST(request: Request) {
  const auth = await requireApiUser();
  if (auth.error) return auth.error;

  const formData = await request.formData();
  const file = formData.get("file");
  const title = String(formData.get("title") ?? "").trim();
  const description = String(formData.get("description") ?? "").trim();
  const category = String(formData.get("category") ?? "").trim().toUpperCase();
  const rawStudentId = String(formData.get("studentUserId") ?? "").trim();
  const courseId = String(formData.get("courseId") ?? "").trim() || null;
  const batchId = String(formData.get("batchId") ?? "").trim() || null;

  if (!file || !(file instanceof File) || !title || !VALID_CATEGORIES.has(category)) {
    return NextResponse.json({ error: "validationError" }, { status: 400 });
  }

  if (file.size <= 0 || file.size > MAX_MATERIAL_BYTES) {
    return NextResponse.json({ error: "invalidFileSize" }, { status: 400 });
  }

  if (!ALLOWED_MATERIAL_MIME_TYPES.has(file.type)) {
    return NextResponse.json({ error: "unsupportedFileType" }, { status: 400 });
  }

  let studentUserId: string | null = rawStudentId || null;
  if (auth.user.role === "STUDENT") {
    studentUserId = auth.user.id;
    if (category === "ACADEMIC_DOC" || category === "ASSIGNMENT_ATTACHMENT") {
      return NextResponse.json({ error: "forbidden" }, { status: 403 });
    }
  } else if (auth.user.role === "PARENT") {
    if (!studentUserId || !(await isParentLinkedToStudent(auth.user.id, studentUserId, true))) {
      return NextResponse.json({ error: "forbidden" }, { status: 403 });
    }
    if (category === "ACADEMIC_DOC" || category === "ASSIGNMENT_ATTACHMENT") {
      return NextResponse.json({ error: "forbidden" }, { status: 403 });
    }
  }

  const buffer = Buffer.from(await file.arrayBuffer());
  if (!verifyFileSignature(buffer, file.type)) {
    return NextResponse.json({ error: "invalidFileContent" }, { status: 400 });
  }

  const storageKey = await saveScopedFile(`documents/${category.toLowerCase()}`, file.name, buffer, file.type);
  const id = crypto.randomUUID();

  try {
    await runInTransaction(async (tx) => {
      await tx`
        INSERT INTO documents (
          id, category, title, description, student_user_id, course_id, batch_id,
          file_name, storage_key, mime_type, file_size, uploaded_by, is_active
        ) VALUES (
          ${id}, ${category}, ${title}, ${description || null},
          ${studentUserId}, ${courseId}, ${batchId},
          ${file.name}, ${storageKey}, ${file.type}, ${file.size}, ${auth.user.id}, TRUE
        )
      `;
      await writeAuditLog(tx, {
        actorUserId: auth.user.id,
        action: "DOCUMENT_UPLOADED",
        entityType: "DOCUMENT",
        entityId: id,
        newValue: { category, title, fileSize: file.size, studentUserId },
      });
    });
  } catch {
    await deleteMaterialFile(storageKey);
    return NextResponse.json({ error: "uploadFailed" }, { status: 500 });
  }

  return NextResponse.json({ ok: true, id, title, fileName: file.name }, { status: 201 });
}
