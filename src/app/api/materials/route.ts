import crypto from "node:crypto";
import { NextResponse } from "next/server";
import { requireApiAdmin, requireApiUser } from "@/lib/auth/guards";
import { getDb, runInTransaction } from "@/lib/db";
import { writeAuditLog } from "@/lib/db/audit";
import {
  ALLOWED_MATERIAL_MIME_TYPES,
  MAX_MATERIAL_BYTES,
  saveMaterialFile,
} from "@/lib/storage/materials";

export async function GET(request: Request) {
  const auth = await requireApiUser();
  if (auth.error) return auth.error;

  const { searchParams } = new URL(request.url);
  const subjectId = (searchParams.get("subjectId") ?? "").trim();

  const db = getDb();
  if (auth.user.role === "ADMIN") {
    const rows = db
      .prepare(
        `SELECT m.id, m.title_en, m.title_gu, m.title_hi, m.description_en,
                m.category_id, m.course_id, m.subject_id, m.batch_id,
                m.file_name, m.mime_type, m.file_size, m.is_published, m.created_at,
                c.name_en as course_name, s.name_en as subject_name, u.full_name as uploaded_by_name
         FROM study_materials m
         LEFT JOIN courses c ON c.id = m.course_id
         LEFT JOIN subjects s ON s.id = m.subject_id
         LEFT JOIN users u ON u.id = m.uploaded_by
         ${subjectId ? "WHERE m.subject_id = ?" : ""}
         ORDER BY m.created_at DESC`
      )
      .all(...(subjectId ? [subjectId] : []));
    return NextResponse.json({ items: rows });
  }

  // Student-scoped view: only published materials targeting them or unassigned/global
  const rows = db
    .prepare(
      `SELECT m.id, m.title_en, m.title_gu, m.title_hi, m.description_en,
              m.course_id, m.subject_id, m.file_name, m.mime_type, m.file_size, m.created_at,
              c.name_en as course_name, s.name_en as subject_name
       FROM study_materials m
       LEFT JOIN courses c ON c.id = m.course_id
       LEFT JOIN subjects s ON s.id = m.subject_id
       WHERE m.is_published = 1
         AND (m.category_id IS NULL OR m.category_id = ?)
         AND (m.course_id IS NULL OR m.course_id = ?)
         AND (m.batch_id IS NULL OR m.batch_id = ?)
         ${subjectId ? "AND m.subject_id = ?" : ""}
       ORDER BY m.created_at DESC`
    )
    .all(
      auth.user.categoryId ?? "",
      auth.user.courseId ?? "",
      auth.user.batchId ?? "",
      ...(subjectId ? [subjectId] : [])
    );

  return NextResponse.json({ items: rows });
}

export async function POST(request: Request) {
  const auth = await requireApiAdmin();
  if (auth.error) return auth.error;

  let form: FormData;
  try {
    form = await request.formData();
  } catch {
    return NextResponse.json({ error: "invalidRequest" }, { status: 400 });
  }

  const file = form.get("file");
  const titleEn = String(form.get("titleEn") ?? "").trim();
  const titleGu = String(form.get("titleGu") ?? "").trim();
  const titleHi = String(form.get("titleHi") ?? "").trim();
  const descriptionEn = String(form.get("descriptionEn") ?? "").trim();
  const categoryId = String(form.get("categoryId") ?? "").trim() || null;
  const courseId = String(form.get("courseId") ?? "").trim() || null;
  const subjectId = String(form.get("subjectId") ?? "").trim() || null;
  const batchId = String(form.get("batchId") ?? "").trim() || null;
  const isPublished = String(form.get("isPublished") ?? "true") !== "false";

  if (!titleEn || !(file instanceof File) || file.size === 0) {
    return NextResponse.json({ error: "fileRequired" }, { status: 400 });
  }
  if (file.size > MAX_MATERIAL_BYTES) {
    return NextResponse.json({ error: "fileTooLarge" }, { status: 400 });
  }
  if (!ALLOWED_MATERIAL_MIME_TYPES.has(file.type)) {
    return NextResponse.json({ error: "unsupportedFileType" }, { status: 400 });
  }

  const buffer = Buffer.from(await file.arrayBuffer());
  const storageKey = saveMaterialFile(file.name, buffer);
  const id = crypto.randomUUID();

  runInTransaction((db) => {
    db.prepare(
      `INSERT INTO study_materials (
        id, title_en, title_gu, title_hi, description_en,
        category_id, course_id, subject_id, batch_id,
        file_name, storage_key, mime_type, file_size, is_published, uploaded_by
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`
    ).run(
      id,
      titleEn,
      titleGu || titleEn,
      titleHi || titleEn,
      descriptionEn,
      categoryId,
      courseId,
      subjectId,
      batchId,
      file.name,
      storageKey,
      file.type,
      file.size,
      isPublished ? 1 : 0,
      auth.user.id
    );

    writeAuditLog(db, {
      actorUserId: auth.user.id,
      action: "MATERIAL_UPLOADED",
      entityType: "STUDY_MATERIAL",
      entityId: id,
      newValue: { titleEn, fileName: file.name, fileSize: file.size, courseId, subjectId },
    });
  });

  return NextResponse.json({ ok: true, id }, { status: 201 });
}
