import { getCurrentUser } from "@/lib/auth/session";
import { getCachedPublicAnnouncements, getCachedPublicSiteContent } from "@/lib/db/public";
import { PublicShell } from "@/components/public/PublicShell";
import { PublicAnnouncementsView } from "@/components/public/PublicAnnouncementsView";

export default async function PublicAnnouncementsPage() {
  const [user, items, siteContent] = await Promise.all([
    getCurrentUser(),
    getCachedPublicAnnouncements(40),
    getCachedPublicSiteContent(),
  ]);
  return (
    <PublicShell sessionRole={user?.role ?? null} siteContent={siteContent}>
      <PublicAnnouncementsView items={items} />
    </PublicShell>
  );
}
