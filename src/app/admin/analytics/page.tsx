import { requireRole } from "@/lib/auth/session";
import { getPerformanceAnalytics } from "@/lib/db/phase5b";
import { AnalyticsView } from "@/components/shared/AnalyticsView";

export default async function AdminAnalyticsPage() {
  const user = await requireRole("ADMIN");
  const data = await getPerformanceAnalytics(user);
  return <AnalyticsView data={data} />;
}
