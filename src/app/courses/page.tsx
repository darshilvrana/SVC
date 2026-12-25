import { getCurrentUser } from "@/lib/auth/session";
import { getEducationCatalog } from "@/lib/db/queries";
import { getPublicSiteContent } from "@/lib/db/public";
import { PublicShell } from "@/components/public/PublicShell";
import { PublicCoursesView } from "@/components/public/PublicCoursesView";

export default async function CoursesPage({
  searchParams,
}: {
  searchParams?: Promise<{ category?: string }>;
}) {
  const sp = searchParams ? await searchParams : {};
  const user = await getCurrentUser();
  const categories = await getEducationCatalog(false);
  const siteContent = await getPublicSiteContent();

  return (
    <PublicShell sessionRole={user?.role ?? null} siteContent={siteContent}>
      <PublicCoursesView categories={categories} initialCategory={sp.category || "all"} />
    </PublicShell>
  );
}
