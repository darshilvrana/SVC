import { requireRole } from "@/lib/auth/session";
import { listLeaveRequestsForUser } from "@/lib/db/stage3";
import { LeavesView } from "@/components/shared/LeavesView";

export default async function StudentLeavesPage() {
  const user = await requireRole("STUDENT");
  const items = await listLeaveRequestsForUser(user);
  return <LeavesView role={user.role} initialItems={items as never} />;
}
