import { requireRole } from "@/lib/auth/session";
import { getPerformanceAnalytics } from "@/lib/db/phase5b";
import { AnalyticsView } from "@/components/shared/AnalyticsView";

export default async function StudentAnalyticsPage() {
  const user = await requireRole("STUDENT");
  const data = await getPerformanceAnalytics(user);
  return <AnalyticsView data={data} />;
}
