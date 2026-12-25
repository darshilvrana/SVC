import crypto from "node:crypto";
import { NextResponse } from "next/server";
import { requireApiUser } from "@/lib/auth/guards";
import { getSql, runInTransaction } from "@/lib/db";
import { writeAuditLog } from "@/lib/db/audit";
import {
  authorizeDocumentUpload,
  hasAllowedDocumentExtension,
  isExpectedUserDocumentStorageKey,
  VALID_DOCUMENT_CATEGORIES,
} from "@/lib/storage/document-auth";
import {
  ALLOWED_MATERIAL_MIME_TYPES,
  deleteMaterialFile,
  MAX_MATERIAL_BYTES,
  verifyUploadedObject,
} from "@/lib/storage/materials";

/**
 * Finalizes a direct-to-Supabase uploaded document.
 *
 * Strict ordering:
 * 1. Authenticate.
 * 2. Validate input (category, title, extension, MIME). Client fileSize is NOT trusted.
 * 3. Independently enforce role, ownership, and teacher/parent scope (zero deletion on failure).
 * 4. Validate server-generated, user-scoped storage path (prevents cross-user finalization).
 * 5. Reject already-finalized storage keys (one-time finalization, zero deletion).
 * 6. Verify actual object existence, authoritative byte size (<= 15 MB), and magic bytes.
 * 7. Write DB row + audit log atomically using the server-measured file size.
 * 8. Safely clean up ONLY this user's unfinalized invalid/failed object.
 */
export async function POST(request: Request) {
  const auth = await requireApiUser();
  if (auth.error) return auth.error;

  let body: {
    storageKey?: string;
    fileName?: string;
    mimeType?: string;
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
  const title = String(body.title ?? "").trim();
  const description = String(body.description ?? "").trim();
  const category = String(body.category ?? "").trim().toUpperCase();
  const courseId = typeof body.courseId === "string" ? body.courseId.trim() || null : null;
  const batchId = typeof body.batchId === "string" ? body.batchId.trim() || null : null;

  if (!storageKey || !fileName || !title || !VALID_DOCUMENT_CATEGORIES.has(category)) {
    return NextResponse.json({ error: "validationError" }, { status: 400 });
  }
  if (!hasAllowedDocumentExtension(fileName) || !ALLOWED_MATERIAL_MIME_TYPES.has(mimeType)) {
    return NextResponse.json({ error: "unsupportedFileType" }, { status: 400 });
  }

  // Independent authorization check BEFORE inspecting or deleting any storage object
  const authz = await authorizeDocumentUpload(auth.user, {
    category,
    studentUserId: typeof body.studentUserId === "string" ? body.studentUserId : null,
    courseId,
    batchId,
  });
  if (!authz.allowed) {
    return NextResponse.json({ error: authz.error }, { status: authz.status });
  }

  // Strict user-scoped storage path check prevents cross-user finalization / path traversal
  if (!isExpectedUserDocumentStorageKey(storageKey, category, auth.user.id)) {
    return NextResponse.json({ error: "forbidden" }, { status: 403 });
  }

  // One-time finalization guard: never overwrite or delete an already-finalized document
  const sql = getSql();
  const existing = await sql<{ id: string }[]>`
    SELECT id FROM documents WHERE storage_key = ${storageKey} LIMIT 1
  `;
  if (existing.length > 0) {
    return NextResponse.json({ error: "alreadyFinalized" }, { status: 409 });
  }

  // Inspect authoritative Supabase Storage metadata and header magic bytes
  const verification = await verifyUploadedObject(storageKey, mimeType);
  if (!verification.exists) {
    return NextResponse.json({ error: "uploadedObjectMissing" }, { status: 404 });
  }

  if (
    !Number.isFinite(verification.actualSize) ||
    verification.actualSize <= 0 ||
    verification.actualSize > MAX_MATERIAL_BYTES
  ) {
    await deleteMaterialFile(storageKey);
    return NextResponse.json({ error: "invalidFileSize" }, { status: 400 });
  }

  if (!verification.validSignature) {
    await deleteMaterialFile(storageKey);
    return NextResponse.json({ error: "invalidFileContent" }, { status: 400 });
  }

  const authoritativeSize = verification.actualSize;
  const id = crypto.randomUUID();

  try {
    await runInTransaction(async (tx) => {
      await tx`
        INSERT INTO documents (
          id, category, title, description, student_user_id, course_id, batch_id,
          file_name, storage_key, mime_type, file_size, uploaded_by, is_active
        ) VALUES (
          ${id}, ${category}, ${title}, ${description || null},
          ${authz.resolvedStudentUserId}, ${courseId}, ${batchId},
          ${fileName}, ${storageKey}, ${mimeType}, ${authoritativeSize}, ${auth.user.id}, TRUE
        )
      `;
      await writeAuditLog(tx, {
        actorUserId: auth.user.id,
        action: "DOCUMENT_UPLOADED_DIRECT",
        entityType: "DOCUMENT",
        entityId: id,
        newValue: {
          category,
          title,
          fileSize: authoritativeSize,
          studentUserId: authz.resolvedStudentUserId,
        },
      });
    });
  } catch (err) {
    const pgCode =
      typeof err === "object" && err && "code" in err
        ? String((err as { code?: unknown }).code)
        : "";
    if (pgCode === "23505") {
      return NextResponse.json({ error: "alreadyFinalized" }, { status: 409 });
    }
    await deleteMaterialFile(storageKey);
    return NextResponse.json({ error: "uploadFailed" }, { status: 500 });
  }

  return NextResponse.json(
    { ok: true, id, title, fileName, fileSize: authoritativeSize },
    { status: 201 }
  );
}
