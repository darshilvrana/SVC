import { NextResponse } from "next/server";
import { requireApiAdmin, requireApiUser } from "@/lib/auth/guards";
import { isAdminRole } from "@/lib/auth/permissions";
import { getSql, runInTransaction } from "@/lib/db";
import { writeAuditLog } from "@/lib/db/audit";
import { getTeacherAssignments, matchesTeacherAssignment } from "@/lib/db/teachers";
import {
  createSignedMaterialUrl,
  deleteMaterialFile,
  isSupabaseObjectKey,
  readMaterialFile,
} from "@/lib/storage/materials";

export async function GET(
  _request: Request,
  context: { params: Promise<{ id: string }> }
) {
  const auth = await requireApiUser();
  if (auth.error) return auth.error;

  const { id } = await context.params;
  const sql = getSql();
  const rows = await sql<
    {
      id: string;
      file_name: string;
      storage_key: string;
      mime_type: string;
      is_published: boolean;
      category_id: string | null;
      course_id: string | null;
      batch_id: string | null;
      uploaded_by: string | null;
    }[]
  >`
    SELECT id, file_name, storage_key, mime_type, is_published, category_id, course_id, batch_id, uploaded_by
    FROM study_materials WHERE id = ${id} LIMIT 1
  `;

  const row = rows[0];
  if (!row) {
    return NextResponse.json({ error: "notFound" }, { status: 404 });
  }

  let allowed = false;
  if (isAdminRole(auth.user.role)) {
    allowed = true;
  } else if (auth.user.role === "STUDENT") {
    allowed =
      row.is_published &&
      (!row.category_id || row.category_id === auth.user.categoryId) &&
      (!row.course_id || row.course_id === auth.user.courseId) &&
      (!row.batch_id || row.batch_id === auth.user.batchId);
  } else if (auth.user.role === "TEACHER") {
    if (row.uploaded_by && row.uploaded_by === auth.user.id) {
      allowed = true;
    } else if (row.is_published) {
      if (!row.course_id) {
        allowed = true;
      } else {
        const assignments = await getTeacherAssignments(auth.user.id, true);
        allowed = matchesTeacherAssignment(assignments, row.course_id, row.batch_id);
      }
    }
  } else if (auth.user.role === "PARENT") {
    if (row.is_published) {
      const linkedChildren = await sql<
        { category_id: string | null; course_id: string | null; batch_id: string | null }[]
      >`
        SELECT sp.category_id, sp.course_id, sp.batch_id
        FROM parent_student_links l
        JOIN student_profiles sp ON sp.user_id = l.student_user_id
        WHERE l.parent_user_id = ${auth.user.id} AND l.is_verified = TRUE
      `;
      allowed = linkedChildren.some(
        (child) =>
          (!row.category_id || row.category_id === child.category_id) &&
          (!row.course_id || row.course_id === child.course_id) &&
          (!row.batch_id || row.batch_id === child.batch_id)
      );
    }
  }

  if (!allowed) {
    return NextResponse.json({ error: "forbidden" }, { status: 403 });
  }

  // Supabase private storage: issue short-lived signed URL after authorization
  if (isSupabaseObjectKey(row.storage_key)) {
    const signedUrl = await createSignedMaterialUrl(row.storage_key, row.file_name);
    if (!signedUrl) {
      return NextResponse.json({ error: "fileMissing" }, { status: 404 });
    }
    return NextResponse.redirect(signedUrl, {
      status: 307,
      headers: {
        "Cache-Control": "no-store",
        "X-Content-Type-Options": "nosniff",
      },
    });
  }

  // Local fallback streaming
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
      "Cache-Control": "no-store",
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

  await runInTransaction(async (tx) => {
    if (typeof body.isPublished === "boolean") {
      await tx`
        UPDATE study_materials SET is_published = ${body.isPublished}, updated_at = NOW() WHERE id = ${id}
      `;
    }
    await writeAuditLog(tx, {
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

  await runInTransaction(async (tx) => {
    const existing = await tx<{ storage_key: string }[]>`
      SELECT storage_key FROM study_materials WHERE id = ${id} LIMIT 1
    `;
    if (existing[0]) {
      storageKey = existing[0].storage_key;
      await tx`DELETE FROM study_materials WHERE id = ${id}`;
      await writeAuditLog(tx, {
        actorUserId: auth.user.id,
        action: "MATERIAL_DELETED",
        entityType: "STUDY_MATERIAL",
        entityId: id,
      });
    }
  });

  if (storageKey) {
    await deleteMaterialFile(storageKey).catch(() => {});
  }

  return NextResponse.json({ ok: true });
}
