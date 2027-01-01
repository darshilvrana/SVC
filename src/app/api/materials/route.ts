import crypto from "node:crypto";
import { NextResponse } from "next/server";
import { requireApiAdmin, requireApiUser } from "@/lib/auth/guards";
import { isAdminRole } from "@/lib/auth/permissions";
import { getSql, runInTransaction } from "@/lib/db";
import { writeAuditLog } from "@/lib/db/audit";
import { emitModuleEventNotification } from "@/lib/db/notifications";
import { getTeacherAssignments, matchesTeacherAssignment } from "@/lib/db/teachers";
import {
  ALLOWED_MATERIAL_MIME_TYPES,
  MAX_MATERIAL_BYTES,
  deleteMaterialFile,
  saveMaterialFile,
  verifyFileSignature,
} from "@/lib/storage/materials";

export async function GET(request: Request) {
  const auth = await requireApiUser();
  if (auth.error) return auth.error;

  const { searchParams } = new URL(request.url);
  const subjectId = (searchParams.get("subjectId") ?? "").trim();

  const sql = getSql();
  if (isAdminRole(auth.user.role)) {
    const rows = await sql`
      SELECT m.id, m.title_en, m.title_gu, m.title_hi, m.description_en,
             m.category_id, m.course_id, m.subject_id, m.batch_id,
             m.file_name, m.mime_type, m.file_size, m.is_published, m.created_at,
             c.name_en AS course_name, s.name_en AS subject_name, u.full_name AS uploaded_by_name
      FROM study_materials m
      LEFT JOIN courses c ON c.id = m.course_id
      LEFT JOIN subjects s ON s.id = m.subject_id
      LEFT JOIN users u ON u.id = m.uploaded_by
      WHERE (${subjectId} = '' OR m.subject_id = ${subjectId})
      ORDER BY m.created_at DESC
    `;
    return NextResponse.json({
      items: rows.map((r) => ({ ...r, is_published: r.is_published ? 1 : 0 })),
    });
  }

  if (auth.user.role === "TEACHER") {
    const assignments = await getTeacherAssignments(auth.user.id, true);
    const rows = await sql<
      {
        id: string;
        category_id: string | null;
        course_id: string | null;
        batch_id: string | null;
        is_published: boolean;
        uploaded_by: string | null;
      }[]
    >`
      SELECT m.id, m.title_en, m.title_gu, m.title_hi, m.description_en,
             m.category_id, m.course_id, m.subject_id, m.batch_id,
             m.file_name, m.mime_type, m.file_size, m.is_published, m.uploaded_by, m.created_at,
             c.name_en AS course_name, s.name_en AS subject_name
      FROM study_materials m
      LEFT JOIN courses c ON c.id = m.course_id
      LEFT JOIN subjects s ON s.id = m.subject_id
      WHERE (${subjectId} = '' OR m.subject_id = ${subjectId})
      ORDER BY m.created_at DESC
    `;
    const items = rows.filter((m) => {
      if (m.uploaded_by && m.uploaded_by === auth.user.id) return true;
      if (!m.is_published) return false;
      if (!m.course_id) return true;
      return matchesTeacherAssignment(assignments, m.course_id, m.batch_id);
    });
    return NextResponse.json({ items });
  }

  if (auth.user.role === "PARENT") {
    const linkedChildren = await sql<
      { category_id: string | null; course_id: string | null; batch_id: string | null }[]
    >`
      SELECT sp.category_id, sp.course_id, sp.batch_id
      FROM parent_student_links l
      JOIN student_profiles sp ON sp.user_id = l.student_user_id
      WHERE l.parent_user_id = ${auth.user.id} AND l.is_verified = TRUE
    `;
    if (linkedChildren.length === 0) {
      return NextResponse.json({ items: [] });
    }
    const rows = await sql<
      { category_id: string | null; course_id: string | null; batch_id: string | null }[]
    >`
      SELECT m.id, m.title_en, m.title_gu, m.title_hi, m.description_en,
             m.category_id, m.course_id, m.subject_id, m.batch_id,
             m.file_name, m.mime_type, m.file_size, m.created_at,
             c.name_en AS course_name, s.name_en AS subject_name
      FROM study_materials m
      LEFT JOIN courses c ON c.id = m.course_id
      LEFT JOIN subjects s ON s.id = m.subject_id
      WHERE m.is_published = TRUE
        AND (${subjectId} = '' OR m.subject_id = ${subjectId})
      ORDER BY m.created_at DESC
    `;
    const items = rows.filter((m) =>
      linkedChildren.some(
        (child) =>
          (!m.category_id || m.category_id === child.category_id) &&
          (!m.course_id || m.course_id === child.course_id) &&
          (!m.batch_id || m.batch_id === child.batch_id)
      )
    );
    return NextResponse.json({ items });
  }

  if (auth.user.role !== "STUDENT") {
    return NextResponse.json({ error: "forbidden" }, { status: 403 });
  }

  const rows = await sql`
    SELECT m.id, m.title_en, m.title_gu, m.title_hi, m.description_en,
           m.course_id, m.subject_id, m.file_name, m.mime_type, m.file_size, m.created_at,
           c.name_en AS course_name, s.name_en AS subject_name
    FROM study_materials m
    LEFT JOIN courses c ON c.id = m.course_id
    LEFT JOIN subjects s ON s.id = m.subject_id
    WHERE m.is_published = TRUE
      AND (m.category_id IS NULL OR m.category_id = ${auth.user.categoryId ?? ""})
      AND (m.course_id IS NULL OR m.course_id = ${auth.user.courseId ?? ""})
      AND (m.batch_id IS NULL OR m.batch_id = ${auth.user.batchId ?? ""})
      AND (${subjectId} = '' OR m.subject_id = ${subjectId})
    ORDER BY m.created_at DESC
  `;

  return NextResponse.json({ items: rows.map((r) => ({ ...r })) });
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
  if (!verifyFileSignature(buffer, file.type)) {
    return NextResponse.json({ error: "invalidFileContent" }, { status: 400 });
  }

  let storageKey: string;
  try {
    storageKey = await saveMaterialFile(file.name, buffer, file.type);
  } catch {
    return NextResponse.json({ error: "storageUploadFailed" }, { status: 502 });
  }

  const id = crypto.randomUUID();
  try {
    await runInTransaction(async (tx) => {
      await tx`
        INSERT INTO study_materials (
          id, title_en, title_gu, title_hi, description_en,
          category_id, course_id, subject_id, batch_id,
          file_name, storage_key, mime_type, file_size, is_published, uploaded_by
        ) VALUES (
          ${id}, ${titleEn}, ${titleGu || titleEn}, ${titleHi || titleEn}, ${descriptionEn},
          ${categoryId}, ${courseId}, ${subjectId}, ${batchId},
          ${file.name}, ${storageKey}, ${file.type}, ${file.size}, ${isPublished}, ${auth.user.id}
        )
      `;

      await writeAuditLog(tx, {
        actorUserId: auth.user.id,
        action: "MATERIAL_UPLOADED",
        entityType: "STUDY_MATERIAL",
        entityId: id,
        newValue: { titleEn, fileName: file.name, fileSize: file.size, courseId, subjectId },
      });
    });
  } catch {
    // Prevent orphaned cloud/local object if database insert fails
    await deleteMaterialFile(storageKey).catch(() => {});
    return NextResponse.json({ error: "createFailed" }, { status: 500 });
  }

  if (isPublished) {
    await emitModuleEventNotification({
      settingKey: "autoMaterial",
      category: "MATERIAL",
      priority: "NORMAL",
      title: `New Study Material: ${titleEn}`,
      body: descriptionEn ? descriptionEn.slice(0, 220) : `Uploaded file: ${file.name}`,
      linkPath: "/student/materials",
      sourceType: "MATERIAL",
      sourceId: id,
      senderUserId: auth.user.id,
      target:
        courseId
          ? { courseId, batchId: batchId || null }
          : { allStudents: true },
      dedupePrefix: `MAT:${id}`,
    });
  }

  return NextResponse.json({ ok: true, id }, { status: 201 });
}
