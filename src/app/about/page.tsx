import { getCurrentUser } from "@/lib/auth/session";
import { getPublicSiteContent } from "@/lib/db/public";
import { PublicShell } from "@/components/public/PublicShell";
import { PublicAboutView } from "@/components/public/PublicAboutView";

export default async function AboutPage() {
  const user = await getCurrentUser();
  const siteContent = getPublicSiteContent();
  return (
    <PublicShell sessionRole={user?.role ?? null} siteContent={siteContent}>
      <PublicAboutView siteContent={siteContent} />
    </PublicShell>
  );
}
