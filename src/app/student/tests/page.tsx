import { requireRole } from "@/lib/auth/session";
import { listOnlineTestsForUser } from "@/lib/db/phase5b";
import { OnlineTestsView } from "@/components/shared/OnlineTestsView";

export default async function StudentTestsPage() {
  const user = await requireRole("STUDENT");
  const items = await listOnlineTestsForUser(user);
  return <OnlineTestsView role={user.role} initialItems={items as never} />;
}
