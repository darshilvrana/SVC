import { getRequestLocale } from "@/lib/auth/session";
import { getDictionary } from "@/lib/i18n";
import { getEducationCatalog } from "@/lib/db/queries";
import { PageHeader } from "@/components/ui/primitives";
import { ClassesDirectory } from "@/components/shared/ClassesDirectory";

export default async function StudentAllClassesPage() {
  const locale = await getRequestLocale();
  const t = getDictionary(locale);
  const categories = getEducationCatalog();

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
