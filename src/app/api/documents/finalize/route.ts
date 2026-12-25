import crypto from "node:crypto";
import { NextResponse } from "next/server";
import { requireApiUser } from "@/lib/auth/guards";
import { runInTransaction } from "@/lib/db";
import { writeAuditLog } from "@/lib/db/audit";
import { isParentLinkedToStudent } from "@/lib/db/stage3";
import {
  ALLOWED_MATERIAL_MIME_TYPES,
  deleteMaterialFile,
  isSupabaseObjectKey,
  MAX_MATERIAL_BYTES,
  verifyUploadedObject,
} from "@/lib/storage/materials";

const VALID_CATEGORIES = new Set([
  "STUDENT_DOC",
  "PARENT_DOC",
  "ASSIGNMENT_ATTACHMENT",
  "SUBMISSION_ATTACHMENT",
  "LEAVE_DOC",
  "ACADEMIC_DOC",
]);

/**
 * Verifies a direct-to-Supabase uploaded object (existence + magic-byte signature)
 * before writing the database row. Deletes spoofed/failed objects safely.
 */
export async function POST(request: Request) {
  const auth = await requireApiUser();
  if (auth.error) return auth.error;

  let body: {
    storageKey?: string;
    fileName?: string;
    mimeType?: string;
    fileSize?: number;
    title?: string;
    description?: string;
    category?: string;
    studentUserId?: string;
    courseId?: string;
    batchId?: string;
  };
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ error: "invalidRequest" }, { status: 400 });
  }

  const storageKey = String(body.storageKey ?? "").trim();
  const fileName = String(body.fileName ?? "").trim();
  const mimeType = String(body.mimeType ?? "").trim();
  const fileSize = Number(body.fileSize ?? 0);
  const title = String(body.title ?? "").trim();
  const description = String(body.description ?? "").trim();
  const category = String(body.category ?? "").trim().toUpperCase();
  const expectedPrefix = `supabase:documents/${category.toLowerCase()}/`;

  if (
    !storageKey ||
    !isSupabaseObjectKey(storageKey) ||
    !storageKey.startsWith(expectedPrefix) ||
    storageKey.includes("..") ||
    !fileName ||
    !title ||
    !VALID_CATEGORIES.has(category)
  ) {
    return NextResponse.json({ error: "validationError" }, { status: 400 });
  }

  if (!Number.isFinite(fileSize) || fileSize <= 0 || fileSize > MAX_MATERIAL_BYTES) {
    return NextResponse.json({ error: "invalidFileSize" }, { status: 400 });
  }
  if (!ALLOWED_MATERIAL_MIME_TYPES.has(mimeType)) {
    return NextResponse.json({ error: "unsupportedFileType" }, { status: 400 });
  }

  let studentUserId: string | null = String(body.studentUserId ?? "").trim() || null;
  if (auth.user.role === "STUDENT") {
    studentUserId = auth.user.id;
    if (category === "ACADEMIC_DOC" || category === "ASSIGNMENT_ATTACHMENT") {
      await deleteMaterialFile(storageKey);
      return NextResponse.json({ error: "forbidden" }, { status: 403 });
    }
  } else if (auth.user.role === "PARENT") {
    if (!studentUserId || !(await isParentLinkedToStudent(auth.user.id, studentUserId, true))) {
      await deleteMaterialFile(storageKey);
      return NextResponse.json({ error: "forbidden" }, { status: 403 });
    }
  }

  const verification = await verifyUploadedObject(storageKey, mimeType);
  if (!verification.exists) {
    return NextResponse.json({ error: "uploadedObjectMissing" }, { status: 404 });
  }
  if (!verification.validSignature) {
    await deleteMaterialFile(storageKey);
    return NextResponse.json({ error: "invalidFileContent" }, { status: 400 });
  }

  const id = crypto.randomUUID();
  try {
    await runInTransaction(async (tx) => {
      await tx`
        INSERT INTO documents (
          id, category, title, description, student_user_id, course_id, batch_id,
          file_name, storage_key, mime_type, file_size, uploaded_by, is_active
        ) VALUES (
          ${id}, ${category}, ${title}, ${description || null},
          ${studentUserId}, ${body.courseId || null}, ${body.batchId || null},
          ${fileName}, ${storageKey}, ${mimeType}, ${fileSize}, ${auth.user.id}, TRUE
        )
      `;
      await writeAuditLog(tx, {
        actorUserId: auth.user.id,
        action: "DOCUMENT_UPLOADED_DIRECT",
        entityType: "DOCUMENT",
        entityId: id,
        newValue: { category, title, fileSize, studentUserId },
      });
    });
  } catch {
    await deleteMaterialFile(storageKey);
    return NextResponse.json({ error: "uploadFailed" }, { status: 500 });
  }

  return NextResponse.json({ ok: true, id, title, fileName }, { status: 201 });
}
