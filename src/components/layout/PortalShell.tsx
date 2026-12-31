"use client";

import React, { useEffect, useMemo, useState } from "react";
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
  Home,
  Menu,
  X,
  LogOut,
  ShieldCheck,
  Crown,
  ChevronDown,
  BarChart3,
  FileText,
  Award,
  IdCard,
  BookMarked,
  Bell,
  HelpCircle,
  MessageSquare,
} from "lucide-react";
import { cn, getInitials } from "@/lib/utils";
import type { Locale, SessionUser } from "@/lib/types";
import { useI18n } from "@/components/providers/I18nProvider";
import { SvcLogo } from "@/components/brand/SvcLogo";
import { LanguageSelector } from "@/components/brand/LanguageSelector";
import { NotificationBell } from "@/components/layout/NotificationBell";
import { AndroidPushBridge } from "@/components/providers/AndroidPushBridge";
import { useToast } from "@/components/ui/ToastProvider";

interface NavItem {
  href: string;
  label: string;
  mobileLabel?: string;
  icon: React.ComponentType<{ className?: string }>;
  mobilePrimary?: boolean;
}

interface NavGroup {
  id: string;
  label: string;
  items: NavItem[];
  defaultOpen?: boolean;
}

const GROUP_LABELS: Record<Locale, Record<string, string>> = {
  en: {
    overview: "Overview",
    academics: "Academics",
    scheduleExams: "Schedule & Exams",
    performance: "Performance",
    finance: "Finance",
    communication: "Communication & Account",
    childAcademics: "Child Academics",
    feesRequests: "Fees & Requests",
    teaching: "Teaching & Classes",
    assessments: "Assessments & Records",
    requestsAccount: "Requests & Account",
    people: "People Management",
    financeOps: "Finance & Operations",
    administration: "Administration",
  },
  gu: {
    overview: "ઝાંખી",
    academics: "અભ્યાસ",
    scheduleExams: "સમયપત્રક અને પરીક્ષા",
    performance: "પ્રગતિ",
    finance: "ફી",
    communication: "સંવાદ અને ખાતું",
    childAcademics: "બાળકનો અભ્યાસ",
    feesRequests: "ફી અને અરજીઓ",
    teaching: "શિક્ષણ અને વર્ગો",
    assessments: "મૂલ્યાંકન અને રેકોર્ડ",
    requestsAccount: "અરજીઓ અને ખાતું",
    people: "વપરાશકર્તા વ્યવસ્થાપન",
    financeOps: "ફી અને કામગીરી",
    administration: "વહીવટ",
  },
  hi: {
    overview: "सारांश",
    academics: "अध्ययन",
    scheduleExams: "समय-सारिणी और परीक्षा",
    performance: "प्रगति",
    finance: "शुल्क",
    communication: "संवाद और खाता",
    childAcademics: "बच्चे का अध्ययन",
    feesRequests: "शुल्क और आवेदन",
    teaching: "शिक्षण और कक्षाएं",
    assessments: "मूल्यांकन और रिकॉर्ड",
    requestsAccount: "आवेदन और खाता",
    people: "उपयोगकर्ता प्रबंधन",
    financeOps: "शुल्क और संचालन",
    administration: "प्रशासन",
  },
};

