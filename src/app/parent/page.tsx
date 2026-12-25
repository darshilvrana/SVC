import { requireRole } from "@/lib/auth/session";
import { getLinkedChildren } from "@/lib/db/stage3";
import { ParentDashboardView } from "@/components/parent/ParentDashboardView";

export default async function ParentDashboardPage() {
  const user = await requireRole("PARENT");
  const childrenList = await getLinkedChildren(user.id, true);
  return <ParentDashboardView fullName={user.fullName} childrenList={childrenList} />;
}
