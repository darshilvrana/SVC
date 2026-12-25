import { requireRole } from "@/lib/auth/session";
import { listChaptersForUser } from "@/lib/db/phase5b";
import { ChaptersView } from "@/components/shared/ChaptersView";

export default async function TeacherChaptersPage() {
  const user = await requireRole("TEACHER");
  const items = await listChaptersForUser(user);
  return <ChaptersView role={user.role} initialItems={items as never} />;
}
