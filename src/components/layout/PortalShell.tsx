"use client";

import React, { useState } from "react";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import {
  LayoutDashboard,
  User,
  BookOpen,
  GraduationCap,
  CalendarDays,
  Clock,
  Wallet,
  Megaphone,
  FolderOpen,
  ClipboardCheck,
  Settings,
  Users,
  Globe,
  Menu,
  X,
  LogOut,
  ShieldCheck,
} from "lucide-react";
import { cn, getInitials } from "@/lib/utils";
import type { SessionUser } from "@/lib/types";
import { useI18n } from "@/components/providers/I18nProvider";
import { SvcLogo } from "@/components/brand/SvcLogo";
import { LanguageSelector } from "@/components/brand/LanguageSelector";
import { useToast } from "@/components/ui/ToastProvider";

interface NavItem {
  href: string;
  label: string;
  icon: React.ComponentType<{ className?: string }>;
  mobilePrimary?: boolean;
}

export function PortalShell({
  user,
  portal,
  children,
}: {
  user: SessionUser;
  portal: "student" | "admin" | "teacher" | "parent";
  children: React.ReactNode;
}) {
  const { t } = useI18n();
  const pathname = usePathname();
  const router = useRouter();
  const { notify } = useToast();

  const [drawerOpen, setDrawerOpen] = useState(false);
  const [loggingOut, setLoggingOut] = useState(false);

  const portalHome =
    portal === "admin"
      ? "/admin"
      : portal === "teacher"
      ? "/teacher"
      : portal === "parent"
      ? "/parent"
      : "/student";

  const portalLabel =
    portal === "admin"
      ? t.brand.portalAdmin
      : portal === "teacher"
      ? t.portals.teacher.label
      : portal === "parent"
      ? t.portals.parent.label
      : t.brand.portalStudent;

  const navItems: NavItem[] =
    portal === "student"
      ? [
          { href: "/student", label: t.nav.student.dashboard, icon: LayoutDashboard, mobilePrimary: true },
          { href: "/student/my-class", label: t.nav.student.myClass, icon: BookOpen, mobilePrimary: true },
          { href: "/student/assignments", label: t.stage3.assignmentsNav, icon: BookOpen },
          { href: "/student/exams", label: t.phase5b.examsNav, icon: GraduationCap },
          { href: "/student/tests", label: t.phase5b.testsNav, icon: Clock },
          { href: "/student/analytics", label: t.phase5b.analyticsNav, icon: LayoutDashboard },
          { href: "/student/chapters", label: t.phase5b.chaptersNav, icon: BookOpen },
          { href: "/student/leaves", label: t.stage3.leavesNav, icon: CalendarDays },
          { href: "/student/documents", label: t.stage3.documentsNav, icon: FolderOpen },
          { href: "/student/timetable", label: t.nav.student.timetable, icon: Clock, mobilePrimary: true },
          { href: "/student/fees", label: t.nav.student.fees, icon: Wallet, mobilePrimary: true },
          { href: "/student/schedule", label: t.nav.student.schedule, icon: CalendarDays },
          { href: "/student/classes", label: t.nav.student.classes, icon: GraduationCap },
          { href: "/student/announcements", label: t.nav.student.announcements, icon: Megaphone },
          { href: "/student/materials", label: t.nav.student.materials, icon: FolderOpen },
          { href: "/student/attendance", label: t.nav.student.attendance, icon: ClipboardCheck },
          { href: "/student/attendance-calendar", label: t.phase5c.calendarNav, icon: CalendarDays },
          { href: "/notifications", label: t.phase5c.notificationsNav, icon: Megaphone },
          { href: "/student/profile", label: t.nav.student.profile, icon: User },
          { href: "/student/settings", label: t.nav.student.settings, icon: Settings, mobilePrimary: true },
        ]
      : portal === "admin"
      ? [
          { href: "/admin", label: t.nav.admin.dashboard, icon: LayoutDashboard, mobilePrimary: true },
          { href: "/admin/students", label: t.nav.admin.students, icon: Users, mobilePrimary: true },
          { href: "/admin/teachers", label: t.stage2.teachersNav, icon: BookOpen },
          { href: "/admin/parents", label: t.stage3.parentsNav, icon: Users },
          { href: "/admin/assignments", label: t.stage3.assignmentsNav, icon: GraduationCap },
          { href: "/admin/exams", label: t.phase5b.examsNav, icon: GraduationCap },
          { href: "/admin/questions", label: t.phase5b.questionsNav, icon: BookOpen },
          { href: "/admin/tests", label: t.phase5b.testsNav, icon: Clock },
          { href: "/admin/analytics", label: t.phase5b.analyticsNav, icon: LayoutDashboard },
          { href: "/admin/chapters", label: t.phase5b.chaptersNav, icon: BookOpen },
          { href: "/admin/leaves", label: t.stage3.leavesNav, icon: CalendarDays },
          { href: "/admin/documents", label: t.stage3.documentsNav, icon: FolderOpen },
          { href: "/admin/fees", label: t.nav.admin.fees, icon: Wallet, mobilePrimary: true },
          { href: "/admin/fee-structures", label: t.phase5c.feeStructuresNav, icon: Wallet },
          { href: "/admin/attendance-calendar", label: t.phase5c.calendarNav, icon: CalendarDays },
          { href: "/admin/id-cards", label: t.phase5c.idCardsNav, icon: User },
          { href: "/admin/certificates", label: t.phase5c.certificatesNav, icon: GraduationCap },
          { href: "/admin/audit", label: t.phase5c.auditNav, icon: ShieldCheck },
          { href: "/notifications", label: t.phase5c.notificationsNav, icon: Megaphone },
          { href: "/admin/classes", label: t.nav.admin.classes, icon: GraduationCap, mobilePrimary: true },
          { href: "/admin/timetable", label: t.nav.admin.timetable, icon: Clock },
          { href: "/admin/schedules", label: t.nav.admin.schedules, icon: CalendarDays },
          { href: "/admin/announcements", label: t.nav.admin.announcements, icon: Megaphone },
          { href: "/admin/materials", label: t.nav.admin.materials, icon: FolderOpen },
          { href: "/admin/attendance", label: t.nav.admin.attendance, icon: ClipboardCheck },
          { href: "/admin/website", label: t.pub.nav.websiteAdmin, icon: Globe },
          { href: "/admin/settings", label: t.nav.admin.settings, icon: Settings, mobilePrimary: true },
        ]
      : portal === "teacher"
      ? [
          { href: "/teacher", label: t.nav.student.dashboard, icon: LayoutDashboard, mobilePrimary: true },
          { href: "/teacher/classes", label: t.stage2.teacherPortal.myClasses, icon: BookOpen, mobilePrimary: true },
          { href: "/teacher/students", label: t.stage2.teacherPortal.myStudents, icon: Users, mobilePrimary: true },
          { href: "/teacher/assignments", label: t.stage3.assignmentsNav, icon: GraduationCap },
          { href: "/teacher/exams", label: t.phase5b.examsNav, icon: GraduationCap },
          { href: "/teacher/questions", label: t.phase5b.questionsNav, icon: BookOpen },
          { href: "/teacher/tests", label: t.phase5b.testsNav, icon: Clock },
          { href: "/teacher/chapters", label: t.phase5b.chaptersNav, icon: BookOpen },
          { href: "/teacher/leaves", label: t.stage3.leavesNav, icon: CalendarDays },
          { href: "/teacher/documents", label: t.stage3.documentsNav, icon: FolderOpen },
          { href: "/teacher/attendance", label: t.stage2.teacherPortal.attendance, icon: ClipboardCheck, mobilePrimary: true },
          { href: "/teacher/attendance-calendar", label: t.phase5c.calendarNav, icon: CalendarDays },
          { href: "/notifications", label: t.phase5c.notificationsNav, icon: Megaphone },
          { href: "/teacher/profile", label: t.stage2.teacherPortal.myProfile, icon: User, mobilePrimary: true },
        ]
      : [
          { href: "/parent", label: t.nav.student.dashboard, icon: LayoutDashboard, mobilePrimary: true },
          { href: "/parent/assignments", label: t.stage3.assignmentsNav, icon: BookOpen, mobilePrimary: true },
          { href: "/parent/fees", label: t.phase5c.feesNav, icon: Wallet, mobilePrimary: true },
          { href: "/parent/exams", label: t.phase5b.examsNav, icon: GraduationCap },
          { href: "/parent/attendance-calendar", label: t.phase5c.calendarNav, icon: CalendarDays },
          { href: "/parent/leaves", label: t.stage3.leavesNav, icon: CalendarDays, mobilePrimary: true },
          { href: "/parent/documents", label: t.stage3.documentsNav, icon: FolderOpen, mobilePrimary: true },
          { href: "/notifications", label: t.phase5c.notificationsNav, icon: Megaphone },
        ];

  const mobileTabs = navItems.filter((item) => item.mobilePrimary);

  const isActive = (href: string) => {
    if (href === "/student" || href === "/admin" || href === "/teacher" || href === "/parent") {
      return pathname === href;
    }
    return pathname === href || pathname.startsWith(`${href}/`);
  };

  async function handleLogout() {
    if (loggingOut) return;
    setLoggingOut(true);
    try {
      await fetch("/api/auth/logout", { method: "POST" });
      router.replace("/login");
      router.refresh();
    } catch {
      notify(t.auth.errors.networkError, "error");
      setLoggingOut(false);
    }
  }

  const sidebarContent = (
    <div className="flex h-full flex-col overflow-hidden bg-svc-gradient-deep text-white">
      <div className="flex shrink-0 items-center justify-between gap-2 px-4 pt-4 pb-3.5 border-b border-white/10">
        <Link
          href={portalHome}
          onClick={() => setDrawerOpen(false)}
          className="min-w-0 flex-1 overflow-hidden rounded-xl svc-focus"
        >
          <SvcLogo variant="light" layout="sidebar" showTagline />
        </Link>
        <button
          type="button"
          onClick={() => setDrawerOpen(false)}
          className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl text-white/80 hover:bg-white/10 lg:hidden svc-focus"
          aria-label={t.common.closeMenu}
        >
          <X className="h-5 w-5" />
        </button>
      </div>

      {/* Role indicator badge */}
      <div className="shrink-0 px-4 pt-3 pb-1.5">
        <div
          className={cn(
            "inline-flex w-full items-center gap-2 rounded-xl border px-3 py-1.5 text-xs font-semibold",
            portal === "admin"
              ? "border-[#F4B400]/35 bg-[#F4B400]/12 text-[#FDE68A]"
              : portal === "teacher"
              ? "border-[#38BDF8]/35 bg-[#38BDF8]/12 text-[#BAE6FD]"
              : portal === "parent"
              ? "border-[#34D399]/35 bg-[#34D399]/12 text-[#A7F3D0]"
              : "border-[#8B5CF6]/40 bg-[#8B5CF6]/20 text-[#E0E7FF]"
          )}
        >
          {portal === "admin" ? (
            <ShieldCheck className="h-3.5 w-3.5 shrink-0 text-[#F4B400]" aria-hidden="true" />
          ) : portal === "teacher" ? (
            <BookOpen className="h-3.5 w-3.5 shrink-0 text-[#7DD3FC]" aria-hidden="true" />
          ) : portal === "parent" ? (
            <Users className="h-3.5 w-3.5 shrink-0 text-[#6EE7B7]" aria-hidden="true" />
          ) : (
            <GraduationCap className="h-3.5 w-3.5 shrink-0 text-[#FDE68A]" aria-hidden="true" />
          )}
          <span className="truncate">{portalLabel}</span>
        </div>
      </div>

      {/* Navigation Links */}
      <nav
        className="min-h-0 flex-1 overflow-y-auto px-3 py-2 space-y-0.5"
        aria-label={portal}
      >
        {navItems.map((item) => {
          const active = isActive(item.href);
          const Icon = item.icon;
          return (
            <Link
              key={item.href}
              href={item.href}
              prefetch
              onClick={() => setDrawerOpen(false)}
              className={cn(
                "group relative flex min-h-[38px] items-center gap-3 rounded-xl px-3 py-1.5 text-[13.5px] font-medium transition-all svc-focus",
                active
                  ? "bg-white/14 text-white shadow-xs"
                  : "text-[#CBD5E1] hover:bg-white/8 hover:text-white"
              )}
            >
              {active && (
                <span
                  className="absolute left-0 top-1.5 bottom-1.5 w-1 rounded-r-full bg-[#F4B400]"
                  aria-hidden="true"
                />
              )}
              <Icon
                className={cn(
                  "h-[17px] w-[17px] shrink-0 transition-colors",
                  active ? "text-[#F4B400]" : "text-[#94A3B8] group-hover:text-[#FDE68A]"
                )}
              />
              <span className="truncate">{item.label}</span>
            </Link>
          );
        })}
      </nav>

      {/* Sidebar Footer */}
      <div className="shrink-0 border-t border-white/10 bg-[#07123E]/45 p-3.5">
        <div className="mb-2.5 flex items-center gap-2.5 px-1">
          <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-[#F4B400] text-[11px] font-bold text-[#0B1B5B] shadow-xs">
            {getInitials(user.fullName)}
          </div>
          <div className="min-w-0">
            <p className="truncate text-xs font-semibold text-white">{user.fullName}</p>
            <p className="truncate text-[11px] text-[#CBD5E1]">
              {user.studentCode || user.username}
            </p>
          </div>
        </div>
        <button
          type="button"
          onClick={handleLogout}
          disabled={loggingOut}
          className="flex min-h-[38px] w-full items-center justify-center gap-2 rounded-xl border border-white/15 bg-white/6 px-3 py-1.5 text-xs font-semibold text-white transition-colors hover:border-[#FCA5A5]/40 hover:bg-[#DC2626]/20 cursor-pointer disabled:opacity-60 svc-focus"
        >
          <LogOut className="h-3.5 w-3.5 text-[#FDE68A]" aria-hidden="true" />
          <span>{loggingOut ? t.common.loggingOut : t.common.logout}</span>
        </button>
      </div>
    </div>
  );

  return (
    <div className="min-h-dvh flex bg-[#F8FAFC]">
      {/* Desktop Fixed Sidebar */}
      <aside className="hidden lg:block lg:w-64 xl:w-72 lg:shrink-0 lg:sticky lg:top-0 lg:h-dvh">
        {sidebarContent}
      </aside>

      {/* Mobile Drawer Overlay */}
      {drawerOpen && (
        <div className="fixed inset-0 z-50 lg:hidden flex">
          <div
            className="fixed inset-0 bg-[#07123E]/60 backdrop-blur-xs animate-svc-fade"
            onClick={() => setDrawerOpen(false)}
            aria-hidden="true"
          />
          <div className="relative z-10 w-[82vw] max-w-[300px] h-full shadow-2xl">
            {sidebarContent}
          </div>
        </div>
      )}

      {/* Main Column */}
      <div className="flex-1 flex flex-col min-w-0">
        {/* Top Bar */}
        <header className="sticky top-0 z-30 flex h-16 items-center justify-between gap-3 border-b border-[#E2E8F0] bg-white/95 px-4 backdrop-blur-sm sm:px-6 lg:px-8">
          <div className="flex items-center gap-3 min-w-0">
            <button
              type="button"
              onClick={() => setDrawerOpen(true)}
              className="flex h-10 w-10 items-center justify-center rounded-xl border border-[#E2E8F0] bg-white text-[#0B1B5B] hover:bg-[#E0E7FF]/50 lg:hidden svc-focus"
              aria-label={t.common.openMenu}
            >
              <Menu className="h-5 w-5" />
            </button>
            <div className="min-w-0">
              <p className="truncate text-sm font-bold text-[#0B1B5B] sm:text-base">
                {portalLabel}
              </p>
              <p className="hidden sm:block truncate text-[11px] font-medium text-[#64748B]">
                {t.brand.name} • {t.brand.tagline}
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2 sm:gap-3 shrink-0">
            <LanguageSelector variant="light" compact />
            <Link
              href={portal === "admin" ? "/admin/settings" : portal === "student" ? "/student/profile" : portalHome}
              className="hidden sm:inline-flex items-center gap-2.5 rounded-full border border-[#E2E8F0] bg-[#F8FAFC] py-1 pl-1 pr-3 hover:border-[#0B1B5B]/30 transition-colors svc-focus"
            >
              <span className="flex h-8 w-8 items-center justify-center rounded-full bg-[#0B1B5B] text-xs font-bold text-[#F4B400]">
                {getInitials(user.fullName)}
              </span>
              <span className="max-w-[120px] truncate text-xs font-semibold text-[#0F172A]">
                {user.fullName}
              </span>
            </Link>
          </div>
        </header>

        {/* Page Content */}
        <main className="flex-1 px-4 py-5 pb-24 sm:px-6 sm:py-6 lg:px-8 lg:pb-8 max-w-[1440px] w-full mx-auto">
          {children}
        </main>

        {/* Desktop Footer */}
        <footer className="hidden lg:flex items-center justify-between border-t border-[#E2E8F0] bg-white px-8 py-3.5 text-xs text-[#64748B]">
          <span>© {new Date().getFullYear()} {t.brand.copyright}</span>
          <span className="font-medium text-[#0B1B5B]">{t.brand.tagline}</span>
        </footer>
      </div>

      {/* Mobile Bottom Navigation */}
      {mobileTabs.length > 1 && (
        <nav
          className="fixed bottom-0 left-0 right-0 z-30 border-t border-[#E2E8F0] bg-white/95 backdrop-blur-md pb-safe lg:hidden"
          aria-label={`${portal} mobile navigation`}
        >
          <div className="grid grid-cols-5">
            {mobileTabs.map((item) => {
              const active = isActive(item.href);
              const Icon = item.icon;
              return (
                <Link
                  key={item.href}
                  href={item.href}
                  prefetch
                  className={cn(
                    "flex min-h-[56px] flex-col items-center justify-center gap-1 px-1 py-1.5 text-[10px] font-semibold transition-colors svc-focus",
                    active ? "text-[#0B1B5B]" : "text-[#64748B]"
                  )}
                >
                  <span
                    className={cn(
                      "flex h-7 w-10 items-center justify-center rounded-full transition-colors",
                      active ? "bg-[#E0E7FF] text-[#0B1B5B]" : ""
                    )}
                  >
                    <Icon className="h-[18px] w-[18px]" />
                  </span>
                  <span className="max-w-full truncate leading-none">{item.label}</span>
                </Link>
              );
            })}
          </div>
        </nav>
      )}
    </div>
  );
}
