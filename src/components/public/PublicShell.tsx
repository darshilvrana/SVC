"use client";

import React, { useState } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { Menu, X, LogIn, LayoutDashboard, ShieldCheck } from "lucide-react";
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
  const [menuOpen, setMenuOpen] = useState(false);

  const links = [
    { href: "/", label: t.pub.nav.home },
    { href: "/about", label: t.pub.nav.about },
    { href: "/courses", label: t.pub.nav.courses },
    { href: "/fees", label: t.phase5c.feesNav },
    { href: "/announcements", label: t.pub.nav.announcements },
    { href: "/events", label: t.pub.nav.events },
    { href: "/contact", label: t.pub.nav.contact },
  ];

  const isActive = (href: string) =>
    href === "/" ? pathname === "/" : pathname === href || pathname.startsWith(`${href}/`);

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

  return (
    <div className="min-h-dvh flex flex-col bg-[#F8FAFC] text-[#0F172A]">
      {/* Sticky Public Header */}
      <header className="sticky top-0 z-40 border-b border-[#E2E8F0] bg-white/95 backdrop-blur-md">
        <div className="mx-auto flex h-16 max-w-7xl items-center justify-between gap-3 px-4 sm:px-6 lg:px-8">
          <Link href="/" className="shrink-0 svc-focus rounded-xl">
            <SvcLogo variant="dark" />
          </Link>

          {/* Desktop Navigation */}
          <nav className="hidden lg:flex items-center gap-1" aria-label="Public navigation">
            {links.map((item) => (
              <Link
                key={item.href}
                href={item.href}
                className={cn(
                  "rounded-lg px-3 py-2 text-xs font-semibold transition-colors svc-focus whitespace-nowrap",
                  isActive(item.href)
                    ? "bg-[#E0E7FF] text-[#0B1B5B]"
                    : "text-[#334155] hover:bg-[#F1F5F9] hover:text-[#0B1B5B]"
                )}
              >
                {item.label}
              </Link>
            ))}
          </nav>

          {/* Right Actions */}
          <div className="flex items-center gap-2 shrink-0">
            <div className="hidden sm:block">
              <LanguageSelector variant="light" compact />
            </div>
            <Link
              href={authHref}
              className="hidden sm:inline-flex min-h-[40px] items-center gap-2 rounded-xl bg-[#F4B400] px-4 py-2 text-xs font-bold text-[#0B1B5B] shadow-xs transition-colors hover:bg-[#E0A500] svc-focus whitespace-nowrap"
            >
              {isAdminRole(sessionRole) ? (
                <ShieldCheck className="h-4 w-4" aria-hidden="true" />
              ) : sessionRole ? (
                <LayoutDashboard className="h-4 w-4" aria-hidden="true" />
              ) : (
                <LogIn className="h-4 w-4" aria-hidden="true" />
              )}
              <span>{authLabel}</span>
            </Link>
            <button
              type="button"
              onClick={() => setMenuOpen((v) => !v)}
              className="flex h-10 w-10 items-center justify-center rounded-xl border border-[#E2E8F0] text-[#0B1B5B] hover:bg-[#E0E7FF]/50 lg:hidden svc-focus"
              aria-label={menuOpen ? t.common.closeMenu : t.common.openMenu}
            >
              {menuOpen ? <X className="h-5 w-5" /> : <Menu className="h-5 w-5" />}
            </button>
          </div>
        </div>

        {/* Mobile Dropdown Menu */}
        {menuOpen && (
          <div className="border-t border-[#E2E8F0] bg-white px-4 py-4 shadow-lg lg:hidden animate-svc-fade">
            <nav className="flex flex-col gap-1">
              {links.map((item) => (
                <Link
                  key={item.href}
                  href={item.href}
                  onClick={() => setMenuOpen(false)}
                  className={cn(
                    "flex min-h-[44px] items-center rounded-xl px-4 text-sm font-semibold",
                    isActive(item.href)
                      ? "bg-[#E0E7FF] text-[#0B1B5B]"
                      : "text-[#334155] hover:bg-[#F8FAFC]"
                  )}
                >
                  {item.label}
                </Link>
              ))}
            </nav>
            <div className="mt-4 flex flex-col gap-3 border-t border-[#E2E8F0] pt-4">
              <div className="flex items-center justify-between">
                <span className="text-xs font-semibold text-[#64748B]">{t.languages.label}</span>
                <LanguageSelector variant="light" compact />
              </div>
              <Link
                href={authHref}
                onClick={() => setMenuOpen(false)}
                className="flex min-h-[44px] items-center justify-center gap-2 rounded-xl bg-[#F4B400] px-4 text-sm font-bold text-[#0B1B5B]"
              >
                <LogIn className="h-4 w-4" aria-hidden="true" />
                <span>{authLabel}</span>
              </Link>
            </div>
          </div>
        )}
      </header>

      {/* Main Content */}
      <main className="flex-1">{children}</main>

      {/* Footer */}
      <footer className="relative overflow-hidden bg-svc-gradient-deep text-white">
        {/* Subtle Gold Hairline Accent */}
        <div
          className="h-[2px] w-full bg-gradient-to-r from-transparent via-[#F4B400]/65 to-transparent"
          aria-hidden="true"
        />

        <div className="mx-auto max-w-7xl px-5 py-12 sm:px-6 lg:px-8">
          <div className="grid grid-cols-1 gap-9 text-center sm:grid-cols-2 sm:gap-8 sm:text-left lg:grid-cols-4">
            {/* Brand Column */}
            <div className="flex flex-col items-center space-y-3 sm:items-start">
              <SvcLogo variant="light" layout="sidebar" showTagline />
              <div
                className="h-0.5 w-10 rounded-full bg-[#F4B400]/50 sm:hidden"
                aria-hidden="true"
              />
              <p className="max-w-xs text-xs leading-relaxed text-[#CBD5E1]">
                {t.pub.footer.note}
              </p>
            </div>

            {/* Quick Links */}
            <div className="flex flex-col items-center sm:items-start">
              <h3 className="mb-3.5 text-[11px] font-bold uppercase tracking-[0.12em] text-[#FDE68A]">
                {t.pub.footer.quickLinks}
              </h3>
              <ul className="space-y-2.5 text-xs text-[#E0E7FF]">
                {links.map((l) => (
                  <li key={l.href}>
                    <Link
                      href={l.href}
                      className="inline-block rounded-md px-1 py-0.5 transition-colors hover:text-[#F4B400] svc-focus"
                    >
                      {l.label}
                    </Link>
                  </li>
                ))}
              </ul>
            </div>

            {/* Programs */}
            <div className="flex flex-col items-center sm:items-start">
              <h3 className="mb-3.5 text-[11px] font-bold uppercase tracking-[0.12em] text-[#FDE68A]">
                {t.pub.footer.programs}
              </h3>
              <ul className="space-y-2.5 text-xs text-[#E0E7FF]">
                <li>
                  <Link href="/courses" className="transition-colors hover:text-[#F4B400]">
                    Standard 1–12
                  </Link>
                </li>
                <li>
                  <Link href="/courses" className="transition-colors hover:text-[#F4B400]">
                    College Commerce
                  </Link>
                </li>
                <li>
                  <Link href="/courses" className="transition-colors hover:text-[#F4B400]">
                    Diploma Courses
                  </Link>
                </li>
                <li className="pt-1">
                  <Link
                    href={authHref}
                    className="inline-flex min-h-[34px] items-center gap-1.5 rounded-full border border-[#F4B400]/45 bg-[#F4B400]/15 px-4 text-xs font-bold text-[#FDE68A] transition-colors hover:bg-[#F4B400] hover:text-[#0B1B5B] svc-focus"
                  >
                    {authLabel}
                  </Link>
                </li>
              </ul>
            </div>

            {/* Contact & Language */}
            <div className="flex flex-col items-center space-y-3 sm:items-start">
              <h3 className="text-[11px] font-bold uppercase tracking-[0.12em] text-[#FDE68A]">
                {t.pub.footer.contact}
              </h3>
              {phone && <p className="text-xs text-[#E0E7FF]">{phone}</p>}
              {email && <p className="text-xs text-[#E0E7FF] break-all">{email}</p>}
              <div className="pt-1 flex justify-center sm:justify-start">
                <LanguageSelector variant="dark" compact />
              </div>
            </div>
          </div>

          <div className="mt-10 flex flex-col items-center gap-2 border-t border-white/10 pt-5 text-center text-xs text-[#CBD5E1] sm:flex-row sm:justify-between sm:text-left">
            <span>© {new Date().getFullYear()} {t.brand.copyright}</span>
            <span className="font-semibold tracking-wide text-[#FDE68A]">
              {t.brand.tagline}
            </span>
          </div>
        </div>
      </footer>
    </div>
  );
}
