import { NextResponse } from "next/server";
import { requireApiUser } from "@/lib/auth/guards";
import { buildCsv } from "@/lib/csv";
import { getSql } from "@/lib/db";
import { getExamResultsSummary } from "@/lib/db/phase5b";
import { getTeacherAssignments, matchesTeacherAssignment } from "@/lib/db/teachers";

export async function GET(
  _request: Request,
  context: { params: Promise<{ id: string }> }
) {
  const auth = await requireApiUser();
  if (auth.error) return auth.error;

  const isAdmin = auth.user.role === "OWNER" || auth.user.role === "ADMIN";
  const isTeacher = auth.user.role === "TEACHER";
  if (!isAdmin && !isTeacher) {
    return NextResponse.json({ error: "forbidden" }, { status: 403 });
  }

  const { id: examId } = await context.params;
  const sql = getSql();
  const examRows = await sql<{ name: string; course_id: string; batch_id: string | null }[]>`
    SELECT name, course_id, batch_id FROM examinations WHERE id = ${examId} LIMIT 1
  `;
  const exam = examRows[0];
  if (!exam) return NextResponse.json({ error: "notFound" }, { status: 404 });

  if (isTeacher) {
    const assignments = await getTeacherAssignments(auth.user.id, true);
    if (!matchesTeacherAssignment(assignments, exam.course_id, exam.batch_id)) {
      return NextResponse.json({ error: "forbidden" }, { status: 403 });
    }
  }

  const results = await getExamResultsSummary(examId, false);
  const csv = buildCsv(
    ["Rank", "Student Code", "Student Name", "Obtained", "Max Marks", "Percentage", "Grade", "Result"],
    results.map((r) => [
      r.rank ?? "—",
      r.studentCode,
      r.studentName,
      r.totalObtained,
      r.totalMax,
      r.percentage !== null ? `${r.percentage}%` : "INC",
      r.grade,
      r.passed ? "PASS" : r.hasMissingMarks ? "INCOMPLETE" : "FAIL",
    ])
  );

  return new NextResponse(csv, {
    status: 200,
    headers: {
      "Content-Type": "text/csv; charset=utf-8",
      "Content-Disposition": `attachment; filename="svc-exam-results-${examId.slice(0, 8)}.csv"`,
      "Cache-Control": "no-store",
    },
  });
}
