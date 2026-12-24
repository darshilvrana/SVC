import { requireRole } from "@/lib/auth/session";
import { getRequestLocale } from "@/lib/auth/session";
import { getDictionary } from "@/lib/i18n";
import { formatDate, getInitials } from "@/lib/utils";
import { Badge, Card, PageHeader } from "@/components/ui/primitives";

export default async function StudentProfilePage() {
  const [user, locale] = await Promise.all([requireRole("STUDENT"), getRequestLocale()]);
  const t = getDictionary(locale);

  const personalRows = [
    { label: t.student.fullName, value: user.fullName },
    { label: t.student.studentId, value: user.studentCode || user.username },
    { label: t.student.phone, value: user.phone || t.common.notSet },
    { label: t.student.email, value: user.email || t.common.notSet },
    {
      label: t.student.joinedDate,
      value: user.joinedAt ? formatDate(user.joinedAt, locale) : t.common.notSet,
    },
  ];

  const academicRows = [
    { label: t.common.category, value: user.categoryName || t.common.notAssigned },
    { label: t.common.course, value: user.courseName || t.common.notAssigned },
    { label: t.common.batch, value: user.batchName || t.common.notAssigned },
    { label: t.common.academicYear, value: user.academicYear || "2026-27" },
    { label: t.common.status, value: t.common.active },
  ];

  return (
    <div>
      <PageHeader
        title={t.student.profileTitle}
        subtitle={t.student.profileSubtitle}
        badge={<Badge variant="indigo">{t.common.readOnly}</Badge>}
      />

      <div className="grid grid-cols-1 gap-5 lg:grid-cols-3">
        <Card className="flex flex-col items-center text-center gap-3">
          <div className="flex h-20 w-20 items-center justify-center rounded-2xl bg-svc-gradient text-2xl font-extrabold text-[#F4B400] shadow-md">
            {getInitials(user.fullName)}
          </div>
          <div>
            <h2 className="text-lg font-bold text-[#0B1B5B]">{user.fullName}</h2>
            <p className="text-xs font-medium text-[#64748B]">
              {user.studentCode || user.username}
            </p>
          </div>
          <Badge variant="success">{t.common.active}</Badge>
        </Card>

        <Card className="lg:col-span-2">
          <h2 className="mb-4 text-base font-bold text-[#0B1B5B]">{t.student.personalInfo}</h2>
          <dl className="divide-y divide-[#E2E8F0]">
            {personalRows.map((row) => (
              <div key={row.label} className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-1 py-3">
                <dt className="text-xs font-medium text-[#64748B]">{row.label}</dt>
                <dd className="text-sm font-semibold text-[#0F172A]">{row.value}</dd>
              </div>
            ))}
          </dl>
        </Card>

        <Card className="lg:col-span-3">
          <h2 className="mb-4 text-base font-bold text-[#0B1B5B]">{t.student.academicInfo}</h2>
          <dl className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-5">
            {academicRows.map((row) => (
              <div key={row.label} className="rounded-xl border border-[#E2E8F0] bg-[#F8FAFC] p-3.5">
                <dt className="text-[11px] font-medium text-[#64748B]">{row.label}</dt>
                <dd className="mt-1 text-sm font-bold text-[#0B1B5B]">{row.value}</dd>
              </div>
            ))}
          </dl>
        </Card>
      </div>
    </div>
  );
}