export function PortalShell({
  user,
  portal,
  children,
}: {
  user: SessionUser;
  portal: "student" | "admin" | "teacher" | "parent";
  children: React.ReactNode;
}) {
  const { t, locale } = useI18n();
  const pathname = usePathname();
  const router = useRouter();
  const { notify } = useToast();

  const [drawerOpen, setDrawerOpen] = useState(false);
  const [loggingOut, setLoggingOut] = useState(false);
  const [pendingHref, setPendingHref] = useState<string | null>(null);

  const isOwner = portal === "admin" && user.role === "OWNER";
  const gl = GROUP_LABELS[locale] ?? GROUP_LABELS.en;

  const portalHome =
    portal === "admin"
      ? "/admin"
      : portal === "teacher"
      ? "/teacher"
      : portal === "parent"
      ? "/parent"
      : "/student";

  const portalLabel = isOwner
    ? "Owner Portal"
    : portal === "admin"
    ? t.brand.portalAdmin
    : portal === "teacher"
    ? t.portals.teacher.label
    : portal === "parent"
    ? t.portals.parent.label
    : t.brand.portalStudent;

  const navGroups: NavGroup[] = useMemo(() => {
    if (portal === "student") {
      return [
        {
          id: "overview",
          label: gl.overview,
          defaultOpen: true,
          items: [
            { href: "/student", label: t.nav.student.dashboard, icon: LayoutDashboard, mobilePrimary: true },
          ],
        },
        {
          id: "academics",
          label: gl.academics,
          defaultOpen: true,
          items: [
            { href: "/student/my-class", label: t.nav.student.myClass, icon: BookOpen, mobilePrimary: true },
            { href: "/student/classes", label: t.nav.student.classes, icon: GraduationCap },
            { href: "/student/assignments", label: t.stage3.assignmentsNav, icon: FileText },
            { href: "/student/materials", label: t.nav.student.materials, icon: FolderOpen },
            { href: "/student/chapters", label: t.phase5b.chaptersNav, icon: BookMarked },
          ],
        },
        {
          id: "scheduleExams",
          label: gl.scheduleExams,
          items: [
            { href: "/student/timetable", label: t.nav.student.timetable, icon: Clock, mobilePrimary: true },
            { href: "/student/schedule", label: t.nav.student.schedule, icon: CalendarDays },
            { href: "/student/exams", label: t.phase5b.examsNav, icon: GraduationCap },
            { href: "/student/tests", label: t.phase5b.testsNav, icon: Clock },
          ],
        },
        {
          id: "performance",
          label: gl.performance,
          items: [
            { href: "/student/attendance", label: t.nav.student.attendance, icon: ClipboardCheck },
            { href: "/student/analytics", label: t.phase5b.analyticsNav, icon: BarChart3 },
            { href: "/student/leaves", label: t.stage3.leavesNav, icon: CalendarDays },
            { href: "/student/documents", label: t.stage3.documentsNav, icon: FolderOpen },
          ],
        },
        {
          id: "finance",
          label: gl.finance,
          items: [
            { href: "/student/fees", label: t.nav.student.fees, icon: Wallet, mobilePrimary: true },
          ],
        },
        {
          id: "communication",
          label: gl.communication,
          items: [
            { href: "/student/announcements", label: t.nav.student.announcements, icon: Megaphone },
            { href: "/notifications", label: t.phase5c.notificationsNav, icon: Bell },
            { href: "/student/profile", label: t.nav.student.profile, icon: User },
            { href: "/student/settings", label: t.nav.student.settings, icon: Settings, mobilePrimary: true },
          ],
        },
      ];
    }

    if (portal === "admin") {
      return [
        {
          id: "overview",
          label: gl.overview,
          defaultOpen: true,
          items: [
            { href: "/admin", label: t.nav.admin.dashboard, icon: LayoutDashboard, mobilePrimary: true },
          ],
        },
        {
          id: "people",
          label: gl.people,
          defaultOpen: true,
          items: [
            { href: "/admin/students", label: t.nav.admin.students, icon: Users, mobilePrimary: true },
            { href: "/admin/admissions", label: t.admission.adminNav, icon: ClipboardCheck },
            { href: "/admin/teachers", label: t.stage2.teachersNav, icon: BookOpen },
            { href: "/admin/parents", label: t.stage3.parentsNav, icon: Users },
          ],
        },
        {
          id: "academics",
          label: gl.academics,
          items: [
            { href: "/admin/classes", label: t.nav.admin.classes, mobileLabel: "Classes", icon: GraduationCap, mobilePrimary: true },
            { href: "/admin/timetable", label: t.nav.admin.timetable, icon: Clock },
            { href: "/admin/schedules", label: t.nav.admin.schedules, icon: CalendarDays },
            { href: "/admin/assignments", label: t.stage3.assignmentsNav, icon: FileText },
            { href: "/admin/materials", label: t.nav.admin.materials, icon: FolderOpen },
            { href: "/admin/chapters", label: t.phase5b.chaptersNav, icon: BookMarked },
          ],
        },
        {
          id: "assessments",
          label: gl.assessments,
          items: [
            { href: "/admin/attendance", label: t.nav.admin.attendance, icon: ClipboardCheck },
            { href: "/admin/exams", label: t.phase5b.examsNav, icon: GraduationCap },
            { href: "/admin/questions", label: t.phase5b.questionsNav, icon: HelpCircle },
            { href: "/admin/tests", label: t.phase5b.testsNav, icon: Clock },
            { href: "/admin/analytics", label: t.phase5b.analyticsNav, icon: BarChart3 },
          ],
        },
        {
          id: "financeOps",
          label: gl.financeOps,
          items: [
            { href: "/admin/fees", label: t.nav.admin.fees, icon: Wallet, mobilePrimary: true },
            { href: "/admin/fee-structures", label: t.phase5c.feeStructuresNav, icon: Wallet },
            { href: "/admin/leaves", label: t.stage3.leavesNav, icon: CalendarDays },
            { href: "/admin/documents", label: t.stage3.documentsNav, icon: FolderOpen },
            { href: "/admin/id-cards", label: t.phase5c.idCardsNav, icon: IdCard },
            { href: "/admin/certificates", label: t.phase5c.certificatesNav, icon: Award },
          ],
        },
        {
          id: "administration",
          label: gl.administration,
          items: [
            { href: "/admin/announcements", label: t.nav.admin.announcements, icon: Megaphone },
            { href: "/notifications", label: t.phase5c.notificationsNav, icon: Bell },
            { href: "/admin/sms", label: t.smsCenter.navLabel, icon: MessageSquare },
            { href: "/admin/audit", label: t.phase5c.auditNav, icon: ShieldCheck },
            { href: "/admin/website", label: t.pub.nav.websiteAdmin, icon: Globe },
            { href: "/admin/profile", label: t.nav.student.profile, icon: User },
            { href: "/admin/settings", label: t.nav.admin.settings, icon: Settings, mobilePrimary: true },
          ],
        },
      ];
    }

    if (portal === "teacher") {
      return [
        {
          id: "overview",
          label: gl.overview,
          defaultOpen: true,
          items: [
            { href: "/teacher", label: t.nav.student.dashboard, icon: LayoutDashboard, mobilePrimary: true },
          ],
        },
        {
          id: "teaching",
          label: gl.teaching,
          defaultOpen: true,
          items: [
            { href: "/teacher/classes", label: t.stage2.teacherPortal.myClasses, icon: BookOpen, mobilePrimary: true },
            { href: "/teacher/students", label: t.stage2.teacherPortal.myStudents, icon: Users, mobilePrimary: true },
            { href: "/teacher/timetable", label: t.nav.student.timetable, icon: Clock },
            { href: "/teacher/assignments", label: t.stage3.assignmentsNav, icon: FileText },
            { href: "/teacher/chapters", label: t.phase5b.chaptersNav, icon: BookMarked },
          ],
        },
        {
          id: "assessments",
          label: gl.assessments,
          items: [
            { href: "/teacher/attendance", label: t.stage2.teacherPortal.attendance, icon: ClipboardCheck, mobilePrimary: true },
            { href: "/teacher/exams", label: t.phase5b.examsNav, icon: GraduationCap },
            { href: "/teacher/questions", label: t.phase5b.questionsNav, icon: HelpCircle },
            { href: "/teacher/tests", label: t.phase5b.testsNav, icon: Clock },
            { href: "/teacher/documents", label: t.stage3.documentsNav, icon: FolderOpen },
          ],
        },
        {
          id: "requestsAccount",
          label: gl.requestsAccount,
          items: [
            { href: "/teacher/leaves", label: t.stage3.leavesNav, icon: CalendarDays },
            { href: "/notifications", label: t.phase5c.notificationsNav, icon: Bell },
            { href: "/teacher/profile", label: t.stage2.teacherPortal.myProfile, icon: User, mobilePrimary: true },
            { href: "/teacher/settings", label: t.nav.student.settings, icon: Settings },
          ],
        },
      ];
    }

    return [
      {
        id: "overview",
        label: gl.overview,
        defaultOpen: true,
        items: [
          { href: "/parent", label: t.nav.student.dashboard, icon: LayoutDashboard, mobilePrimary: true },
        ],
      },
      {
        id: "childAcademics",
        label: gl.childAcademics,
        defaultOpen: true,
        items: [
          { href: "/parent/assignments", label: t.stage3.assignmentsNav, mobileLabel: "Tasks", icon: BookOpen, mobilePrimary: true },
          { href: "/parent/timetable", label: t.nav.student.timetable, icon: Clock },
          { href: "/parent/exams", label: t.phase5b.examsNav, icon: GraduationCap },
          { href: "/parent/attendance-calendar", label: t.nav.student.attendance, icon: ClipboardCheck },
          { href: "/parent/documents", label: t.stage3.documentsNav, mobileLabel: "Docs", icon: FolderOpen, mobilePrimary: true },
        ],
      },
      {
        id: "feesRequests",
        label: gl.feesRequests,
        defaultOpen: true,
        items: [
          { href: "/parent/fees", label: t.phase5c.feesNav, icon: Wallet, mobilePrimary: true },
          { href: "/parent/leaves", label: t.stage3.leavesNav, icon: CalendarDays, mobilePrimary: true },
        ],
      },
      {
        id: "communication",
        label: gl.communication,
        items: [
          { href: "/notifications", label: t.phase5c.notificationsNav, icon: Bell },
        ],
      },
    ];
  }, [portal, t, gl]);

  const flatItems = useMemo(() => navGroups.flatMap((g) => g.items), [navGroups]);
  const mobileTabs = useMemo(() => flatItems.filter((item) => item.mobilePrimary), [flatItems]);

  const effectivePath = pendingHref ?? pathname;

  const isActive = (href: string) => {
    if (href === "/student" || href === "/admin" || href === "/teacher" || href === "/parent") {
      return effectivePath === href;
    }
    return effectivePath === href || effectivePath.startsWith(`${href}/`);
  };

  useEffect(() => {
    setPendingHref(null);
  }, [pathname]);

  useEffect(() => {
    if (!pendingHref) return;
    const timer = window.setTimeout(() => setPendingHref(null), 6000);
    return () => window.clearTimeout(timer);
  }, [pendingHref]);

  function handleNavClick(href: string) {
    setDrawerOpen(false);
    if (href !== pathname) {
      setPendingHref(href);
    }
  }

  // Track expanded groups; all sections open by default (user can collapse to minimize)
  const [openGroups, setOpenGroups] = useState<Record<string, boolean>>(() => {
    const initial: Record<string, boolean> = {};
    for (const g of navGroups) {
      initial[g.id] = true;
    }
    return initial;
  });

  useEffect(() => {
    const activeGroup = navGroups.find((g) => g.items.some((i) => isActive(i.href)));
    if (activeGroup) {
      setOpenGroups((prev) => (prev[activeGroup.id] ? prev : { ...prev, [activeGroup.id]: true }));
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [pathname]);

  function toggleGroup(id: string) {
    setOpenGroups((prev) => ({ ...prev, [id]: !prev[id] }));
  }

  async function handleLogout() {
    if (loggingOut) return;
    setLoggingOut(true);
    try {
      const pushState = (
        window as Window & {
          __svcPushState?: { fcmToken: string | null; deviceId: string | null };
        }
      ).__svcPushState;
      const hasPushInfo = Boolean(pushState?.fcmToken || pushState?.deviceId);
      await fetch("/api/auth/logout", {
        method: "POST",
        ...(hasPushInfo
          ? {
              headers: { "Content-Type": "application/json" },
              body: JSON.stringify({
                fcmToken: pushState?.fcmToken ?? null,
                deviceId: pushState?.deviceId ?? null,
              }),
            }
          : {}),
      });
      if (window.__svcPushState) {
        window.__svcPushState.fcmToken = null;
      }
      router.replace("/login");
      router.refresh();
    } catch {
      notify(t.auth.errors.networkError, "error");
      setLoggingOut(false);
    }
  }

  const badgeTone = isOwner
    ? "border-[#F4B400]/60 bg-gradient-to-r from-[#F4B400]/22 to-[#FDE047]/10 text-[#FDE68A]"
    : portal === "admin"
    ? "border-[#F4B400]/35 bg-[#F4B400]/12 text-[#FDE68A]"
    : portal === "teacher"
    ? "border-[#38BDF8]/35 bg-[#38BDF8]/12 text-[#BAE6FD]"
    : portal === "parent"
    ? "border-[#34D399]/35 bg-[#34D399]/12 text-[#A7F3D0]"
    : "border-[#8B5CF6]/40 bg-[#8B5CF6]/20 text-[#E0E7FF]";

  const sidebarContent = (
    <div className="flex h-full flex-col overflow-hidden bg-svc-gradient-deep text-white">
      <div className="flex shrink-0 items-center justify-between gap-2 px-4 pt-4 pb-3.5 border-b border-white/10">
        <Link
          href={portalHome}
          prefetch
          onMouseEnter={() => router.prefetch(portalHome)}
          onClick={() => handleNavClick(portalHome)}
          className="min-w-0 flex-1 overflow-hidden rounded-xl svc-focus"
        >
          <SvcLogo variant="light" layout="sidebar" showTagline />
        </Link>
        <button
          type="button"
          onClick={() => setDrawerOpen(false)}
          className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl text-white/80 hover:bg-white/10 lg:hidden svc-focus"
          aria-label={t.common.closeMenu}
        >
          <X className="h-5 w-5" />
        </button>
      </div>

      {/* Role indicator badge */}
      <div className="shrink-0 px-4 pt-3 pb-2">
        <div
          className={cn(
            "inline-flex w-full items-center gap-2 rounded-xl border px-3 py-1.5 text-xs font-semibold",
            badgeTone
          )}
        >
          {isOwner ? (
            <Crown className="h-3.5 w-3.5 shrink-0 text-[#F4B400]" aria-hidden="true" />
          ) : portal === "admin" ? (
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

      {/* Grouped Collapsible Navigation */}
      <nav
        className="svc-scrollbar-dark min-h-0 flex-1 overflow-y-auto px-3 py-1.5 space-y-2"
        aria-label={portal}
      >
        {navGroups.map((group) => {
          const isSingle = group.items.length === 1 && group.id === "overview";
          const expanded = isSingle || Boolean(openGroups[group.id]);
          const hasActive = group.items.some((i) => isActive(i.href));

          if (isSingle) {
            const item = group.items[0];
            const active = isActive(item.href);
            const Icon = item.icon;
            return (
              <div key={group.id}>
                <Link
                  href={item.href}
                  prefetch
                  onMouseEnter={() => router.prefetch(item.href)}
                  onClick={() => handleNavClick(item.href)}
                  className={cn(
                    "group relative flex min-h-[40px] items-center gap-3 rounded-xl px-3 py-2 text-[13.5px] font-semibold transition-all svc-focus",
                    active
                      ? "bg-white/15 text-white shadow-xs ring-1 ring-[#F4B400]/30"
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
              </div>
            );
          }

          return (
            <div key={group.id} className="space-y-0.5">
              <button
                type="button"
                onClick={() => toggleGroup(group.id)}
                aria-expanded={expanded}
                className={cn(
                  "flex w-full min-h-[30px] items-center justify-between gap-2 rounded-lg px-2.5 py-1 text-[10.5px] font-bold uppercase tracking-[0.08em] transition-colors cursor-pointer svc-focus",
                  hasActive ? "text-[#FDE68A]" : "text-[#94A3B8] hover:text-white"
                )}
              >
                <span className="truncate">{group.label}</span>
                <ChevronDown
                  className={cn(
                    "h-3.5 w-3.5 shrink-0 transition-transform duration-200",
                    expanded ? "rotate-180" : ""
                  )}
                  aria-hidden="true"
                />
              </button>
              {expanded && (
                <div className="space-y-0.5 pl-1 animate-svc-fade">
                  {group.items.map((item) => {
                    const active = isActive(item.href);
                    const Icon = item.icon;
                    return (
                      <Link
                        key={item.href}
                        href={item.href}
                        prefetch
                        onMouseEnter={() => router.prefetch(item.href)}
                        onClick={() => handleNavClick(item.href)}
                        className={cn(
                          "group relative flex min-h-[38px] items-center gap-3 rounded-xl px-3 py-1.5 text-[13px] font-medium transition-all svc-focus",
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
                            "h-[16px] w-[16px] shrink-0 transition-colors",
                            active ? "text-[#F4B400]" : "text-[#94A3B8] group-hover:text-[#FDE68A]"
                          )}
                        />
                        <span className="truncate">{item.label}</span>
                      </Link>
                    );
                  })}
                </div>
              )}
            </div>
          );
        })}
      </nav>

      {/* Sidebar Footer */}
      <div className="shrink-0 border-t border-white/10 bg-[#07123E]/55 p-3.5">
        <div className="mb-2.5 flex items-center gap-2.5 px-1">
          <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-gradient-to-br from-[#FDE047] to-[#F4B400] text-xs font-extrabold text-[#0B1B5B] shadow-xs">
            {getInitials(user.fullName)}
          </div>
          <div className="min-w-0">
            <p className="truncate text-xs font-bold text-white">{user.fullName}</p>
            <p className="truncate text-[11px] text-[#CBD5E1]">
              {user.studentCode || user.username}
            </p>
          </div>
        </div>
        <div className="mb-2 space-y-2">
          <Link
            href="/"
            onClick={() => setDrawerOpen(false)}
            className="flex min-h-[40px] w-full items-center justify-center gap-2 rounded-xl border border-[#F4B400]/30 bg-[#F4B400]/10 px-3 py-1.5 text-xs font-semibold text-[#FDE68A] transition-colors hover:border-[#F4B400]/55 hover:bg-[#F4B400]/20 hover:text-white svc-focus"
          >
            <Home className="h-3.5 w-3.5 text-[#F4B400]" aria-hidden="true" />
            <span>{t.brand.shortName} {t.pub.nav.home}</span>
          </Link>
          <button
            type="button"
            onClick={handleLogout}
            disabled={loggingOut}
            className="flex min-h-[40px] w-full items-center justify-center gap-2 rounded-xl border border-white/15 bg-white/6 px-3 py-1.5 text-xs font-semibold text-white transition-colors hover:border-[#FCA5A5]/45 hover:bg-[#DC2626]/20 cursor-pointer disabled:opacity-60 svc-focus"
          >
            <LogOut className="h-3.5 w-3.5 text-[#FDE68A]" aria-hidden="true" />
            <span>{loggingOut ? t.common.loggingOut : t.common.logout}</span>
          </button>
        </div>
      </div>
    </div>
  );

  return (
    <div className="min-h-dvh flex bg-[#F4F6FB]">
      {/* Desktop Fixed Sidebar */}
      <aside className="hidden lg:block lg:w-64 xl:w-[276px] lg:shrink-0 lg:sticky lg:top-0 lg:h-dvh shadow-[4px_0_24px_-12px_rgba(11,27,91,0.35)]">
        {sidebarContent}
      </aside>

      {/* Mobile Drawer Overlay */}
      {drawerOpen && (
        <div className="fixed inset-0 z-50 lg:hidden flex">
          <div
            className="fixed inset-0 bg-[#07123E]/65 backdrop-blur-xs animate-svc-fade"
            onClick={() => setDrawerOpen(false)}
            aria-hidden="true"
          />
          <div className="relative z-10 w-[84vw] max-w-[310px] h-full shadow-2xl">
            {sidebarContent}
          </div>
        </div>
      )}

      {/* Main Column */}
      <div className="flex-1 flex flex-col min-w-0">
        {/* Top Bar */}
        <header className="sticky top-0 z-30 flex h-16 items-center justify-between gap-3 border-b border-[#E2E8F0]/90 bg-white/92 px-4 backdrop-blur-md shadow-[0_1px_12px_-4px_rgba(11,27,91,0.08)] sm:px-6 lg:px-8">
          {pendingHref && (
            <div
              className="pointer-events-none absolute inset-x-0 bottom-0 h-[2px] overflow-hidden bg-[#E0E7FF]"
              role="progressbar"
              aria-label="Loading page"
            >
              <div className="h-full w-40 rounded-full bg-gradient-to-r from-[#0B1B5B] via-[#F4B400] to-[#0B1B5B] animate-svc-loader-beam" />
            </div>
          )}
          <div className="flex items-center gap-3 min-w-0">
            <button
              type="button"
              onClick={() => setDrawerOpen(true)}
              className="flex h-11 w-11 items-center justify-center rounded-xl border border-[#E2E8F0] bg-white text-[#0B1B5B] hover:bg-[#E0E7FF]/50 lg:hidden svc-focus"
              aria-label={t.common.openMenu}
            >
              <Menu className="h-5 w-5" />
            </button>
            <div className="min-w-0">
              <p className="truncate text-sm font-extrabold text-[#0B1B5B] sm:text-base flex items-center gap-2">
                <span>{portalLabel}</span>
                {isOwner && (
                  <span className="hidden sm:inline-flex items-center gap-1 rounded-full border border-[#F4B400]/50 bg-[#FFFBEB] px-2 py-0.5 text-[10px] font-bold text-[#92400E]">
                    <Crown className="h-3 w-3 text-[#D99B00]" aria-hidden="true" />
                    OWNER
                  </span>
                )}
              </p>
              <p className="hidden sm:block truncate text-[11px] font-medium text-[#64748B]">
                {t.brand.name} • {t.brand.tagline}
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2 sm:gap-3 shrink-0">
            <NotificationBell />
            <LanguageSelector variant="light" compact />
            <Link
              href={
                portal === "admin"
                  ? "/admin/profile"
                  : portal === "student"
                  ? "/student/profile"
                  : portal === "teacher"
                  ? "/teacher/profile"
                  : portalHome
              }
              className="hidden sm:inline-flex items-center gap-2.5 rounded-full border border-[#E2E8F0] bg-[#F8FAFC] py-1 pl-1 pr-3.5 hover:border-[#0B1B5B]/30 hover:bg-white transition-all shadow-xs svc-focus"
            >
              <span className="flex h-8 w-8 items-center justify-center rounded-full bg-[#0B1B5B] text-xs font-bold text-[#F4B400]">
                {getInitials(user.fullName)}
              </span>
              <span className="max-w-[128px] truncate text-xs font-bold text-[#0F172A]">
                {user.fullName}
              </span>
            </Link>
          </div>
        </header>

        {/* Page Content */}
        <main className="flex-1 px-4 py-5 pb-24 sm:px-6 sm:py-6 lg:px-8 lg:pb-8 max-w-[1440px] w-full mx-auto">
          {portal !== "parent" && <AndroidPushBridge userRole={user.role} />}
          {children}
        </main>

        {/* Desktop Footer */}
        <footer className="hidden lg:flex items-center justify-between border-t border-[#E2E8F0]/80 bg-white/80 px-8 py-3.5 text-xs text-[#64748B]">
          <span>
            © {new Date().getFullYear()} {t.brand.copyright}
          </span>
          <span className="font-semibold text-[#0B1B5B]">{t.brand.tagline}</span>
        </footer>
      </div>

      {/* Mobile Bottom Navigation */}
      {mobileTabs.length > 1 && (
        <nav
          className="fixed bottom-0 left-0 right-0 z-30 border-t border-[#E2E8F0] bg-white/95 backdrop-blur-md pb-safe shadow-[0_-4px_20px_-8px_rgba(11,27,91,0.12)] lg:hidden"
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
                  onClick={() => handleNavClick(item.href)}
                  className={cn(
                    "flex min-h-[60px] flex-col items-center justify-center gap-1 px-1 py-1.5 text-[10.5px] font-semibold tracking-[-0.01em] transition-colors svc-focus",
                    active ? "text-[#0B1B5B]" : "text-[#64748B] hover:text-[#0B1B5B]"
                  )}
                >
                  <span
                    className={cn(
                      "flex h-7 w-11 items-center justify-center rounded-full transition-all",
                      active ? "bg-[#E0E7FF] text-[#0B1B5B] shadow-xs" : ""
                    )}
                  >
                    <Icon className="h-[18px] w-[18px]" />
                  </span>
                  <span className="max-w-full whitespace-nowrap truncate leading-none">
                    {item.mobileLabel ?? item.label}
                  </span>
                </Link>
              );
            })}
          </div>
        </nav>
      )}
    </div>
  );
}
