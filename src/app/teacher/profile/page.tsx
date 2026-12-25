import { notFound } from "next/navigation";
import { requireRole } from "@/lib/auth/session";
import { getTeacherDetail } from "@/lib/db/teachers";
import { TeacherProfileView } from "@/components/teacher/TeacherProfileView";

export default async function TeacherProfilePage() {
  const user = await requireRole("TEACHER");
  const teacher = await getTeacherDetail(user.id);
  if (!teacher) notFound();
  return <TeacherProfileView teacher={teacher} />;
}
