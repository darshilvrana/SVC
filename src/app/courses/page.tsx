import { getCurrentUser } from "@/lib/auth/session";
import { getEducationCatalog } from "@/lib/db/queries";
import { getPublicSiteContent } from "@/lib/db/public";
import { PublicShell } from "@/components/public/PublicShell";
import { PublicCoursesView } from "@/components/public/PublicCoursesView";

export default async function CoursesPage() {
  const user = await getCurrentUser();
  const categories = getEducationCatalog(false);
  const siteContent = getPublicSiteContent();
  return (
    <PublicShell sessionRole={user?.role ?? null} siteContent={siteContent}>
      <PublicCoursesView categories={categories} />
    </PublicShell>
  );
}
