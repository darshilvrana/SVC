import { BookOpen } from "lucide-react";
import { getRequestLocale, requireRole } from "@/lib/auth/session";
import { getDictionary } from "@/lib/i18n";
import { Card, EmptyState, PageHeader } from "@/components/ui/primitives";

export default async function StudentMyClassPage() {
  const [user, locale] = await Promise.all([requireRole("STUDENT"), getRequestLocale()]);
  const t = getDictionary(locale);

  return (
    <div>
      <PageHeader title={t.student.myClassTitle} subtitle={t.student.myClassSubtitle} />

      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4 mb-6">
        <Card>
          <p className="text-xs font-medium text-[#64748B]">{t.common.category}</p>
          <p className="mt-1 text-sm font-bold text-[#0B1B5B]">
            {user.categoryName || t.common.notAssigned}
          </p>
        </Card>
        <Card>
          <p className="text-xs font-medium text-[#64748B]">{t.common.course}</p>
          <p className="mt-1 text-sm font-bold text-[#0B1B5B]">
            {user.courseName || t.common.notAssigned}
          </p>
        </Card>
        <Card>
          <p className="text-xs font-medium text-[#64748B]">{t.common.batch}</p>
          <p className="mt-1 text-sm font-bold text-[#0B1B5B]">
            {user.batchName || t.common.notAssigned}
          </p>
        </Card>
        <Card>
          <p className="text-xs font-medium text-[#64748B]">{t.common.academicYear}</p>
          <p className="mt-1 text-sm font-bold text-[#0B1B5B]">
            {user.academicYear || "2026-27"}
          </p>
        </Card>
      </div>

      <Card>
        <h2 className="mb-4 text-base font-bold text-[#0B1B5B]">{t.common.subjects}</h2>
        <EmptyState
          icon={<BookOpen className="h-5 w-5" />}
          title={t.common.noDataTitle}
          description={t.common.noDataBody}
        />
      </Card>
    </div>
  );
}
