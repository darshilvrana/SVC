import { getAdminDashboardStats } from "@/lib/db/queries";
import { AdminFeesView } from "@/components/admin/AdminFeesView";

export default async function AdminFeesPage() {
  const stats = await getAdminDashboardStats();
  return (
    <AdminFeesView
      totalExpected={stats.totalExpectedFees}
      totalCollected={stats.totalCollectedFees}
      outstanding={stats.outstandingFees}
    />
  );
}
