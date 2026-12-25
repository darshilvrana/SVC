import { requireRole } from "@/lib/auth/session";
import { getLinkedChildren, listDocumentsForUser } from "@/lib/db/stage3";
import { DocumentsView } from "@/components/shared/DocumentsView";

export default async function ParentDocumentsPage() {
  const user = await requireRole("PARENT");
  const [items, childrenList] = await Promise.all([
    listDocumentsForUser(user),
    getLinkedChildren(user.id, true),
  ]);
  return (
    <DocumentsView
      role={user.role}
      initialItems={items as never}
      childrenOptions={childrenList}
    />
  );
}
