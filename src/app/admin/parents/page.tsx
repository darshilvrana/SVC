import { requireRole } from "@/lib/auth/session";
import { listParents } from "@/lib/db/stage3";
import { AdminParentsView } from "@/components/admin/AdminParentsView";

export default async function AdminParentsPage() {
  await requireRole("ADMIN");
  const items = await listParents({});
  return <AdminParentsView initialItems={items} />;
}
