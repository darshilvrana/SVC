import { requireRole } from "@/lib/auth/session";
import { getRecentAuditLogs } from "@/lib/db/queries";
import { AdminSettingsView } from "@/components/admin/AdminSettingsView";

export default async function AdminSettingsPage() {
  await requireRole("ADMIN");
  const recentLogs = await getRecentAuditLogs(20);
  return <AdminSettingsView recentLogs={recentLogs} />;
}
