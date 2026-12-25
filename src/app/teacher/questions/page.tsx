import { requireRole } from "@/lib/auth/session";
import { getSql } from "@/lib/db";
import { listQuestionsForUser } from "@/lib/db/phase5b";
import { QuestionBankView } from "@/components/shared/QuestionBankView";

export default async function TeacherQuestionsPage() {
  const user = await requireRole("TEACHER");
  const sql = getSql();
  const [items, courses, subjects] = await Promise.all([
    listQuestionsForUser(user),
    sql<{ id: string; name_en: string }[]>`
      SELECT DISTINCT c.id, c.name_en
      FROM courses c
      JOIN teacher_assignments ta ON ta.course_id = c.id
      WHERE ta.teacher_user_id = ${user.id} AND ta.is_active = TRUE
      ORDER BY c.name_en ASC
    `,
    sql<{ id: string; course_id: string; name_en: string }[]>`
      SELECT id, course_id, name_en FROM subjects WHERE is_active = TRUE ORDER BY name_en ASC
    `,
  ]);
  return (
    <QuestionBankView
      initialItems={items as never}
      courses={courses.map((c) => ({ ...c }))}
      subjects={subjects.map((s) => ({ ...s }))}
    />
  );
}
