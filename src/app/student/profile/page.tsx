import Link from "next/link";
import { GraduationCap, Mail, Phone, CalendarDays, IdCard, Settings } from "lucide-react";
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
    <div className="mx-auto max-w-5xl space-y-6 animate-svc-enter">
      <PageHeader
        title={t.student.profileTitle}
        subtitle={t.student.profileSubtitle}
        badge={<Badge variant="indigo">{t.common.readOnly}</Badge>}
        action={
          <Link
            href="/student/settings"
            className="inline-flex min-h-[42px] items-center gap-2 rounded-xl border border-[#CBD5E1] bg-white px-4 text-xs font-bold text-[#0B1B5B] shadow-xs hover:border-[#0B1B5B]/35 hover:bg-[#E0E7FF]/35 svc-focus"
          >
            <Settings className="h-4 w-4 text-[#0B1B5B]" aria-hidden="true" />
            <span>{t.student.settingsTitle}</span>
          </Link>
        }
      />

      <div className="grid grid-cols-1 gap-5 lg:grid-cols-3">
        {/* Digital Student ID Identity Card (GPU-free radial glow) */}
        <div className="relative overflow-hidden rounded-3xl bg-svc-gradient-deep flex flex-col items-center justify-center text-center gap-4 p-7 text-white shadow-[0_18px_40px_-16px_rgba(11,27,91,0.48)]">
          <span
            className="pointer-events-none absolute inset-x-0 top-0 h-[2px] bg-gradient-to-r from-transparent via-[#F4B400]/80 to-transparent"
            aria-hidden="true"
          />
          <div
            className="svc-glow-gold pointer-events-none absolute -top-14 -right-14 h-44 w-44 rounded-full opacity-55"
            aria-hidden="true"
          />
          <div className="relative flex h-24 w-24 items-center justify-center rounded-3xl border-2 border-[#F4B400]/75 bg-white/12 text-3xl font-extrabold text-[#FDE68A] shadow-lg ring-4 ring-[#F4B400]/15">
            {getInitials(user.fullName)}
          </div>
          <div className="relative space-y-1">
            <h2 className="text-xl font-extrabold text-white">{user.fullName}</h2>
            <p className="inline-block rounded-full border border-white/15 bg-white/10 px-3 py-0.5 font-mono text-xs font-semibold text-[#FDE68A] svc-num">
              {user.studentCode || user.username}
            </p>
          </div>
          <Badge variant="success">{t.common.active}</Badge>
        </div>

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
                    <span className="flex h-7 w-7 items-center justify-center rounded-lg bg-[#F1F5F9] text-[#0B1B5B]">
                      <Icon className="h-3.5 w-3.5" aria-hidden="true" />
                    </span>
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

        <Card accent="gold" className="lg:col-span-3">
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
                className="rounded-xl border border-[#E2E8F0] bg-[#F8FAFC] p-4 text-center transition-colors hover:border-[#0B1B5B]/25 sm:text-left"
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
