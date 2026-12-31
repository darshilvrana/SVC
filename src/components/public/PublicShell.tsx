"use client";

import React, { useEffect, useState } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import {
  Menu,
  X,
  LogIn,
  LayoutDashboard,
  ShieldCheck,
  Home,
  Info,
  BookOpen,
  Wallet,
  Megaphone,
  CalendarDays,
  PhoneCall,
  ClipboardList,
} from "lucide-react";
import { cn } from "@/lib/utils";
import type { UserRole } from "@/lib/types";
import { getPortalHome, isAdminRole } from "@/lib/auth/permissions";
import type { PublicSiteContentMap } from "@/lib/db/public";
import { useI18n } from "@/components/providers/I18nProvider";
import { SvcLogo } from "@/components/brand/SvcLogo";
import { LanguageSelector } from "@/components/brand/LanguageSelector";

export function PublicShell({
  sessionRole,
  siteContent,
  children,
}: {
  sessionRole: UserRole | null;
  siteContent: PublicSiteContentMap;
  children: React.ReactNode;
}) {
  const { t, locale } = useI18n();
  const pathname = usePathname();
  const [drawerOpen, setDrawerOpen] = useState(false);

  useEffect(() => {
    if (!drawerOpen) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") setDrawerOpen(false);
    };
    document.addEventListener("keydown", onKeyDown);
    return () => document.removeEventListener("keydown", onKeyDown);
  }, [drawerOpen]);

  // Exact 7 public sections only — no extra student portal items
  const links = [
    { href: "/", label: t.pub.nav.home, icon: Home, mobileTab: true },
    { href: "/about", label: t.pub.nav.about, icon: Info, mobileTab: false },
    { href: "/courses", label: t.pub.nav.courses, icon: BookOpen, mobileTab: true },
    { href: "/admission", label: t.admission.nav, icon: ClipboardList, mobileTab: false },
    { href: "/fees", label: t.phase5c.feesNav, icon: Wallet, mobileTab: true },
    { href: "/announcements", label: t.pub.nav.announcements, icon: Megaphone, mobileTab: false },
    { href: "/events", label: t.pub.nav.events, icon: CalendarDays, mobileTab: true },
    { href: "/contact", label: t.pub.nav.contact, icon: PhoneCall, mobileTab: true },
  ];

  const mobileTabs = links.filter((item) => item.mobileTab);

  const isActive = (href: string) =>
    href === "/" ? pathname === "/" : pathname === href || pathname.startsWith(`${href}/`);

  const activeSectionLabel =
    links.find((item) => isActive(item.href))?.label ?? t.brand.shortName;

  const authHref = getPortalHome(sessionRole);
  const authLabel = isAdminRole(sessionRole)
    ? t.pub.nav.adminDashboard
    : sessionRole === "TEACHER"
    ? t.portals.teacher.dashboardLink
    : sessionRole === "PARENT"
    ? t.portals.parent.dashboardLink
    : sessionRole === "STUDENT"
    ? t.pub.nav.studentDashboard
    : t.pub.nav.studentLogin;

  const phone = siteContent.contactPhone?.[locale] || siteContent.contactPhone?.en || "";
  const email = siteContent.contactEmail?.[locale] || siteContent.contactEmail?.en || "";

  const AuthIcon = isAdminRole(sessionRole)
    ? ShieldCheck
    : sessionRole
    ? LayoutDashboard
    : LogIn;

  return (
    <div className="min-h-dvh flex flex-col bg-[#F8FAFC] text-[#0F172A]">
      {/* Mobile Dark Royal Indigo Slide-Out Drawer (matching Student Portal) */}
      {drawerOpen && (
        <div className="fixed inset-0 z-50 flex lg:hidden">
          <div
            className="fixed inset-0 bg-[#07123E]/72 animate-svc-fade"
            onClick={() => setDrawerOpen(false)}
            aria-hidden="true"
          />
          <aside
            className="relative z-10 flex h-full w-[84vw] max-w-[310px] flex-col bg-svc-gradient-deep text-white shadow-2xl overflow-hidden"
            aria-label="Mobile public navigation"
          >
            {/* GPU-free top ambient glow */}
            <div
              className="svc-glow-gold pointer-events-none absolute -right-12 -top-12 h-44 w-44 rounded-full opacity-50"
              aria-hidden="true"
            />

            {/* Drawer Header */}
            <div className="relative z-10 flex shrink-0 items-center justify-between gap-2 border-b border-white/10 px-4 py-4">
              <Link
                href="/"
                onClick={() => setDrawerOpen(false)}
                className="min-w-0 rounded-xl svc-focus"
              >
                <SvcLogo variant="light" layout="sidebar" showTagline />
              </Link>
              <button
                type="button"
                onClick={() => setDrawerOpen(false)}
                className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl border border-white/15 bg-white/10 text-white transition-colors hover:border-[#F4B400]/60 hover:bg-white/15 svc-focus"
                aria-label={t.common.closeMenu}
              >
                <X className="h-5 w-5" />
              </button>
            </div>

            {/* Public Links (Exact 8 Sections) */}
            <nav className="svc-scrollbar-dark relative z-10 flex-1 space-y-1 overflow-y-auto px-3 py-4">
              <p className="px-2.5 pb-2 text-[10.5px] font-bold uppercase tracking-[0.12em] text-[#FDE68A]/85">
                {t.brand.shortName} • {t.pub.footer.quickLinks}
              </p>
              {links.map((item) => {
                const active = isActive(item.href);
                const Icon = item.icon;
                return (
                  <Link
                    key={item.href}
                    href={item.href}
                    onClick={() => setDrawerOpen(false)}
                    aria-current={active ? "page" : undefined}
                    className={cn(
                      "group relative flex min-h-[44px] items-center gap-3 rounded-xl px-3 py-2 text-[13.5px] font-semibold transition-all svc-focus",
                      active
                        ? "bg-white/15 text-white ring-1 ring-inset ring-white/15"
                        : "text-[#CBD5E1] hover:bg-white/8 hover:text-white"
                    )}
                  >
                    {active && (
                      <span
                        className="absolute left-0 top-2 bottom-2 w-1 rounded-r-full bg-[#F4B400]"
                        aria-hidden="true"
                      />
                    )}
                    <Icon
                      className={cn(
                        "h-[18px] w-[18px] shrink-0 transition-colors",
                        active ? "text-[#F4B400]" : "text-[#94A3B8] group-hover:text-[#FDE68A]"
                      )}
                      aria-hidden="true"
                    />
                    <span className="truncate">{item.label}</span>
                  </Link>
                );
              })}
            </nav>

            {/* Drawer Footer */}
            <div className="relative z-10 shrink-0 space-y-3 border-t border-white/10 bg-[#07123E]/75 p-4 pb-safe">
              <div className="flex items-center justify-between gap-2">
                <span className="text-xs font-semibold text-[#CBD5E1]">
                  {t.languages.label}
                </span>
                <LanguageSelector variant="dark" compact />
              </div>
              <Link
                href={authHref}
                onClick={() => setDrawerOpen(false)}
                className="flex min-h-[44px] w-full items-center justify-center gap-2 rounded-xl bg-gradient-to-b from-[#FDE047] via-[#F4B400] to-[#E5A400] px-4 text-sm font-bold text-[#0B1B5B] ring-1 ring-inset ring-white/40 shadow-[0_10px_24px_-8px_rgba(4,10,36,0.75)] transition-all hover:brightness-105 svc-focus"
              >
                <AuthIcon className="h-4 w-4" aria-hidden="true" />
                <span>{authLabel}</span>
              </Link>
            </div>
          </aside>
        </div>
      )}

      {/* Sticky Top Header (Portal-style on Mobile, Spacious Pill Bar on Desktop) */}
      <header className="sticky top-0 z-30 border-b border-[#E2E8F0]/90 bg-white/98 md:bg-white/92 md:backdrop-blur-md shadow-[0_2px_14px_-6px_rgba(11,27,91,0.1)]">
        <div className="mx-auto flex h-16 lg:h-[68px] w-full max-w-[1440px] items-center justify-between gap-2 lg:gap-2.5 xl:gap-6 px-3.5 sm:px-6 lg:px-4 xl:px-8">
          {/* Mobile left: Hamburger + Active Section Title (matching Student Portal) */}
          <div className="flex min-w-0 items-center gap-3 lg:hidden">
            <button
              type="button"
              onClick={() => setDrawerOpen(true)}
              className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl border border-[#E2E8F0] bg-white text-[#0B1B5B] transition-colors hover:border-[#0B1B5B]/25 hover:bg-[#E0E7FF]/45 svc-focus"
              aria-label={t.common.openMenu}
            >
              <Menu className="h-5 w-5" />
            </button>
            <Link href="/" className="min-w-0 rounded-lg svc-focus">
              <p className="truncate text-sm font-extrabold text-[#0B1B5B] sm:text-base">
                {activeSectionLabel}
              </p>
              <p className="truncate text-[10.5px] font-medium text-[#64748B]">
                {t.brand.shortName} • {t.brand.tagline}
              </p>
            </Link>
          </div>

          {/* Desktop left: Compact SVC lockup (hides tagline at 1024px–1279px for zero overflow) */}
          <Link href="/" className="hidden lg:inline-flex shrink-0 items-center svc-focus rounded-xl">
            <SvcLogo variant="dark" layout="sidebar" showTagline={false} className="xl:hidden" />
            <SvcLogo variant="dark" layout="sidebar" showTagline className="hidden xl:inline-flex" />
          </Link>

          {/* Desktop Navigation — Clean Editorial Pill Bar (no scrollbar) */}
          <nav
            className="hidden lg:flex items-center gap-0.5 xl:gap-1 rounded-2xl border border-[#E2E8F0]/90 bg-[#F8FAFC] p-1 shadow-[inset_0_1px_2px_rgba(11,27,91,0.04)] shrink-0"
            aria-label="Public navigation"
          >
            {links.map((item) => {
              const active = isActive(item.href);
              const isAdmission = item.href === "/admission";
              return (
                <Link
                  key={item.href}
                  href={item.href}
                  aria-current={active ? "page" : undefined}
                  className={cn(
                    "relative inline-flex h-9 items-center justify-center rounded-xl px-2 xl:px-3.5 text-[11.5px] xl:text-xs font-semibold transition-all duration-150 svc-focus whitespace-nowrap shrink-0",
                    active
                      ? "bg-[#0B1B5B] text-white shadow-[0_4px_10px_-3px_rgba(11,27,91,0.4)]"
                      : isAdmission
                      ? "text-[#92400E] bg-[#FEF3C7]/75 hover:bg-[#FEF3C7] hover:text-[#78350F]"
                      : "text-[#334155] hover:bg-white hover:text-[#0B1B5B]"
                  )}
                >
                  <span>{item.label}</span>
                  {active && (
                    <span
                      className="pointer-events-none absolute inset-x-3 bottom-[3px] h-[2px] rounded-full bg-[#F4B400]"
                      aria-hidden="true"
                    />
                  )}
                </Link>
              );
            })}
          </nav>

          {/* Right Actions */}
          <div className="flex items-center gap-2 xl:gap-2.5 shrink-0">
            <LanguageSelector variant="light" compact />
            <Link
              href={authHref}
              className="hidden lg:inline-flex h-10 items-center gap-1.5 xl:gap-2 rounded-xl bg-gradient-to-b from-[#FDE047] via-[#F4B400] to-[#E5A400] px-3 xl:px-4 text-xs font-bold text-[#0B1B5B] ring-1 ring-inset ring-white/45 shadow-[0_6px_16px_-6px_rgba(217,155,0,0.65)] transition-all hover:brightness-105 hover:-translate-y-0.5 active:translate-y-0 svc-focus whitespace-nowrap shrink-0"
            >
              <AuthIcon className="h-4 w-4 shrink-0" aria-hidden="true" />
              <span>{authLabel}</span>
            </Link>
          </div>
        </div>
      </header>

      {/* Main Content */}
      <main className="flex-1">{children}</main>

      {/* Footer (extra bottom padding on mobile so fixed bottom nav never covers content) */}
      <footer className="relative overflow-hidden bg-svc-gradient-deep text-white pb-20 lg:pb-0">
        {/* Subtle Gold Hairline Accent */}
        <div
          className="h-[2px] w-full bg-gradient-to-r from-transparent via-[#F4B400]/75 to-transparent"
          aria-hidden="true"
        />
        <div
          className="svc-glow-gold pointer-events-none absolute -right-24 top-0 h-72 w-72 rounded-full opacity-35"
          aria-hidden="true"
        />

        <div className="relative z-10 mx-auto max-w-7xl px-5 py-12 sm:px-6 lg:px-8">
          <div className="grid grid-cols-1 gap-9 text-center sm:grid-cols-2 sm:gap-8 sm:text-left lg:grid-cols-4">
            {/* Brand Column */}
            <div className="flex flex-col items-center space-y-4 sm:items-start">
              <Link
                href="/"
                className="group inline-flex items-center rounded-2xl border border-white/14 bg-white/8 px-3.5 py-2.5 shadow-[0_8px_24px_-12px_rgba(0,0,0,0.45)] transition-all hover:border-[#F4B400]/45 hover:bg-white/12 svc-focus"
              >
                <SvcLogo variant="light" layout="sidebar" showTagline />
              </Link>
              <div
                className="h-px w-16 bg-gradient-to-r from-transparent via-[#F4B400]/70 to-transparent sm:from-[#F4B400]/80 sm:to-transparent"
                aria-hidden="true"
              />
              <p className="max-w-[260px] text-xs font-medium leading-relaxed text-[#CBD5E1]">
                {t.pub.footer.note}
              </p>
              <p className="max-w-[270px] border-l-2 border-[#F4B400]/70 pl-3 text-left text-[11px] italic font-medium leading-relaxed text-[#FDE68A]/95">
                &ldquo;{t.brand.slogan}&rdquo;
              </p>
            </div>

            {/* Quick Links */}
            <div className="flex flex-col items-center sm:items-start">
              <h3 className="mb-3.5 text-[11px] font-bold uppercase tracking-[0.14em] text-[#FDE68A]">
                {t.pub.footer.quickLinks}
              </h3>
              <ul className="grid grid-cols-2 gap-x-6 gap-y-2.5 text-xs text-[#E0E7FF] sm:grid-cols-1">
                {links.map((l) => (
                  <li key={l.href}>
                    <Link
                      href={l.href}
                      className="inline-flex items-center gap-1.5 rounded-md px-1 py-0.5 transition-colors hover:text-[#F4B400] svc-focus"
                    >
                      <span
                        className="h-1 w-1 rounded-full bg-[#F4B400]/55"
                        aria-hidden="true"
                      />
                      <span>{l.label}</span>
                    </Link>
                  </li>
                ))}
              </ul>
            </div>

            {/* Programs */}
            <div className="flex flex-col items-center sm:items-start">
              <h3 className="mb-3.5 text-[11px] font-bold uppercase tracking-[0.14em] text-[#FDE68A]">
                {t.pub.footer.programs}
              </h3>
              <ul className="space-y-2.5 text-xs text-[#E0E7FF]">
                <li>
                  <Link href="/courses" className="transition-colors hover:text-[#F4B400] svc-focus rounded-md">
                    Standard 1–12
                  </Link>
                </li>
                <li>
                  <Link href="/courses" className="transition-colors hover:text-[#F4B400] svc-focus rounded-md">
                    College Commerce
                  </Link>
                </li>
                <li>
                  <Link href="/courses" className="transition-colors hover:text-[#F4B400] svc-focus rounded-md">
                    Diploma Courses
                  </Link>
                </li>
                <li className="flex flex-wrap justify-center gap-2 pt-2 sm:justify-start">
                  <Link
                    href={authHref}
                    className="inline-flex min-h-[36px] items-center gap-1.5 rounded-full border border-[#F4B400]/50 bg-[#F4B400]/16 px-4 text-xs font-bold text-[#FDE68A] transition-colors hover:bg-[#F4B400] hover:text-[#0B1B5B] svc-focus"
                  >
                    <AuthIcon className="h-3.5 w-3.5" aria-hidden="true" />
                    <span>{authLabel}</span>
                  </Link>
                </li>
              </ul>
            </div>

            {/* Contact & Language */}
            <div className="flex flex-col items-center space-y-3 sm:items-start">
              <h3 className="text-[11px] font-bold uppercase tracking-[0.14em] text-[#FDE68A]">
                {t.pub.footer.contact}
              </h3>
              {phone && (
                <a
                  href={`tel:${phone.replace(/[^\d+]/g, "")}`}
                  className="text-xs font-medium text-[#E0E7FF] transition-colors hover:text-[#F4B400] svc-focus rounded-md"
                >
                  {phone}
                </a>
              )}
              {email && (
                <a
                  href={`mailto:${email}`}
                  className="text-xs font-medium text-[#E0E7FF] break-all transition-colors hover:text-[#F4B400] svc-focus rounded-md"
                >
                  {email}
                </a>
              )}
              <div className="pt-1 flex justify-center sm:justify-start">
                <LanguageSelector variant="dark" compact />
              </div>
            </div>
          </div>

          <div className="mt-10 flex flex-col items-center gap-2 border-t border-white/10 pt-5 text-center text-xs text-[#CBD5E1] sm:flex-row sm:justify-between sm:text-left">
            <span className="svc-num">© {new Date().getFullYear()} {t.brand.copyright}</span>
            <span className="font-semibold tracking-wide text-[#FDE68A]">
              {t.brand.tagline}
            </span>
          </div>
        </div>
      </footer>

      {/* Mobile Fixed Bottom Navigation (matching Student Portal, public sections only) */}
      <nav
        className="fixed bottom-0 left-0 right-0 z-30 border-t border-[#E2E8F0] bg-white/98 pb-safe shadow-[0_-4px_20px_-8px_rgba(11,27,91,0.14)] lg:hidden"
        aria-label="Mobile quick navigation"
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
                aria-current={active ? "page" : undefined}
                className={cn(
                  "flex min-h-[58px] flex-col items-center justify-center gap-1 px-1 py-1.5 text-[10px] font-semibold transition-colors svc-focus",
                  active ? "text-[#0B1B5B]" : "text-[#64748B]"
                )}
              >
                <span
                  className={cn(
                    "flex h-7 w-11 items-center justify-center rounded-full transition-all",
                    active ? "bg-[#E0E7FF] text-[#0B1B5B] shadow-xs" : ""
                  )}
                >
                  <Icon className="h-[18px] w-[18px]" aria-hidden="true" />
                </span>
                <span className="max-w-full truncate leading-none">{item.label}</span>
              </Link>
            );
          })}
        </div>
      </nav>
    </div>
  );
}
