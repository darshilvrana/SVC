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
  ClipboardCheck,
} from "lucide-react";
import { getRequestLocale, requireRole } from "@/lib/auth/session";
import { getDictionary } from "@/lib/i18n";
import { EmptyState, PageHeader } from "@/components/ui/primitives";

export default async function StudentMyClassPage() {
  const [user, locale] = await Promise.all([requireRole("STUDENT"), getRequestLocale()]);
  const t = getDictionary(locale);

  const enrollmentCards = [
    { label: t.common.category, value: user.categoryName || t.common.notAssigned, icon: Layers },
    { label: t.common.course, value: user.courseName || t.common.notAssigned, icon: GraduationCap },
    { label: t.common.batch, value: user.batchName || t.common.notAssigned, icon: BookOpen },
    { label: t.common.academicYear, value: user.academicYear || "2026-27", icon: CalendarDays },
  ];

  const shortcuts = [
    { href: "/student/timetable", label: t.nav.student.timetable, icon: Clock, tone: "bg-[#E0E7FF] text-[#0B1B5B]" },
    { href: "/student/attendance", label: t.nav.student.attendance, icon: ClipboardCheck, tone: "bg-[#F3E8FF] text-[#6D28D9]" },
    { href: "/student/assignments", label: t.stage3.assignmentsNav, icon: FileText, tone: "bg-[#FEF3C7] text-[#B45309]" },
    { href: "/student/exams", label: t.phase5b.examsNav, icon: GraduationCap, tone: "bg-[#EFF6FF] text-[#1D4ED8]" },
    { href: "/student/materials", label: t.nav.student.materials, icon: FolderOpen, tone: "bg-[#EDE9FE] text-[#6D28D9]" },
    { href: "/student/chapters", label: t.phase5b.chaptersNav, icon: BookMarked, tone: "bg-[#D1FAE5] text-[#047857]" },
  ];

  return (
    <div className="space-y-6 animate-svc-enter">
      <PageHeader title={t.student.myClassTitle} subtitle={t.student.myClassSubtitle} />

      {/* Editorial Enrollment Summary Banner */}
      <div className="relative overflow-hidden rounded-3xl bg-svc-gradient-deep p-5 text-white shadow-[0_18px_40px_-16px_rgba(11,27,91,0.45)] sm:p-7">
        <span
          className="pointer-events-none absolute inset-x-0 top-0 h-[2px] bg-gradient-to-r from-transparent via-[#F4B400]/80 to-transparent"
          aria-hidden="true"
        />
        <div
          className="svc-glow-gold pointer-events-none absolute -right-12 -top-12 h-48 w-48 rounded-full opacity-50"
          aria-hidden="true"
        />
        <div className="relative z-10 grid grid-cols-2 gap-3 lg:grid-cols-4">
          {enrollmentCards.map((c) => {
            const Icon = c.icon;
            return (
              <div
                key={c.label}
                className="rounded-2xl border border-white/14 bg-white/9 p-4 text-center sm:text-left"
              >
                <span className="mx-auto sm:mx-0 flex h-9 w-9 items-center justify-center rounded-xl bg-white/12 text-[#FDE68A]">
                  <Icon className="h-4.5 w-4.5" aria-hidden="true" />
                </span>
                <p className="mt-2.5 text-[10px] font-bold uppercase tracking-wider text-[#FDE68A]/90">
                  {c.label}
                </p>
                <p className="mt-0.5 text-sm sm:text-base font-extrabold text-white leading-tight">
                  {c.value}
                </p>
              </div>
            );
          })}
        </div>
      </div>

      {/* Centered Premium Quick-Link Tiles */}
      <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-6">
        {shortcuts.map((s) => {
          const Icon = s.icon;
          return (
            <Link
              key={s.href}
              href={s.href}
              className="group svc-card svc-card-hover flex min-h-[100px] flex-col items-center justify-center gap-2.5 px-3 py-4 text-center svc-focus"
            >
              <span
                className={`flex h-11 w-11 shrink-0 items-center justify-center rounded-2xl transition-transform duration-200 group-hover:scale-105 ${s.tone}`}
              >
                <Icon className="h-5 w-5" aria-hidden="true" />
              </span>
              <span className="text-xs font-bold text-[#0F172A] leading-snug group-hover:text-[#0B1B5B]">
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
