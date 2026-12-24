import { getCurrentUser } from "@/lib/auth/session";
import { getPublicAnnouncements, getPublicSiteContent } from "@/lib/db/public";
import { PublicShell } from "@/components/public/PublicShell";
import { PublicAnnouncementsView } from "@/components/public/PublicAnnouncementsView";

export default async function PublicAnnouncementsPage() {
  const [user, items, siteContent] = await Promise.all([
    getCurrentUser(),
    getPublicAnnouncements(40),
    getPublicSiteContent(),
  ]);
  return (
    <PublicShell sessionRole={user?.role ?? null} siteContent={siteContent}>
      <PublicAnnouncementsView items={items} />
    </PublicShell>
  );
}
