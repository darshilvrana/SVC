import { NextResponse } from "next/server";
import { z } from "zod";
import { requireApiAdmin } from "@/lib/auth/guards";
import { runInTransaction } from "@/lib/db";
import { writeAuditLog } from "@/lib/db/audit";
import { hasEnhancedTimetableSchema } from "@/lib/db/timetable";

const STD_1_7_IDS = [
  "course-std-1",
  "course-std-2",
  "course-std-3",
  "course-std-4",
  "course-std-5",
  "course-std-6",
  "course-std-7",
];

const STD_8_12_IDS = [
  "course-std-8",
  "course-std-9",
  "course-std-10",
  "course-std-11",
  "course-std-12",
];

const bulkSchema = z.object({
  scope: z.enum(["ALL", "STD_1_7", "STD_8_12", "COURSE"]),
  publish: z.boolean(),
  academicYear: z.string().trim().min(4).max(20).optional().default("2026-27"),
  courseId: z.string().trim().optional(),
  onlyVerified: z.boolean().optional().default(false),
});

export async function POST(request: Request) {
  const auth = await requireApiAdmin();
  if (auth.error) return auth.error;

  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ error: "invalidRequest" }, { status: 400 });
  }

  const parsed = bulkSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json({ error: "validationError" }, { status: 400 });
  }

  const { scope, publish, academicYear, courseId, onlyVerified } = parsed.data;
  if (scope === "COURSE" && !courseId) {
    return NextResponse.json({ error: "courseIdRequired" }, { status: 400 });
  }

  const enhanced = await hasEnhancedTimetableSchema();
  const targetCourseIds =
    scope === "STD_1_7"
      ? STD_1_7_IDS
      : scope === "STD_8_12"
      ? STD_8_12_IDS
      : scope === "COURSE"
      ? [courseId!]
      : null;

  try {
    let updatedCount = 0;
    await runInTransaction(async (tx) => {
      let updated: { id: string }[];
      if (targetCourseIds) {
        updated = enhanced
          ? await tx<{ id: string }[]>`
              UPDATE timetable_entries
              SET is_published = ${publish}, updated_at = NOW()
              WHERE academic_year = ${academicYear}
                AND course_id = ANY(${targetCourseIds})
                AND (${onlyVerified} = FALSE OR needs_verification = FALSE)
              RETURNING id
            `
          : await tx<{ id: string }[]>`
              UPDATE timetable_entries
              SET is_published = ${publish}, updated_at = NOW()
              WHERE course_id = ANY(${targetCourseIds})
              RETURNING id
            `;
      } else {
        updated = enhanced
          ? await tx<{ id: string }[]>`
              UPDATE timetable_entries
              SET is_published = ${publish}, updated_at = NOW()
              WHERE academic_year = ${academicYear}
                AND (${onlyVerified} = FALSE OR needs_verification = FALSE)
              RETURNING id
            `
          : await tx<{ id: string }[]>`
              UPDATE timetable_entries
              SET is_published = ${publish}, updated_at = NOW()
              RETURNING id
            `;
      }

      updatedCount = updated.length;

      await writeAuditLog(tx, {
        actorUserId: auth.user.id,
        action: publish ? "TIMETABLE_BULK_PUBLISHED" : "TIMETABLE_BULK_UNPUBLISHED",
        entityType: "TIMETABLE",
        entityId: scope === "COURSE" ? courseId! : scope,
        newValue: { scope, publish, academicYear, onlyVerified, updatedCount },
      });
    });

    return NextResponse.json({ ok: true, updatedCount });
  } catch {
    return NextResponse.json({ error: "updateFailed" }, { status: 500 });
  }
}
