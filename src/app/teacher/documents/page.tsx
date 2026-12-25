import { requireRole } from "@/lib/auth/session";
import { listDocumentsForUser } from "@/lib/db/stage3";
import { DocumentsView } from "@/components/shared/DocumentsView";

export default async function TeacherDocumentsPage() {
  const user = await requireRole("TEACHER");
  const items = await listDocumentsForUser(user);
  return <DocumentsView role={user.role} initialItems={items as never} />;
}
