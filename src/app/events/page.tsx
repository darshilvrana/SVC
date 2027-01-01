import { getCurrentUser } from "@/lib/auth/session";
import { getCachedPublicEvents, getCachedPublicSiteContent } from "@/lib/db/public";
import { PublicShell } from "@/components/public/PublicShell";
import { PublicEventsView } from "@/components/public/PublicEventsView";

export default async function PublicEventsPage() {
  const [user, items, siteContent] = await Promise.all([
    getCurrentUser(),
    getCachedPublicEvents(40),
    getCachedPublicSiteContent(),
  ]);
  return (
    <PublicShell sessionRole={user?.role ?? null} siteContent={siteContent}>
      <PublicEventsView items={items} />
    </PublicShell>
  );
}
