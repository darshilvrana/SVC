import { NextResponse } from "next/server";
import { requireApiAdmin } from "@/lib/auth/guards";
import { getSql, toIsoStringSafe, toNumber } from "@/lib/db";

export async function GET(request: Request) {
  const auth = await requireApiAdmin();
  if (auth.error) return auth.error;

  const { searchParams } = new URL(request.url);
  const status = (searchParams.get("status") ?? "").trim().toUpperCase();
  const q = (searchParams.get("q") ?? "").trim().toLowerCase();

  const sql = getSql();
  try {
    const rows = await sql<
      {
        id: string;
        application_no: string;
        student_full_name: string;
        parent_full_name: string;
        address: string;
        school_name: string;
        school_time: string;
        course_id: string | null;
        academic_category: string | null;
        class_label: string | null;
        standard_label: string;
        last_exam_percentage: string;
        parent_occupation: string;
        status: "PENDING" | "APPROVED" | "REJECTED" | "CONVERTED";
        review_notes: string | null;
        reviewed_at: Date | string | null;
        converted_student_user_id: string | null;
        converted_at: Date | string | null;
        created_at: Date | string;
      }[]
    >`
      SELECT
        id, application_no, student_full_name, parent_full_name, address,
        school_name, school_time, course_id, academic_category, class_label,
        standard_label, last_exam_percentage::text, parent_occupation,
        status, review_notes, reviewed_at, converted_student_user_id, converted_at, created_at
      FROM admission_applications
      WHERE (${status} = '' OR status = ${status})
        AND (
          ${q} = ''
          OR LOWER(student_full_name) LIKE ${`%${q}%`}
          OR LOWER(parent_full_name) LIKE ${`%${q}%`}
          OR LOWER(application_no) LIKE ${`%${q}%`}
          OR LOWER(school_name) LIKE ${`%${q}%`}
          OR LOWER(standard_label) LIKE ${`%${q}%`}
        )
      ORDER BY created_at DESC
    `;

    return NextResponse.json({
      items: rows.map((r) => ({
        id: r.id,
        applicationNo: r.application_no,
        studentFullName: r.student_full_name,
        parentFullName: r.parent_full_name,
        address: r.address,
        schoolName: r.school_name,
        schoolTime: r.school_time,
        courseId: r.course_id,
        academicCategory: r.academic_category,
        classLabel: r.class_label,
        standardLabel: r.standard_label,
        lastExamPercentage: toNumber(r.last_exam_percentage),
        parentOccupation: r.parent_occupation,
        status: r.status,
        reviewNotes: r.review_notes,
        reviewedAt: r.reviewed_at ? toIsoStringSafe(r.reviewed_at) : null,
        convertedStudentUserId: r.converted_student_user_id,
        convertedAt: r.converted_at ? toIsoStringSafe(r.converted_at) : null,
        createdAt: toIsoStringSafe(r.created_at),
      })),
    });
  } catch (err) {
    const code = (err as { code?: string })?.code;
    if (code === "42P01") {
      return NextResponse.json({ items: [], migrationPending: true });
    }
    return NextResponse.json({ error: "loadFailed" }, { status: 500 });
  }
}
