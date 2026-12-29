import crypto from "node:crypto";
import { NextResponse } from "next/server";
import { requireApiAdmin } from "@/lib/auth/guards";
import { getSql, runInTransaction } from "@/lib/db";
import { writeAuditLog } from "@/lib/db/audit";
import { emitModuleEventNotification } from "@/lib/db/notifications";
import {
  getAdminTimetableEntries,
  getTimetableSessionWindows,
  hasEnhancedTimetableSchema,
} from "@/lib/db/timetable";
import { timetableEntrySchema } from "@/lib/validation";

export async function GET(request: Request) {
  const auth = await requireApiAdmin();
  if (auth.error) return auth.error;

  const { searchParams } = new URL(request.url);
  const courseId = (searchParams.get("courseId") ?? "").trim();
  const academicYear = (searchParams.get("academicYear") ?? "").trim();
  const teacherUserId = (searchParams.get("teacherUserId") ?? "").trim();
  const weekday = Number(searchParams.get("weekday") ?? "0") || 0;
  const needsVerification = searchParams.get("needsVerification") === "true";

  const [{ entries, enhancedSchema }, windows, teachers] = await Promise.all([
    getAdminTimetableEntries({
      courseId,
      academicYear,
      teacherUserId,
      weekday,
      needsVerification,
    }),
    getTimetableSessionWindows(courseId || undefined, academicYear || undefined),
    getSql()<{ id: string; full_name: string; username: string }[]>`
      SELECT id, full_name, username
      FROM users
      WHERE role = 'TEACHER' AND status = 'ACTIVE'
      ORDER BY full_name ASC
    `,
  ]);

  return NextResponse.json({
    items: entries,
    windows,
    teachers: teachers.map((t) => ({ ...t })),
    enhancedSchema,
  });
}

export async function POST(request: Request) {
  const auth = await requireApiAdmin();
  if (auth.error) return auth.error;

  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ error: "invalidRequest" }, { status: 400 });
  }

  const parsed = timetableEntrySchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { error: "validationError", fieldErrors: parsed.error.flatten().fieldErrors },
      { status: 400 }
    );
  }

  const enhanced = await hasEnhancedTimetableSchema();
  const d = parsed.data;
  const startTime = d.startTime || null;
  const endTime = d.endTime || null;
  const batchVal = d.batchId || null;
  const subjectVal = d.subjectId || null;
  const teacherUserId = d.teacherUserId || null;
  const roomVal = d.room ? d.room.trim() : null;

  if (!enhanced) {
    if (!subjectVal || !startTime || !endTime || d.weekday > 6) {
      return NextResponse.json({ error: "migration0011Required" }, { status: 400 });
    }
  }

  const id = crypto.randomUUID();

  try {
    await runInTransaction(async (tx) => {
      // Detect overlaps ONLY when both start_time and end_time are set
      if (startTime && endTime) {
        const classConflicts = await tx`
          SELECT id FROM timetable_entries
          WHERE course_id = ${d.courseId}
            AND weekday = ${d.weekday}
            AND start_time IS NOT NULL AND end_time IS NOT NULL
            AND (batch_id IS NULL OR ${batchVal}::text IS NULL OR batch_id = ${batchVal})
            AND (${enhanced ? d.academicYear : ""} = '' OR academic_year = ${d.academicYear})
            AND start_time < ${endTime}
            AND end_time > ${startTime}
          LIMIT 1
        `;
        if (classConflicts.length > 0 && !enhanced) throw new Error("TIME_CONFLICT");
        if (classConflicts.length > 0) throw new Error("TIME_CONFLICT");

        if (enhanced && teacherUserId) {
          const teacherConflicts = await tx`
            SELECT id FROM timetable_entries
            WHERE teacher_user_id = ${teacherUserId}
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
            WHERE LOWER(room) = LOWER(${roomVal})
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
        // Resolve teacher name from users table when teacherUserId is linked
        let resolvedTeacherName = d.teacherName || null;
        if (teacherUserId) {
          const tRows = await tx<{ full_name: string }[]>`
            SELECT full_name FROM users WHERE id = ${teacherUserId} AND role = 'TEACHER' LIMIT 1
          `;
          if (tRows[0]) resolvedTeacherName = tRows[0].full_name;
        }

        await tx`
          INSERT INTO timetable_entries (
            id, course_id, batch_id, subject_id, weekday, start_time, end_time,
            teacher_name, teacher_user_id, room, session_type, academic_year,
            display_label_en, display_label_gu, display_label_hi, original_label_gu,
            printed_time_note, needs_verification, verification_note, notes,
            is_published, is_active, created_by
          ) VALUES (
            ${id}, ${d.courseId}, ${batchVal}, ${subjectVal}, ${d.weekday},
            ${startTime}, ${endTime}, ${resolvedTeacherName}, ${teacherUserId}, ${roomVal},
            ${d.sessionType}, ${d.academicYear},
            ${d.displayLabelEn || null}, ${d.displayLabelGu || null},
            ${d.displayLabelHi || null}, ${d.originalLabelGu || null},
            ${d.printedTimeNote || null}, ${Boolean(d.needsVerification)},
            ${d.verificationNote || null}, ${d.notes || null},
            ${Boolean(d.isPublished)}, ${Boolean(d.isActive)}, ${auth.user.id}
          )
        `;
      } else {
        await tx`
          INSERT INTO timetable_entries (
            id, course_id, batch_id, subject_id, weekday, start_time, end_time,
            teacher_name, room, is_published, created_by
          ) VALUES (
            ${id}, ${d.courseId}, ${batchVal}, ${subjectVal!}, ${d.weekday},
            ${startTime!}, ${endTime!}, ${d.teacherName || null}, ${roomVal},
            ${Boolean(d.isPublished)}, ${auth.user.id}
          )
        `;
      }

      await writeAuditLog(tx, {
        actorUserId: auth.user.id,
        action: "TIMETABLE_CREATED",
        entityType: "TIMETABLE",
        entityId: id,
        newValue: { courseId: d.courseId, weekday: d.weekday, startTime, endTime, sessionType: d.sessionType },
      });
    });
  } catch (err) {
    if (err instanceof Error) {
      if (err.message === "TIME_CONFLICT") {
        return NextResponse.json({ error: "timeConflict" }, { status: 409 });
      }
      if (err.message === "TEACHER_CONFLICT") {
        return NextResponse.json({ error: "teacherConflict" }, { status: 409 });
      }
      if (err.message === "ROOM_CONFLICT") {
        return NextResponse.json({ error: "roomConflict" }, { status: 409 });
      }
    }
    return NextResponse.json({ error: "createFailed" }, { status: 500 });
  }

  if (d.isPublished) {
    await emitModuleEventNotification({
      settingKey: "autoTimetable",
      category: "TIMETABLE",
      priority: "NORMAL",
      title: "Timetable Updated",
      body: "Your class timetable has been updated. Please check the Timetable section for the latest schedule.",
      linkPath: "/student/timetable",
      sourceType: "TIMETABLE",
      sourceId: id,
      senderUserId: auth.user.id,
      target: { courseId: d.courseId, batchId: d.batchId || null },
      dedupePrefix: `TT:${id}`,
    });
  }

  return NextResponse.json({ ok: true, id }, { status: 201 });
}
