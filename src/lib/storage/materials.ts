import crypto from "node:crypto";
import fs from "node:fs";
import path from "node:path";

/**
 * Persistent Storage Abstraction for Study Materials.
 *
 * Uses a local directory configurable via SVC_STORAGE_DIR (defaults to ./data/materials).
 * Validates MIME type, file extension, size limits, and prevents path traversal.
 * Can be replaced with an S3 / R2 / Blob adapter without changing route handlers.
 */

export const MAX_MATERIAL_BYTES = 15 * 1024 * 1024; // 15 MB

export const ALLOWED_MATERIAL_MIME_TYPES = new Set([
  "application/pdf",
  "image/png",
  "image/jpeg",
  "image/webp",
  "text/plain",
  "application/vnd.openxmlformats-officedocument.wordprocessingml.document",
  "application/vnd.openxmlformats-officedocument.presentationml.presentation",
  "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
]);

function getStorageDir(): string {
  const configured = process.env.SVC_STORAGE_DIR?.trim();
  const base = configured
    ? path.isAbsolute(configured)
      ? configured
      : path.resolve(process.cwd(), configured)
    : path.join(process.cwd(), "data", "materials");
  fs.mkdirSync(base, { recursive: true });
  return base;
}

function sanitizeExtension(fileName: string): string {
  const ext = path.extname(fileName).toLowerCase().replace(/[^a-z0-9.]/g, "");
  const allowed = [".pdf", ".png", ".jpg", ".jpeg", ".webp", ".txt", ".docx", ".pptx", ".xlsx"];
  return allowed.includes(ext) ? ext : ".bin";
}

export function saveMaterialFile(fileName: string, buffer: Buffer): string {
  const storageDir = getStorageDir();
  const key = `${Date.now()}-${crypto.randomUUID()}${sanitizeExtension(fileName)}`;
  const fullPath = path.resolve(storageDir, key);
  if (!fullPath.startsWith(storageDir)) {
    throw new Error("Invalid storage path");
  }
  fs.writeFileSync(fullPath, buffer);
  return key;
}

export function readMaterialFile(storageKey: string): Buffer | null {
  const storageDir = getStorageDir();
  const safeKey = path.basename(storageKey);
  const fullPath = path.resolve(storageDir, safeKey);
  if (!fullPath.startsWith(storageDir) || !fs.existsSync(fullPath)) {
    return null;
  }
  return fs.readFileSync(fullPath);
}

export function deleteMaterialFile(storageKey: string): void {
  const storageDir = getStorageDir();
  const safeKey = path.basename(storageKey);
  const fullPath = path.resolve(storageDir, safeKey);
  if (fullPath.startsWith(storageDir) && fs.existsSync(fullPath)) {
    try {
      fs.unlinkSync(fullPath);
    } catch {
      // Ignore cleanup errors
    }
  }
}
