import { getAdminDashboardStats } from "@/lib/db/queries";
import { AdminFeesView } from "@/components/admin/AdminFeesView";

export default function AdminFeesPage() {
  const stats = getAdminDashboardStats();
  return (
    <AdminFeesView
      totalExpected={stats.totalExpectedFees}
      totalCollected={stats.totalCollectedFees}
      outstanding={stats.outstandingFees}
    />
  );
}
