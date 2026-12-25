import { requireRole } from "@/lib/auth/session";
import { getLinkedChildren, listLeaveRequestsForUser } from "@/lib/db/stage3";
import { LeavesView } from "@/components/shared/LeavesView";

export default async function ParentLeavesPage() {
  const user = await requireRole("PARENT");
  const [items, childrenList] = await Promise.all([
    listLeaveRequestsForUser(user),
    getLinkedChildren(user.id, true),
  ]);
  return (
    <LeavesView
      role={user.role}
      initialItems={items as never}
      childrenOptions={childrenList}
    />
  );
}
