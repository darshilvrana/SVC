import { NextResponse } from "next/server";
import { requireApiUser } from "@/lib/auth/guards";
import { isParentLinkedToStudent } from "@/lib/db/stage3";
import {
  ALLOWED_MATERIAL_MIME_TYPES,
  createSignedUploadTarget,
  MAX_MATERIAL_BYTES,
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
 * Issues a short-lived direct-to-Supabase signed upload URL (bypasses Vercel 4.5 MB limit)
 * after enforcing server-side role, category, MIME type, and 15 MB size validation.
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
  const requestedStudentId = String(body.studentUserId ?? "").trim();

  if (!fileName || !VALID_CATEGORIES.has(category)) {
    return NextResponse.json({ error: "validationError" }, { status: 400 });
  }
  if (!Number.isFinite(fileSize) || fileSize <= 0 || fileSize > MAX_MATERIAL_BYTES) {
    return NextResponse.json({ error: "invalidFileSize" }, { status: 400 });
  }
  if (!ALLOWED_MATERIAL_MIME_TYPES.has(mimeType)) {
    return NextResponse.json({ error: "unsupportedFileType" }, { status: 400 });
  }

  if (auth.user.role === "STUDENT") {
    if (category === "ACADEMIC_DOC" || category === "ASSIGNMENT_ATTACHMENT") {
      return NextResponse.json({ error: "forbidden" }, { status: 403 });
    }
  } else if (auth.user.role === "PARENT") {
    if (
      !requestedStudentId ||
      !(await isParentLinkedToStudent(auth.user.id, requestedStudentId, true)) ||
      category === "ACADEMIC_DOC" ||
      category === "ASSIGNMENT_ATTACHMENT"
    ) {
      return NextResponse.json({ error: "forbidden" }, { status: 403 });
    }
  }

  const target = await createSignedUploadTarget(`documents/${category.toLowerCase()}`, fileName);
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
