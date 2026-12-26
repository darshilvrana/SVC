import Link from "next/link";
import {
  BookOpen,
  GraduationCap,
  CalendarDays,
  Layers,
  Clock,
  FolderOpen,
  FileText,
  BookMarked,
} from "lucide-react";
import { getRequestLocale, requireRole } from "@/lib/auth/session";
import { getDictionary } from "@/lib/i18n";
import { Card, EmptyState, PageHeader } from "@/components/ui/primitives";

export default async function StudentMyClassPage() {
  const [user, locale] = await Promise.all([requireRole("STUDENT"), getRequestLocale()]);
  const t = getDictionary(locale);

  const enrollmentCards = [
    { label: t.common.category, value: user.categoryName || t.common.notAssigned, icon: Layers, accent: "indigo" as const },
    { label: t.common.course, value: user.courseName || t.common.notAssigned, icon: GraduationCap, accent: "gold" as const },
    { label: t.common.batch, value: user.batchName || t.common.notAssigned, icon: BookOpen, accent: "purple" as const },
    { label: t.common.academicYear, value: user.academicYear || "2026-27", icon: CalendarDays, accent: "indigo" as const },
  ];

  const shortcuts = [
    { href: "/student/timetable", label: t.nav.student.timetable, icon: Clock, tone: "bg-[#E0E7FF] text-[#0B1B5B]" },
    { href: "/student/assignments", label: t.stage3.assignmentsNav, icon: FileText, tone: "bg-[#FEF3C7] text-[#B45309]" },
    { href: "/student/materials", label: t.nav.student.materials, icon: FolderOpen, tone: "bg-[#EDE9FE] text-[#6D28D9]" },
    { href: "/student/chapters", label: t.phase5b.chaptersNav, icon: BookMarked, tone: "bg-[#D1FAE5] text-[#047857]" },
  ];

  return (
    <div className="space-y-6">
      <PageHeader title={t.student.myClassTitle} subtitle={t.student.myClassSubtitle} />

      <div className="grid grid-cols-2 gap-3 sm:gap-4 lg:grid-cols-4">
        {enrollmentCards.map((c) => {
          const Icon = c.icon;
          return (
            <Card
              key={c.label}
              accent={c.accent}
              hoverable
              className="flex flex-col items-center justify-center gap-2 p-4 text-center sm:flex-row sm:items-start sm:justify-between sm:text-left"
            >
              <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-[#E0E7FF] text-[#0B1B5B] sm:order-2">
                <Icon className="h-5 w-5" aria-hidden="true" />
              </span>
              <div className="min-w-0 sm:order-1">
                <p className="text-[10.5px] font-semibold uppercase tracking-wide text-[#64748B]">
                  {c.label}
                </p>
                <p className="mt-1 text-sm sm:text-base font-extrabold text-[#0B1B5B] leading-tight">
                  {c.value}
                </p>
              </div>
            </Card>
          );
        })}
      </div>

      {/* Centered Premium Quick-Link Tiles (no truncated labels on mobile) */}
      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        {shortcuts.map((s) => {
          const Icon = s.icon;
          return (
            <Link
              key={s.href}
              href={s.href}
              className="group svc-card svc-card-hover flex min-h-[104px] flex-col items-center justify-center gap-2.5 px-3 py-4 text-center svc-focus"
            >
              <span
                className={`flex h-11 w-11 shrink-0 items-center justify-center rounded-2xl transition-transform duration-200 group-hover:scale-105 ${s.tone}`}
              >
                <Icon className="h-5 w-5" aria-hidden="true" />
              </span>
              <span className="text-xs sm:text-sm font-bold text-[#0F172A] leading-snug group-hover:text-[#0B1B5B]">
                {s.label}
              </span>
            </Link>
          );
        })}
      </div>

      <EmptyState
        icon={<BookOpen className="h-6 w-6" />}
        title={t.common.subjects}
        description={t.common.noDataBody}
      />
    </div>
  );
}
