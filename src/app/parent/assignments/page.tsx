import { requireRole } from "@/lib/auth/session";
import { listAssignmentsForUser } from "@/lib/db/stage3";
import { AssignmentsView } from "@/components/shared/AssignmentsView";

export default async function ParentAssignmentsPage() {
  const user = await requireRole("PARENT");
  const items = await listAssignmentsForUser(user);
  return <AssignmentsView role={user.role} initialItems={items as never} />;
}
