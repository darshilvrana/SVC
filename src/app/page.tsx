import { unstable_cache } from "next/cache";
import { getCurrentUser } from "@/lib/auth/session";
import { getEducationCatalog } from "@/lib/db/queries";
import { getPublicAnnouncements, getPublicEvents, getPublicSiteContent } from "@/lib/db/public";
import { PublicShell } from "@/components/public/PublicShell";
import { PublicHomeView } from "@/components/public/PublicHomeView";

// Cache strictly public, non-sensitive homepage data for 60s to prevent slow cold-start waterfalls.
// Authenticated session role (getCurrentUser) is NEVER cached publicly.
const getCachedPublicHomeData = unstable_cache(
  async () => {
    const [categories, announcements, events, siteContent] = await Promise.all([
      getEducationCatalog(false),
      getPublicAnnouncements(4),
      getPublicEvents(4),
      getPublicSiteContent(),
    ]);
    return { categories, announcements, events, siteContent };
  },
  ["svc-public-home-data-v1"],
  { revalidate: 60 }
);

export default async function HomePage() {
  const [user, publicData] = await Promise.all([
    getCurrentUser(),
    getCachedPublicHomeData(),
  ]);

  return (
    <PublicShell sessionRole={user?.role ?? null} siteContent={publicData.siteContent}>
      <PublicHomeView
        categories={publicData.categories}
        announcements={publicData.announcements}
        events={publicData.events}
        siteContent={publicData.siteContent}
        sessionRole={user?.role ?? null}
      />
    </PublicShell>
  );
}
