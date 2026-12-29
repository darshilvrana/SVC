import { getCurrentUser, getRequestLocale } from "@/lib/auth/session";
import { getEducationCatalog } from "@/lib/db/queries";
import { getPublicSiteContent } from "@/lib/db/public";
import { PublicShell } from "@/components/public/PublicShell";
import { PublicAdmissionForm } from "@/components/public/PublicAdmissionForm";

export default async function PublicAdmissionPage() {
  const [user, locale, categories, siteContent] = await Promise.all([
    getCurrentUser(),
    getRequestLocale(),
    getEducationCatalog(false),
    getPublicSiteContent(),
  ]);

  const courses = categories.flatMap((cat) =>
    cat.courses.map((c) => ({
      id: c.id,
      code: c.code,
      name: c.name[locale] || c.name.en,
      categoryName: cat.name[locale] || cat.name.en,
    }))
  );

  return (
    <PublicShell sessionRole={user?.role ?? null} siteContent={siteContent}>
      <PublicAdmissionForm courses={courses} />
    </PublicShell>
  );
}
