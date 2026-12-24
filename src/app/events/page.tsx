import { getCurrentUser } from "@/lib/auth/session";
import { getPublicEvents, getPublicSiteContent } from "@/lib/db/public";
import { PublicShell } from "@/components/public/PublicShell";
import { PublicEventsView } from "@/components/public/PublicEventsView";

export default async function PublicEventsPage() {
  const user = await getCurrentUser();
  const items = getPublicEvents(40);
  const siteContent = getPublicSiteContent();
  return (
    <PublicShell sessionRole={user?.role ?? null} siteContent={siteContent}>
      <PublicEventsView items={items} />
    </PublicShell>
  );
}
