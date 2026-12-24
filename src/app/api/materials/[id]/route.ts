import { NextResponse } from "next/server";
import { requireApiAdmin, requireApiUser } from "@/lib/auth/guards";
import { getDb, runInTransaction } from "@/lib/db";
import { writeAuditLog } from "@/lib/db/audit";
import { deleteMaterialFile, readMaterialFile } from "@/lib/storage/materials";

export async function GET(
  _request: Request,
  context: { params: Promise<{ id: string }> }
) {
  const auth = await requireApiUser();
  if (auth.error) return auth.error;

  const { id } = await context.params;
  const db = getDb();
  const row = db
    .prepare(
      `SELECT id, file_name, storage_key, mime_type, is_published, category_id, course_id, batch_id
       FROM study_materials WHERE id = ? LIMIT 1`
    )
    .get(id) as
    | {
        id: string;
        file_name: string;
        storage_key: string;
        mime_type: string;
        is_published: number;
        category_id: string | null;
        course_id: string | null;
        batch_id: string | null;
      }
    | undefined;

  if (!row) {
    return NextResponse.json({ error: "notFound" }, { status: 404 });
  }

  // Strict student access check
  if (auth.user.role === "STUDENT") {
    const allowed =
      row.is_published === 1 &&
      (!row.category_id || row.category_id === auth.user.categoryId) &&
      (!row.course_id || row.course_id === auth.user.courseId) &&
      (!row.batch_id || row.batch_id === auth.user.batchId);
    if (!allowed) {
      return NextResponse.json({ error: "forbidden" }, { status: 403 });
    }
  }

  const buffer = readMaterialFile(row.storage_key);
  if (!buffer) {
    return NextResponse.json({ error: "fileMissing" }, { status: 404 });
  }

  const safeName = row.file_name.replace(/["\r\n]/g, "_");
  return new NextResponse(new Uint8Array(buffer), {
    status: 200,
    headers: {
      "Content-Type": row.mime_type,
      "Content-Disposition": `attachment; filename="${safeName}"`,
      "X-Content-Type-Options": "nosniff",
    },
  });
}

export async function PATCH(
  request: Request,
  context: { params: Promise<{ id: string }> }
) {
  const auth = await requireApiAdmin();
  if (auth.error) return auth.error;

  const { id } = await context.params;
  let body: { isPublished?: boolean };
  try {
    body = (await request.json()) as { isPublished?: boolean };
  } catch {
    return NextResponse.json({ error: "invalidRequest" }, { status: 400 });
  }

  runInTransaction((db) => {
    if (typeof body.isPublished === "boolean") {
      db.prepare(
        "UPDATE study_materials SET is_published = ?, updated_at = datetime('now') WHERE id = ?"
      ).run(body.isPublished ? 1 : 0, id);
    }
    writeAuditLog(db, {
      actorUserId: auth.user.id,
      action: "MATERIAL_UPDATED",
      entityType: "STUDY_MATERIAL",
      entityId: id,
      newValue: body,
    });
  });

  return NextResponse.json({ ok: true });
}

export async function DELETE(
  _request: Request,
  context: { params: Promise<{ id: string }> }
) {
  const auth = await requireApiAdmin();
  if (auth.error) return auth.error;

  const { id } = await context.params;
  let storageKey: string | null = null;

  runInTransaction((db) => {
    const existing = db
      .prepare("SELECT storage_key FROM study_materials WHERE id = ?")
      .get(id) as { storage_key: string } | undefined;
    if (existing) {
      storageKey = existing.storage_key;
      db.prepare("DELETE FROM study_materials WHERE id = ?").run(id);
      writeAuditLog(db, {
        actorUserId: auth.user.id,
        action: "MATERIAL_DELETED",
        entityType: "STUDY_MATERIAL",
        entityId: id,
      });
    }
  });

  if (storageKey) {
    deleteMaterialFile(storageKey);
  }

  return NextResponse.json({ ok: true });
}
