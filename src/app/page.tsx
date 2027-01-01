import { getCurrentUser } from "@/lib/auth/session";
import { getCachedPublicCatalog } from "@/lib/db/queries";
import {
  getCachedPublicAnnouncements,
  getCachedPublicEvents,
  getCachedPublicSiteContent,
} from "@/lib/db/public";
import { PublicShell } from "@/components/public/PublicShell";
import { PublicHomeView } from "@/components/public/PublicHomeView";

// Public content helpers are individually cached (60s TTL) with bounded DB timeouts;
// transient errors reject inside unstable_cache so empty fallbacks are never cached.
// Authenticated session state (getCurrentUser) is NEVER cached publicly.
export default async function HomePage() {
  const [user, categories, announcements, events, siteContent] = await Promise.all([
    getCurrentUser(),
    getCachedPublicCatalog(),
    getCachedPublicAnnouncements(4),
    getCachedPublicEvents(4),
    getCachedPublicSiteContent(),
  ]);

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
