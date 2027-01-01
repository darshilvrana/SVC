import { getCurrentUser } from "@/lib/auth/session";
import { getCachedPublicCatalog } from "@/lib/db/queries";
import { getCachedPublicSiteContent } from "@/lib/db/public";
import { PublicShell } from "@/components/public/PublicShell";
import { PublicCoursesView } from "@/components/public/PublicCoursesView";

export default async function CoursesPage({
  searchParams,
}: {
  searchParams?: Promise<{ category?: string }>;
}) {
  const sp = searchParams ? await searchParams : {};
  const [user, categories, siteContent] = await Promise.all([
    getCurrentUser(),
    getCachedPublicCatalog(),
    getCachedPublicSiteContent(),
  ]);

  return (
    <PublicShell sessionRole={user?.role ?? null} siteContent={siteContent}>
      <PublicCoursesView categories={categories} initialCategory={sp.category || "all"} />
    </PublicShell>
  );
}
