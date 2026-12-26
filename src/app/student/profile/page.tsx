import { GraduationCap, Mail, Phone, CalendarDays, IdCard } from "lucide-react";
import { getRequestLocale, requireRole } from "@/lib/auth/session";
import { getDictionary } from "@/lib/i18n";
import { formatDate, getInitials } from "@/lib/utils";
import { Badge, Card, PageHeader } from "@/components/ui/primitives";

export default async function StudentProfilePage() {
  const [user, locale] = await Promise.all([requireRole("STUDENT"), getRequestLocale()]);
  const t = getDictionary(locale);

  const personalRows = [
    { label: t.student.fullName, value: user.fullName, icon: GraduationCap },
    { label: t.student.studentId, value: user.studentCode || user.username, icon: IdCard },
    { label: t.student.phone, value: user.phone || t.common.notSet, icon: Phone },
    { label: t.student.email, value: user.email || t.common.notSet, icon: Mail },
    {
      label: t.student.joinedDate,
      value: user.joinedAt ? formatDate(user.joinedAt, locale) : t.common.notSet,
      icon: CalendarDays,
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
    <div className="mx-auto max-w-5xl space-y-6">
      <PageHeader
        title={t.student.profileTitle}
        subtitle={t.student.profileSubtitle}
        badge={<Badge variant="indigo">{t.common.readOnly}</Badge>}
      />

      <div className="grid grid-cols-1 gap-5 lg:grid-cols-3">
        <Card accent="gold" className="relative overflow-hidden flex flex-col items-center justify-center text-center gap-4 p-6">
          <div
            className="pointer-events-none absolute -top-12 h-32 w-32 rounded-full bg-[#F4B400]/15 blur-2xl"
            aria-hidden="true"
          />
          <div className="relative flex h-24 w-24 items-center justify-center rounded-3xl bg-svc-gradient text-3xl font-extrabold text-[#F4B400] shadow-lg ring-4 ring-[#F4B400]/20">
            {getInitials(user.fullName)}
          </div>
          <div className="relative">
            <h2 className="text-xl font-extrabold text-[#0B1B5B]">{user.fullName}</h2>
            <p className="mt-1 font-mono text-xs font-semibold text-[#64748B]">
              {user.studentCode || user.username}
            </p>
          </div>
          <Badge variant="success">{t.common.active}</Badge>
        </Card>

        <Card accent="indigo" className="lg:col-span-2">
          <div className="mb-4 flex flex-col items-center gap-1.5 text-center">
            <h2 className="text-base font-extrabold tracking-tight text-[#0B1B5B]">
              {t.student.personalInfo}
            </h2>
            <span
              className="h-0.5 w-10 rounded-full bg-gradient-to-r from-[#0B1B5B] via-[#F4B400] to-[#8B5CF6]"
              aria-hidden="true"
            />
          </div>
          <dl className="divide-y divide-[#E2E8F0]">
            {personalRows.map((row) => {
              const Icon = row.icon;
              return (
                <div
                  key={row.label}
                  className="flex flex-col items-center gap-1.5 py-3.5 text-center sm:flex-row sm:items-center sm:justify-between sm:text-left"
                >
                  <dt className="flex items-center justify-center gap-2 text-xs font-semibold text-[#64748B] sm:justify-start">
                    <Icon className="h-4 w-4 text-[#0B1B5B]/70" aria-hidden="true" />
                    <span>{row.label}</span>
                  </dt>
                  <dd className="text-sm font-bold text-[#0F172A] break-all sm:text-right">
                    {row.value}
                  </dd>
                </div>
              );
            })}
          </dl>
        </Card>

        <Card className="lg:col-span-3">
          <div className="mb-4 flex flex-col items-center gap-1.5 text-center">
            <h2 className="text-base font-extrabold tracking-tight text-[#0B1B5B]">
              {t.student.academicInfo}
            </h2>
            <span
              className="h-0.5 w-10 rounded-full bg-gradient-to-r from-[#0B1B5B] via-[#F4B400] to-[#8B5CF6]"
              aria-hidden="true"
            />
          </div>
          <dl className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-5">
            {academicRows.map((row) => (
              <div
                key={row.label}
                className="rounded-xl border border-[#E2E8F0] bg-[#F8FAFC] p-4 text-center transition-colors hover:border-[#0B1B5B]/20 sm:text-left"
              >
                <dt className="text-[11px] font-semibold uppercase tracking-wide text-[#64748B]">
                  {row.label}
                </dt>
                <dd className="mt-1.5 text-sm font-extrabold text-[#0B1B5B]">{row.value}</dd>
              </div>
            ))}
          </dl>
        </Card>
      </div>
    </div>
  );
}
