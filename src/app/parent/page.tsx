import { requireRole } from "@/lib/auth/session";
import { PortalFoundationView } from "@/components/shared/PortalFoundationView";

export default async function ParentDashboardPage() {
  const user = await requireRole("PARENT");
  return <PortalFoundationView portal="parent" userName={user.fullName} />;
}
