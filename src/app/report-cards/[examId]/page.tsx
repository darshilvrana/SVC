import { notFound, redirect } from "next/navigation";
import { getCurrentUser } from "@/lib/auth/session";
import { getSql } from "@/lib/db";
import { getExamResultsSummary } from "@/lib/db/phase5b";
import { isParentLinkedToStudent } from "@/lib/db/stage3";
import { getTeacherAssignments, matchesTeacherAssignment } from "@/lib/db/teachers";
import { ReportCardView } from "@/components/shared/ReportCardView";

export default async function ReportCardPage({
  params,
  searchParams,
}: {
  params: Promise<{ examId: string }>;
  searchParams: Promise<{ studentId?: string }>;
}) {
  const user = await getCurrentUser();
  if (!user) redirect("/login");
  if (user.mustChangePassword) redirect("/change-password");

  const { examId } = await params;
  const sp = await searchParams;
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
  if (!exam) notFound();

  const isAdmin = user.role === "OWNER" || user.role === "ADMIN";
  let targetStudentId = (sp.studentId ?? "").trim();
  let publishedOnly = true;

  if (user.role === "STUDENT") {
    targetStudentId = user.id;
    if (exam.status !== "PUBLISHED") notFound();
  } else if (user.role === "PARENT") {
    if (!targetStudentId || !(await isParentLinkedToStudent(user.id, targetStudentId, true))) {
      notFound();
    }
    if (exam.status !== "PUBLISHED") notFound();
  } else if (user.role === "TEACHER") {
    const assignments = await getTeacherAssignments(user.id, true);
    if (!matchesTeacherAssignment(assignments, exam.course_id, exam.batch_id)) notFound();
    publishedOnly = false;
  } else if (isAdmin) {
    publishedOnly = false;
  } else {
    notFound();
  }

  if (!targetStudentId) notFound();
  const allResults = await getExamResultsSummary(examId, publishedOnly);
  const result = allResults.find((r) => r.studentUserId === targetStudentId);
  if (!result) notFound();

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

  return (
    <ReportCardView
      data={{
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
          rank: exam.publish_rankings || isAdmin || user.role === "TEACHER" ? result.rank : null,
        },
        attendance: {
          presentDays: present,
          absentDays: absent,
          totalDays,
          percentage: totalDays > 0 ? Math.round((present / totalDays) * 100) : null,
        },
      }}
    />
  );
}
