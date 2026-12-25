import { getRequestLocale, requireRole } from "@/lib/auth/session";
import { getDictionary } from "@/lib/i18n";
import { getEducationCatalog } from "@/lib/db/queries";
import { PageHeader } from "@/components/ui/primitives";
import { ClassesDirectory } from "@/components/shared/ClassesDirectory";

export default async function StudentAllClassesPage() {
  await requireRole("STUDENT");
  const [locale, categories] = await Promise.all([
    getRequestLocale(),
    getEducationCatalog(false),
  ]);
  const t = getDictionary(locale);

  return (
    <div>
      <PageHeader
        title={t.student.allClassesTitle}
        subtitle={t.student.allClassesSubtitle}
      />
      <ClassesDirectory categories={categories} />
    </div>
  );
}
