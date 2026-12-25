import path from "node:path";
import { isParentLinkedToStudent } from "@/lib/db/stage3";
import {
  getTeacherAssignments,
  getTeacherAuthorizedStudents,
  matchesTeacherAssignment,
} from "@/lib/db/teachers";
import { isSupabaseObjectKey } from "@/lib/storage/materials";
import type { SessionUser } from "@/lib/types";

export const VALID_DOCUMENT_CATEGORIES = new Set([
  "STUDENT_DOC",
  "PARENT_DOC",
  "ASSIGNMENT_ATTACHMENT",
  "SUBMISSION_ATTACHMENT",
  "LEAVE_DOC",
  "ACADEMIC_DOC",
]);

export const RESTRICTED_UPLOAD_CATEGORIES = new Set([
  "ACADEMIC_DOC",
  "ASSIGNMENT_ATTACHMENT",
]);

export const ALLOWED_DOCUMENT_EXTENSIONS = new Set([
  ".pdf",
  ".png",
  ".jpg",
  ".jpeg",
  ".webp",
  ".txt",
  ".docx",
  ".pptx",
  ".xlsx",
]);

export function hasAllowedDocumentExtension(fileName: string): boolean {
  const ext = path.extname(path.basename(fileName)).toLowerCase();
  return ALLOWED_DOCUMENT_EXTENSIONS.has(ext);
}

export function sanitizePathSegment(value: string): string {
  return value.replace(/[^a-zA-Z0-9_-]/g, "").toLowerCase();
}

export function buildUserScopedDocumentFolder(category: string, userId: string): string {
  const safeCat = sanitizePathSegment(category);
  const safeUser = sanitizePathSegment(userId);
  return `documents/${safeCat}/${safeUser}`;
}

export function isExpectedUserDocumentStorageKey(
  storageKey: string,
  category: string,
  userId: string
): boolean {
  if (!storageKey || !isSupabaseObjectKey(storageKey)) return false;
  if (storageKey.includes("..") || storageKey.includes("\\") || storageKey.includes("\0")) {
    return false;
  }
  const safePrefix = `supabase:${buildUserScopedDocumentFolder(category, userId)}/`;
  if (!storageKey.startsWith(safePrefix)) return false;
  const ext = path.extname(storageKey).toLowerCase();
  return ALLOWED_DOCUMENT_EXTENSIONS.has(ext);
}

export type DocumentUploadAuthResult =
  | {
      allowed: true;
      resolvedStudentUserId: string | null;
    }
  | {
      allowed: false;
      status: 400 | 403;
      error: string;
    };

/**
 * Shared server-side authorization rules for both direct signed-upload URL
 * issuance and upload finalization. Deny-by-default for unknown roles/categories.
 */
export async function authorizeDocumentUpload(
  user: SessionUser,
  input: {
    category: string;
    studentUserId?: string | null;
    courseId?: string | null;
    batchId?: string | null;
  }
): Promise<DocumentUploadAuthResult> {
  const category = input.category.trim().toUpperCase();
  const requestedStudentId = input.studentUserId?.trim() || null;
  const courseId = input.courseId?.trim() || null;
  const batchId = input.batchId?.trim() || null;

  if (!VALID_DOCUMENT_CATEGORIES.has(category)) {
    return { allowed: false, status: 400, error: "validationError" };
  }

  if (user.role === "OWNER" || user.role === "ADMIN") {
    return { allowed: true, resolvedStudentUserId: requestedStudentId };
  }

  if (user.role === "STUDENT") {
    if (RESTRICTED_UPLOAD_CATEGORIES.has(category)) {
      return { allowed: false, status: 403, error: "forbidden" };
    }
    if (requestedStudentId && requestedStudentId !== user.id) {
      return { allowed: false, status: 403, error: "forbidden" };
    }
    return { allowed: true, resolvedStudentUserId: user.id };
  }

  if (user.role === "PARENT") {
    if (RESTRICTED_UPLOAD_CATEGORIES.has(category) || !requestedStudentId) {
      return { allowed: false, status: 403, error: "forbidden" };
    }
    const linked = await isParentLinkedToStudent(user.id, requestedStudentId, true);
    if (!linked) {
      return { allowed: false, status: 403, error: "forbidden" };
    }
    return { allowed: true, resolvedStudentUserId: requestedStudentId };
  }

  if (user.role === "TEACHER") {
    if (courseId) {
      const assignments = await getTeacherAssignments(user.id, true);
      if (!matchesTeacherAssignment(assignments, courseId, batchId)) {
        return { allowed: false, status: 403, error: "forbidden" };
      }
    }
    if (requestedStudentId) {
      const { students } = await getTeacherAuthorizedStudents(user.id, {});
      if (!students.some((s) => s.id === requestedStudentId)) {
        return { allowed: false, status: 403, error: "forbidden" };
      }
    }
    return { allowed: true, resolvedStudentUserId: requestedStudentId };
  }

  return { allowed: false, status: 403, error: "forbidden" };
}
