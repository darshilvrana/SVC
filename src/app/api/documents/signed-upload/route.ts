import { NextResponse } from "next/server";
import { requireApiUser } from "@/lib/auth/guards";
import {
  authorizeDocumentUpload,
  buildUserScopedDocumentFolder,
  hasAllowedDocumentExtension,
  VALID_DOCUMENT_CATEGORIES,
} from "@/lib/storage/document-auth";
import {
  ALLOWED_MATERIAL_MIME_TYPES,
  createSignedUploadTarget,
  MAX_MATERIAL_BYTES,
} from "@/lib/storage/materials";

/**
 * Issues a short-lived direct-to-Supabase signed upload URL (bypasses Vercel 4.5 MB limit)
 * after enforcing server-side role, ownership, category, extension, MIME, and 15 MB checks.
 */
export async function POST(request: Request) {
  const auth = await requireApiUser();
  if (auth.error) return auth.error;

  let body: {
    fileName?: string;
    mimeType?: string;
    fileSize?: number;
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

  const fileName = String(body.fileName ?? "").trim();
  const mimeType = String(body.mimeType ?? "").trim();
  const fileSize = Number(body.fileSize ?? 0);
  const category = String(body.category ?? "").trim().toUpperCase();

  if (!fileName || !VALID_DOCUMENT_CATEGORIES.has(category)) {
    return NextResponse.json({ error: "validationError" }, { status: 400 });
  }
  if (!hasAllowedDocumentExtension(fileName)) {
    return NextResponse.json({ error: "unsupportedFileType" }, { status: 400 });
  }
  if (!Number.isFinite(fileSize) || fileSize <= 0 || fileSize > MAX_MATERIAL_BYTES) {
    return NextResponse.json({ error: "invalidFileSize" }, { status: 400 });
  }
  if (!ALLOWED_MATERIAL_MIME_TYPES.has(mimeType)) {
    return NextResponse.json({ error: "unsupportedFileType" }, { status: 400 });
  }

  const authz = await authorizeDocumentUpload(auth.user, {
    category,
    studentUserId: typeof body.studentUserId === "string" ? body.studentUserId : null,
    courseId: typeof body.courseId === "string" ? body.courseId : null,
    batchId: typeof body.batchId === "string" ? body.batchId : null,
  });
  if (!authz.allowed) {
    return NextResponse.json({ error: authz.error }, { status: authz.status });
  }

  const folder = buildUserScopedDocumentFolder(category, auth.user.id);
  const target = await createSignedUploadTarget(folder, fileName);
  if (!target) {
    return NextResponse.json({ error: "directUploadUnavailable" }, { status: 503 });
  }

  return NextResponse.json({
    ok: true,
    storageKey: target.storageKey,
    signedUrl: target.signedUrl,
    token: target.token,
  });
}
