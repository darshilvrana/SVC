import { NextResponse } from "next/server";
import { requireApiUser } from "@/lib/auth/guards";
import { getSql } from "@/lib/db";
import { getExamResultsSummary } from "@/lib/db/phase5b";
import { isParentLinkedToStudent } from "@/lib/db/stage3";
import { getTeacherAssignments, matchesTeacherAssignment } from "@/lib/db/teachers";

export async function GET(
  request: Request,
  context: { params: Promise<{ id: string }> }
) {
  const auth = await requireApiUser();
  if (auth.error) return auth.error;

  const { id: examId } = await context.params;
  const { searchParams } = new URL(request.url);
  const requestedStudentId = (searchParams.get("studentId") ?? "").trim();

  const sql = getSql();
  const examRows = await sql<
    {
      id: string;
      name: string;
      exam_type: string;
      academic_year: string;
      exam_date: string | null;
      course_id: string;
      course_name: string;
      batch_id: string | null;
      batch_name: string | null;
      status: string;
      publish_rankings: boolean;
    }[]
  >`
    SELECT e.id, e.name, e.exam_type, e.academic_year, e.exam_date::text,
           e.course_id, c.name_en AS course_name, e.batch_id, b.name AS batch_name,
           e.status, e.publish_rankings
    FROM examinations e
    JOIN courses c ON c.id = e.course_id
    LEFT JOIN batches b ON b.id = e.batch_id
    WHERE e.id = ${examId}
    LIMIT 1
  `;
  const exam = examRows[0];
  if (!exam) return NextResponse.json({ error: "notFound" }, { status: 404 });

  // Derive target student securely — never trust client ID for STUDENT role
  let targetStudentId = requestedStudentId;
  const isAdmin = auth.user.role === "OWNER" || auth.user.role === "ADMIN";
  let publishedOnly = true;

  if (auth.user.role === "STUDENT") {
    targetStudentId = auth.user.id;
    if (exam.status !== "PUBLISHED") {
      return NextResponse.json({ error: "resultsNotPublished" }, { status: 403 });
    }
  } else if (auth.user.role === "PARENT") {
    if (!targetStudentId) {
      return NextResponse.json({ error: "studentRequired" }, { status: 400 });
    }
    if (!(await isParentLinkedToStudent(auth.user.id, targetStudentId, true))) {
      return NextResponse.json({ error: "forbidden" }, { status: 403 });
    }
    if (exam.status !== "PUBLISHED") {
      return NextResponse.json({ error: "resultsNotPublished" }, { status: 403 });
    }
  } else if (auth.user.role === "TEACHER") {
    const assignments = await getTeacherAssignments(auth.user.id, true);
    if (!matchesTeacherAssignment(assignments, exam.course_id, exam.batch_id)) {
      return NextResponse.json({ error: "forbidden" }, { status: 403 });
    }
    publishedOnly = false;
  } else if (isAdmin) {
    publishedOnly = false;
  } else {
    return NextResponse.json({ error: "forbidden" }, { status: 403 });
  }

  if (!targetStudentId) {
    return NextResponse.json({ error: "studentRequired" }, { status: 400 });
  }

  const allResults = await getExamResultsSummary(examId, publishedOnly);
  const result = allResults.find((r) => r.studentUserId === targetStudentId);
  if (!result) {
    return NextResponse.json({ error: "notFound" }, { status: 404 });
  }

  const attRows = await sql<{ present_cnt: string; absent_cnt: string }[]>`
    SELECT
      COALESCE(SUM(CASE WHEN status = 'PRESENT' THEN 1 ELSE 0 END), 0)::text AS present_cnt,
      COALESCE(SUM(CASE WHEN status = 'ABSENT' THEN 1 ELSE 0 END), 0)::text AS absent_cnt
    FROM attendance_records
    WHERE student_user_id = ${targetStudentId}
  `;
  const present = Number.parseInt(attRows[0]?.present_cnt ?? "0", 10) || 0;
  const absent = Number.parseInt(attRows[0]?.absent_cnt ?? "0", 10) || 0;
  const totalDays = present + absent;

  return NextResponse.json(
    {
      exam: {
        id: exam.id,
        name: exam.name,
        examType: exam.exam_type,
        academicYear: exam.academic_year,
        examDate: exam.exam_date,
        courseName: exam.course_name,
        batchName: exam.batch_name,
        status: exam.status,
      },
      reportCard: {
        ...result,
        rank: exam.publish_rankings || isAdmin || auth.user.role === "TEACHER" ? result.rank : null,
      },
      attendance: {
        presentDays: present,
        absentDays: absent,
        totalDays,
        percentage: totalDays > 0 ? Math.round((present / totalDays) * 100) : null,
      },
    },
    { headers: { "Cache-Control": "no-store" } }
  );
}
