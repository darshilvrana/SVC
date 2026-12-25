import crypto from "node:crypto";
import fs from "node:fs";
import path from "node:path";
import { createClient, type SupabaseClient } from "@supabase/supabase-js";

/**
 * Private Study Materials Storage Abstraction.
 *
 * Uses Supabase Private Storage (`svc-study-materials`) when SUPABASE_URL and
 * SUPABASE_SERVICE_ROLE_KEY are configured (SERVER-ONLY — never imported in client code).
 * Gracefully falls back to local disk (./data/materials) during offline/unconfigured dev.
 */

export const MAX_MATERIAL_BYTES = 15 * 1024 * 1024; // 15 MB
export const DEFAULT_BUCKET = "svc-study-materials";
const SUPABASE_PREFIX = "supabase:";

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

const ALLOWED_EXTENSIONS = new Set([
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

function getBucketName(): string {
  return process.env.SUPABASE_STORAGE_BUCKET?.trim() || DEFAULT_BUCKET;
}

function getSignedUrlTtl(): number {
  const parsed = Number.parseInt(process.env.SUPABASE_SIGNED_URL_TTL ?? "60", 10);
  if (Number.isNaN(parsed) || parsed < 15) return 60;
  return Math.min(parsed, 300); // cap at 5 minutes
}

export function isSupabaseStorageConfigured(): boolean {
  return Boolean(
    process.env.SUPABASE_URL?.trim() && process.env.SUPABASE_SERVICE_ROLE_KEY?.trim()
  );
}

const globalForStorage = globalThis as typeof globalThis & {
  __svcSupabaseAdmin?: SupabaseClient;
};

function getSupabaseAdmin(): SupabaseClient {
  if (globalForStorage.__svcSupabaseAdmin) return globalForStorage.__svcSupabaseAdmin;
  const url = process.env.SUPABASE_URL?.trim();
  const key = process.env.SUPABASE_SERVICE_ROLE_KEY?.trim();
  if (!url || !key) {
    throw new Error("Supabase Storage credentials are not configured.");
  }
  const client = createClient(url, key, {
    auth: { autoRefreshToken: false, persistSession: false },
  });
  globalForStorage.__svcSupabaseAdmin = client;
  return client;
}

function getLocalStorageDir(): string {
  const configured = process.env.SVC_STORAGE_DIR?.trim();
  const base = configured
    ? path.isAbsolute(configured)
      ? configured
      : path.resolve(process.cwd(), configured)
    : path.join(process.cwd(), "data", "materials");
  fs.mkdirSync(base, { recursive: true });
  return base;
}

export function sanitizeExtension(fileName: string): string {
  const ext = path.extname(path.basename(fileName)).toLowerCase().replace(/[^a-z0-9.]/g, "");
  return ALLOWED_EXTENSIONS.has(ext) ? ext : ".bin";
}

/**
 * Basic magic-byte content verification to reject disguised executables/HTML.
 */
export function verifyFileSignature(buffer: Buffer, mimeType: string): boolean {
  if (buffer.length < 4) return mimeType === "text/plain";
  const b0 = buffer[0];
  const b1 = buffer[1];
  const b2 = buffer[2];
  const b3 = buffer[3];

  if (mimeType === "application/pdf") {
    return b0 === 0x25 && b1 === 0x50 && b2 === 0x44 && b3 === 0x46; // %PDF
  }
  if (mimeType === "image/png") {
    return b0 === 0x89 && b1 === 0x50 && b2 === 0x4e && b3 === 0x47;
  }
  if (mimeType === "image/jpeg") {
    return b0 === 0xff && b1 === 0xd8 && b2 === 0xff;
  }
  if (mimeType === "image/webp") {
    return (
      buffer.length >= 12 &&
      buffer.subarray(0, 4).toString("ascii") === "RIFF" &&
      buffer.subarray(8, 12).toString("ascii") === "WEBP"
    );
  }
  if (
    mimeType === "application/vnd.openxmlformats-officedocument.wordprocessingml.document" ||
    mimeType === "application/vnd.openxmlformats-officedocument.presentationml.presentation" ||
    mimeType === "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet"
  ) {
    // OOXML files are ZIP archives starting with PK\x03\x04
    return b0 === 0x50 && b1 === 0x4b && b2 === 0x03 && b3 === 0x04;
  }
  if (mimeType === "text/plain") {
    // Reject obvious binary NUL bytes
    return !buffer.subarray(0, Math.min(buffer.length, 512)).includes(0x00);
  }
  return false;
}

export function buildSafeObjectPath(fileName: string, folder = "materials"): string {
  const safeFolder =
    folder
      .split("/")
      .map((seg) => seg.replace(/[^a-z0-9_-]/gi, "").toLowerCase())
      .filter(Boolean)
      .join("/") || "materials";
  const now = new Date();
  const yyyy = now.getUTCFullYear();
  const mm = String(now.getUTCMonth() + 1).padStart(2, "0");
  return `${safeFolder}/${yyyy}/${mm}/${crypto.randomUUID()}${sanitizeExtension(fileName)}`;
}

export async function saveScopedFile(
  folder: string,
  fileName: string,
  buffer: Buffer,
  mimeType: string
): Promise<string> {
  if (isSupabaseStorageConfigured()) {
    const objectPath = buildSafeObjectPath(fileName, folder);
    const supabase = getSupabaseAdmin();
    const { error } = await supabase.storage
      .from(getBucketName())
      .upload(objectPath, buffer, {
        contentType: mimeType,
        upsert: false,
      });
    if (error) {
      throw new Error(`Supabase upload failed: ${error.message}`);
    }
    return `${SUPABASE_PREFIX}${objectPath}`;
  }

  const storageDir = getLocalStorageDir();
  const key = `${Date.now()}-${crypto.randomUUID()}${sanitizeExtension(fileName)}`;
  const fullPath = path.resolve(storageDir, key);
  if (!fullPath.startsWith(storageDir)) {
    throw new Error("Invalid storage path");
  }
  fs.writeFileSync(fullPath, buffer);
  return key;
}

export function isSupabaseObjectKey(storageKey: string): boolean {
  return storageKey.startsWith(SUPABASE_PREFIX);
}

export async function saveMaterialFile(
  fileName: string,
  buffer: Buffer,
  mimeType: string
): Promise<string> {
  if (isSupabaseStorageConfigured()) {
    const objectPath = buildSafeObjectPath(fileName);
    const supabase = getSupabaseAdmin();
    const { error } = await supabase.storage
      .from(getBucketName())
      .upload(objectPath, buffer, {
        contentType: mimeType,
        upsert: false,
      });
    if (error) {
      throw new Error(`Supabase upload failed: ${error.message}`);
    }
    return `${SUPABASE_PREFIX}${objectPath}`;
  }

  // Local dev fallback (never deletes existing files)
  const storageDir = getLocalStorageDir();
  const key = `${Date.now()}-${crypto.randomUUID()}${sanitizeExtension(fileName)}`;
  const fullPath = path.resolve(storageDir, key);
  if (!fullPath.startsWith(storageDir)) {
    throw new Error("Invalid storage path");
  }
  fs.writeFileSync(fullPath, buffer);
  return key;
}

export async function createSignedMaterialUrl(
  storageKey: string,
  downloadFileName: string
): Promise<string | null> {
  if (!isSupabaseObjectKey(storageKey) || !isSupabaseStorageConfigured()) {
    return null;
  }
  const objectPath = storageKey.slice(SUPABASE_PREFIX.length);
  const supabase = getSupabaseAdmin();
  const safeName = downloadFileName.replace(/["\r\n]/g, "_");
  const { data, error } = await supabase.storage
    .from(getBucketName())
    .createSignedUrl(objectPath, getSignedUrlTtl(), { download: safeName });

  if (error || !data?.signedUrl) {
    return null;
  }
  return data.signedUrl;
}

export function readMaterialFile(storageKey: string): Buffer | null {
  if (isSupabaseObjectKey(storageKey)) return null;
  const storageDir = getLocalStorageDir();
  const safeKey = path.basename(storageKey);
  const fullPath = path.resolve(storageDir, safeKey);
  if (!fullPath.startsWith(storageDir) || !fs.existsSync(fullPath)) {
    return null;
  }
  return fs.readFileSync(fullPath);
}

export async function deleteMaterialFile(storageKey: string): Promise<void> {
  if (isSupabaseObjectKey(storageKey)) {
    if (!isSupabaseStorageConfigured()) return;
    const objectPath = storageKey.slice(SUPABASE_PREFIX.length);
    const supabase = getSupabaseAdmin();
    await supabase.storage.from(getBucketName()).remove([objectPath]);
    return;
  }

  const storageDir = getLocalStorageDir();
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

/**
 * Generates a short-lived direct-to-Supabase signed upload URL so files up to 15 MB
 * bypass Vercel's 4.5 MB serverless request body limit without exposing service keys.
 */
export async function createSignedUploadTarget(
  folder: string,
  fileName: string
): Promise<{ storageKey: string; signedUrl: string; token: string } | null> {
  if (!isSupabaseStorageConfigured()) return null;
  const objectPath = buildSafeObjectPath(fileName, folder);
  const supabase = getSupabaseAdmin();
  const { data, error } = await supabase.storage
    .from(getBucketName())
    .createSignedUploadUrl(objectPath, { upsert: false });

  if (error || !data?.signedUrl || !data?.token) {
    return null;
  }
  return {
    storageKey: `${SUPABASE_PREFIX}${objectPath}`,
    signedUrl: data.signedUrl,
    token: data.token,
  };
}

/**
 * Verifies an uploaded object against authoritative Supabase Storage metadata:
 * existence, actual stored byte size (never trusting client-supplied fileSize),
 * and magic-byte header signature.
 */
export async function verifyUploadedObject(
  storageKey: string,
  mimeType: string
): Promise<{ exists: boolean; actualSize: number; validSignature: boolean }> {
  if (!isSupabaseObjectKey(storageKey) || !isSupabaseStorageConfigured()) {
    return { exists: false, actualSize: 0, validSignature: false };
  }
  const objectPath = storageKey.slice(SUPABASE_PREFIX.length);
  if (!objectPath || objectPath.includes("..") || objectPath.includes("\\")) {
    return { exists: false, actualSize: 0, validSignature: false };
  }

  const supabase = getSupabaseAdmin();
  const bucket = supabase.storage.from(getBucketName());

  const dir = path.posix.dirname(objectPath);
  const fileName = path.posix.basename(objectPath);
  let metadataSize: number | null = null;
  if (dir && dir !== "." && fileName) {
    const { data: listed } = await bucket.list(dir, { limit: 100, search: fileName });
    const entry = listed?.find((item) => item.name === fileName);
    const rawSize = entry?.metadata && typeof entry.metadata.size === "number" ? entry.metadata.size : null;
    if (rawSize !== null && Number.isFinite(rawSize)) {
      metadataSize = rawSize;
    }
  }

  const { data, error } = await bucket.download(objectPath);
  if (error || !data) {
    return { exists: false, actualSize: 0, validSignature: false };
  }

  const actualSize = metadataSize !== null ? metadataSize : data.size;
  const slice = data.slice(0, 512);
  const buffer = Buffer.from(await slice.arrayBuffer());
  return {
    exists: true,
    actualSize,
    validSignature: verifyFileSignature(buffer, mimeType),
  };
}
