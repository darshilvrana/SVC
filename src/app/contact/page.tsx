import { getCurrentUser } from "@/lib/auth/session";
import { getCachedPublicSiteContent } from "@/lib/db/public";
import { PublicShell } from "@/components/public/PublicShell";
import { PublicContactView } from "@/components/public/PublicContactView";

export default async function ContactPage() {
  const [user, siteContent] = await Promise.all([
    getCurrentUser(),
    getCachedPublicSiteContent(),
  ]);
  return (
    <PublicShell sessionRole={user?.role ?? null} siteContent={siteContent}>
      <PublicContactView siteContent={siteContent} />
    </PublicShell>
  );
}
