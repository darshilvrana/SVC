import { requireRole } from "@/lib/auth/session";
import { listExaminationsForUser } from "@/lib/db/phase5b";
import { ExamsView } from "@/components/shared/ExamsView";

export default async function ParentExamsPage() {
  const user = await requireRole("PARENT");
  const items = await listExaminationsForUser(user);
  return <ExamsView role={user.role} initialItems={items as never} />;
}
