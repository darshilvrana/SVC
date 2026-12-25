import { requireRole } from "@/lib/auth/session";
import { listDocumentsForUser } from "@/lib/db/stage3";
import { DocumentsView } from "@/components/shared/DocumentsView";

export default async function StudentDocumentsPage() {
  const user = await requireRole("STUDENT");
  const items = await listDocumentsForUser(user);
  return <DocumentsView role={user.role} initialItems={items as never} />;
}
