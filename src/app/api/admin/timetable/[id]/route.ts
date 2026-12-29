import { NextResponse } from "next/server";
import { requireApiAdmin } from "@/lib/auth/guards";
import { runInTransaction } from "@/lib/db";
import { writeAuditLog } from "@/lib/db/audit";
import { hasEnhancedTimetableSchema } from "@/lib/db/timetable";
import { timetableEntrySchema } from "@/lib/validation";

export async function PATCH(
  request: Request,
  context: { params: Promise<{ id: string }> }
) {
  const auth = await requireApiAdmin();
  if (auth.error) return auth.error;

  const { id } = await context.params;
  let body: Record<string, unknown>;
  try {
    body = (await request.json()) as Record<string, unknown>;
  } catch {
    return NextResponse.json({ error: "invalidRequest" }, { status: 400 });
  }

  const enhanced = await hasEnhancedTimetableSchema();

  // Lightweight status-only toggle path (publish / verify / active)
  const keys = Object.keys(body);
  const isQuickToggle =
    keys.length > 0 &&
    keys.every((k) => k === "isPublished" || k === "needsVerification" || k === "isActive");

  try {
    await runInTransaction(async (tx) => {
      const existingRows = await tx<Record<string, unknown>[]>`
        SELECT * FROM timetable_entries WHERE id = ${id} LIMIT 1
      `;
      const existing = existingRows[0];
      if (!existing) throw new Error("NOT_FOUND");

      if (isQuickToggle) {
        if (typeof body.isPublished === "boolean") {
          await tx`
            UPDATE timetable_entries SET is_published = ${body.isPublished}, updated_at = NOW()
            WHERE id = ${id}
          `;
        }
        if (enhanced && typeof body.needsVerification === "boolean") {
          await tx`
            UPDATE timetable_entries SET needs_verification = ${body.needsVerification}, updated_at = NOW()
            WHERE id = ${id}
          `;
        }
        if (enhanced && typeof body.isActive === "boolean") {
          await tx`
            UPDATE timetable_entries SET is_active = ${body.isActive}, updated_at = NOW()
            WHERE id = ${id}
          `;
        }
        await writeAuditLog(tx, {
          actorUserId: auth.user.id,
          action: "TIMETABLE_UPDATED",
          entityType: "TIMETABLE",
          entityId: id,
          newValue: body,
        });
        return;
      }

      // Full entry edit with validation + conflict checks
      const parsed = timetableEntrySchema.safeParse(body);
      if (!parsed.success) {
        throw new Error("VALIDATION_ERROR");
      }
      const d = parsed.data;
      const startTime = d.startTime || null;
      const endTime = d.endTime || null;
      const batchVal = d.batchId || null;
      const subjectVal = d.subjectId || null;
      const teacherUserId = d.teacherUserId || null;
      const roomVal = d.room ? d.room.trim() : null;

      if (startTime && endTime) {
        const classConflicts = await tx`
          SELECT id FROM timetable_entries
          WHERE id <> ${id}
            AND course_id = ${d.courseId}
            AND weekday = ${d.weekday}
            AND start_time IS NOT NULL AND end_time IS NOT NULL
            AND (batch_id IS NULL OR ${batchVal}::text IS NULL OR batch_id = ${batchVal})
            AND start_time < ${endTime}
            AND end_time > ${startTime}
          LIMIT 1
        `;
        if (classConflicts.length > 0) throw new Error("TIME_CONFLICT");

        if (enhanced && teacherUserId) {
          const teacherConflicts = await tx`
            SELECT id FROM timetable_entries
            WHERE id <> ${id}
              AND teacher_user_id = ${teacherUserId}
              AND weekday = ${d.weekday}
              AND academic_year = ${d.academicYear}
              AND is_active = TRUE
              AND start_time IS NOT NULL AND end_time IS NOT NULL
              AND start_time < ${endTime}
              AND end_time > ${startTime}
            LIMIT 1
          `;
          if (teacherConflicts.length > 0) throw new Error("TEACHER_CONFLICT");
        }

        if (roomVal) {
          const roomConflicts = await tx`
            SELECT id FROM timetable_entries
            WHERE id <> ${id}
              AND LOWER(room) = LOWER(${roomVal})
              AND weekday = ${d.weekday}
              AND start_time IS NOT NULL AND end_time IS NOT NULL
              AND start_time < ${endTime}
              AND end_time > ${startTime}
            LIMIT 1
          `;
          if (roomConflicts.length > 0) throw new Error("ROOM_CONFLICT");
        }
      }

      if (enhanced) {
        let resolvedTeacherName = d.teacherName || null;
        if (teacherUserId) {
          const tRows = await tx<{ full_name: string }[]>`
            SELECT full_name FROM users WHERE id = ${teacherUserId} AND role = 'TEACHER' LIMIT 1
          `;
          if (tRows[0]) resolvedTeacherName = tRows[0].full_name;
        }

        await tx`
          UPDATE timetable_entries SET
            course_id = ${d.courseId},
            batch_id = ${batchVal},
            subject_id = ${subjectVal},
            weekday = ${d.weekday},
            start_time = ${startTime},
            end_time = ${endTime},
            teacher_name = ${resolvedTeacherName},
            teacher_user_id = ${teacherUserId},
            room = ${roomVal},
            session_type = ${d.sessionType},
            academic_year = ${d.academicYear},
            display_label_en = ${d.displayLabelEn || null},
            display_label_gu = ${d.displayLabelGu || null},
            display_label_hi = ${d.displayLabelHi || null},
            original_label_gu = ${d.originalLabelGu || null},
            printed_time_note = ${d.printedTimeNote || null},
            needs_verification = ${Boolean(d.needsVerification)},
            verification_note = ${d.verificationNote || null},
            notes = ${d.notes || null},
            is_published = ${Boolean(d.isPublished)},
            is_active = ${Boolean(d.isActive)},
            updated_at = NOW()
          WHERE id = ${id}
        `;
      } else {
        await tx`
          UPDATE timetable_entries SET
            course_id = ${d.courseId},
            batch_id = ${batchVal},
            subject_id = ${subjectVal},
            weekday = ${d.weekday},
            start_time = ${startTime},
            end_time = ${endTime},
            teacher_name = ${d.teacherName || null},
            room = ${roomVal},
            is_published = ${Boolean(d.isPublished)},
            updated_at = NOW()
          WHERE id = ${id}
        `;
      }

      await writeAuditLog(tx, {
        actorUserId: auth.user.id,
        action: "TIMETABLE_UPDATED",
        entityType: "TIMETABLE",
        entityId: id,
        previousValue: { weekday: existing.weekday, start_time: existing.start_time, end_time: existing.end_time },
        newValue: { weekday: d.weekday, startTime, endTime, sessionType: d.sessionType },
      });
    });
  } catch (err) {
    if (err instanceof Error) {
      if (err.message === "NOT_FOUND") return NextResponse.json({ error: "notFound" }, { status: 404 });
      if (err.message === "VALIDATION_ERROR") return NextResponse.json({ error: "validationError" }, { status: 400 });
      if (err.message === "TIME_CONFLICT") return NextResponse.json({ error: "timeConflict" }, { status: 409 });
      if (err.message === "TEACHER_CONFLICT") return NextResponse.json({ error: "teacherConflict" }, { status: 409 });
      if (err.message === "ROOM_CONFLICT") return NextResponse.json({ error: "roomConflict" }, { status: 409 });
    }
    return NextResponse.json({ error: "updateFailed" }, { status: 500 });
  }

  return NextResponse.json({ ok: true });
}

export async function DELETE(
  _request: Request,
  context: { params: Promise<{ id: string }> }
) {
  const auth = await requireApiAdmin();
  if (auth.error) return auth.error;

  const { id } = await context.params;
  await runInTransaction(async (tx) => {
    await tx`DELETE FROM timetable_entries WHERE id = ${id}`;
    await writeAuditLog(tx, {
      actorUserId: auth.user.id,
      action: "TIMETABLE_DELETED",
      entityType: "TIMETABLE",
      entityId: id,
    });
  });

  return NextResponse.json({ ok: true });
}
