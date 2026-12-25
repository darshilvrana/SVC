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
  ArrowRight,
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
    { href: "/student/timetable", label: t.nav.student.timetable, icon: Clock },
    { href: "/student/assignments", label: t.stage3.assignmentsNav, icon: FileText },
    { href: "/student/materials", label: t.nav.student.materials, icon: FolderOpen },
    { href: "/student/chapters", label: t.phase5b.chaptersNav, icon: BookMarked },
  ];

  return (
    <div className="space-y-6">
      <PageHeader title={t.student.myClassTitle} subtitle={t.student.myClassSubtitle} />

      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
        {enrollmentCards.map((c) => {
          const Icon = c.icon;
          return (
            <Card key={c.label} accent={c.accent} hoverable className="flex items-start justify-between gap-3">
              <div className="min-w-0">
                <p className="text-[11px] font-semibold uppercase tracking-wide text-[#64748B]">
                  {c.label}
                </p>
                <p className="mt-1.5 text-sm sm:text-base font-extrabold text-[#0B1B5B] truncate">
                  {c.value}
                </p>
              </div>
              <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-[#E0E7FF] text-[#0B1B5B]">
                <Icon className="h-5 w-5" aria-hidden="true" />
              </span>
            </Card>
          );
        })}
      </div>

      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        {shortcuts.map((s) => {
          const Icon = s.icon;
          return (
            <Link
              key={s.href}
              href={s.href}
              className="group svc-card svc-card-hover flex min-h-[58px] items-center justify-between gap-2 px-4 py-3 svc-focus"
            >
              <span className="flex items-center gap-2.5 min-w-0">
                <Icon className="h-4 w-4 shrink-0 text-[#0B1B5B]" aria-hidden="true" />
                <span className="text-xs sm:text-sm font-bold text-[#0F172A] truncate">
                  {s.label}
                </span>
              </span>
              <ArrowRight className="h-4 w-4 shrink-0 text-[#94A3B8] transition-transform group-hover:translate-x-0.5 group-hover:text-[#0B1B5B]" aria-hidden="true" />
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
