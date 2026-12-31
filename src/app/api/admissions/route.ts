import crypto from "node:crypto";
import { NextResponse } from "next/server";
import { getSql, runInTransaction } from "@/lib/db";
import {
  buildAdmissionFingerprint,
  generateApplicationNumber,
  hashClientIp,
  mapCourseCodeToFeeCatalog,
} from "@/lib/admissions";
import { admissionApplicationSchema } from "@/lib/validation";

// Lightweight per-IP rate limit (5 submissions per 15 minutes)
const WINDOW_MS = 15 * 60 * 1000;
const MAX_PER_WINDOW = 5;
const ipBuckets = new Map<string, number[]>();

function isRateLimited(ipHash: string): boolean {
  const now = Date.now();
  const recent = (ipBuckets.get(ipHash) ?? []).filter((t) => now - t < WINDOW_MS);
  if (recent.length >= MAX_PER_WINDOW) {
    ipBuckets.set(ipHash, recent);
    return true;
  }
  recent.push(now);
  ipBuckets.set(ipHash, recent);
  return false;
}

export async function POST(request: Request) {
  const ipHash = hashClientIp(request);
  if (isRateLimited(ipHash)) {
    return NextResponse.json({ error: "rateLimitedError" }, { status: 429 });
  }

  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ error: "invalidRequest" }, { status: 400 });
  }

  const parsed = admissionApplicationSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { error: "validationError", fieldErrors: parsed.error.flatten().fieldErrors },
      { status: 400 }
    );
  }

  const d = parsed.data;
  // Silently accept honeypot-triggered bot submissions without saving
  if (d.website) {
    return NextResponse.json({ ok: true, applicationNo: "SVC-ADM-SUBMITTED" }, { status: 201 });
  }

  const sql = getSql();
  const courseRows = await sql<{ id: string; code: string; name_en: string }[]>`
    SELECT c.id, c.code, c.name_en
    FROM courses c
    JOIN education_categories ec ON ec.id = c.category_id
    WHERE c.id = ${d.courseId}
      AND c.is_active = TRUE
      AND ec.is_active = TRUE
      AND ec.id <> 'cat-diploma'
      AND LOWER(ec.slug) <> 'diploma'
    LIMIT 1
  `;
  const course = courseRows[0];
  if (!course) {
    return NextResponse.json({ error: "invalidCourse" }, { status: 400 });
  }

  const mappedFee = mapCourseCodeToFeeCatalog(course.code);
  const fingerprint = buildAdmissionFingerprint({
    studentFullName: d.studentFullName,
    parentFullName: d.parentFullName,
    schoolName: d.schoolName,
    courseId: course.id,
  });

  try {
    let applicationNo = "";
    await runInTransaction(async (tx) => {
      // Prevent duplicate submissions within the last 24 hours
      const existing = await tx<{ id: string }[]>`
        SELECT id FROM admission_applications
        WHERE submission_fingerprint = ${fingerprint}
          AND created_at > NOW() - INTERVAL '24 hours'
        LIMIT 1
      `;
      if (existing.length > 0) {
        throw new Error("DUPLICATE_SUBMISSION");
      }

      applicationNo = generateApplicationNumber();
      const id = crypto.randomUUID();

      await tx`
        INSERT INTO admission_applications (
          id, application_no, student_full_name, parent_full_name, address,
          school_name, school_time, course_id, academic_category, class_label,
          standard_label, last_exam_percentage, parent_occupation,
          status, submission_fingerprint, submitted_ip_hash
        ) VALUES (
          ${id}, ${applicationNo}, ${d.studentFullName}, ${d.parentFullName}, ${d.address},
          ${d.schoolName}, ${d.schoolTime}, ${course.id},
          ${mappedFee?.academicCategory ?? null}, ${mappedFee?.classLabel ?? null},
          ${course.name_en}, ${Number(d.lastExamPercentage.toFixed(2))}, ${d.parentOccupation},
          'PENDING', ${fingerprint}, ${ipHash}
        )
      `;
    });

    return NextResponse.json({ ok: true, applicationNo }, { status: 201 });
  } catch (err) {
    if (err instanceof Error && err.message === "DUPLICATE_SUBMISSION") {
      return NextResponse.json({ error: "duplicateError" }, { status: 409 });
    }
    const pgCode =
      (err as { code?: string; cause?: { code?: string } })?.code ||
      (err as { cause?: { code?: string } })?.cause?.code;
    if (pgCode === "42P01") {
      return NextResponse.json({ error: "migrationPending" }, { status: 503 });
    }
    return NextResponse.json({ error: "submitFailed" }, { status: 500 });
  }
}
