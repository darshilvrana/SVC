import { getCurrentUser } from "@/lib/auth/session";
import { getEducationCatalog } from "@/lib/db/queries";
import { getPublicAnnouncements, getPublicEvents, getPublicSiteContent } from "@/lib/db/public";
import { PublicShell } from "@/components/public/PublicShell";
import { PublicHomeView } from "@/components/public/PublicHomeView";

export default async function HomePage() {
  const user = await getCurrentUser();
  const categories = getEducationCatalog(false);
  const announcements = getPublicAnnouncements(4);
  const events = getPublicEvents(4);
  const siteContent = getPublicSiteContent();

  return (
    <PublicShell sessionRole={user?.role ?? null} siteContent={siteContent}>
      <PublicHomeView
        categories={categories}
        announcements={announcements}
        events={events}
        siteContent={siteContent}
        sessionRole={user?.role ?? null}
      />
    </PublicShell>
  );
}
