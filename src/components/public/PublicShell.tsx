"use client";

import React, { useState } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { Menu, X, LogIn, LayoutDashboard, ShieldCheck } from "lucide-react";
import { cn } from "@/lib/utils";
import type { UserRole } from "@/lib/types";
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
    { href: "/announcements", label: t.pub.nav.announcements },
    { href: "/events", label: t.pub.nav.events },
    { href: "/contact", label: t.pub.nav.contact },
  ];

  const isActive = (href: string) =>
    href === "/" ? pathname === "/" : pathname === href || pathname.startsWith(`${href}/`);

  const authHref =
    sessionRole === "ADMIN" ? "/admin" : sessionRole === "STUDENT" ? "/student" : "/login";
  const authLabel =
    sessionRole === "ADMIN"
      ? t.pub.nav.adminDashboard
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
              {sessionRole === "ADMIN" ? (
                <ShieldCheck className="h-4 w-4" aria-hidden="true" />
              ) : sessionRole === "STUDENT" ? (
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
      <footer className="bg-svc-gradient-deep text-white border-t border-[#F4B400]/25">
        <div className="mx-auto max-w-7xl px-4 py-12 sm:px-6 lg:px-8">
          <div className="grid grid-cols-1 gap-8 sm:grid-cols-2 lg:grid-cols-4">
            <div className="space-y-3">
              <SvcLogo variant="light" showTagline />
              <p className="text-xs leading-relaxed text-[#CBD5E1]">{t.pub.footer.note}</p>
            </div>

            <div>
              <h3 className="mb-3 text-xs font-bold uppercase tracking-wider text-[#FDE68A]">
                {t.pub.footer.quickLinks}
              </h3>
              <ul className="space-y-2 text-xs text-[#E0E7FF]">
                {links.map((l) => (
                  <li key={l.href}>
                    <Link href={l.href} className="hover:text-[#F4B400] transition-colors">
                      {l.label}
                    </Link>
                  </li>
                ))}
              </ul>
            </div>

            <div>
              <h3 className="mb-3 text-xs font-bold uppercase tracking-wider text-[#FDE68A]">
                {t.pub.footer.programs}
              </h3>
              <ul className="space-y-2 text-xs text-[#E0E7FF]">
                <li><Link href="/courses" className="hover:text-[#F4B400]">Standard 1–12</Link></li>
                <li><Link href="/courses" className="hover:text-[#F4B400]">College Commerce</Link></li>
                <li><Link href="/courses" className="hover:text-[#F4B400]">Diploma Courses</Link></li>
                <li>
                  <Link href={authHref} className="font-semibold text-[#F4B400] hover:underline">
                    {authLabel}
                  </Link>
                </li>
              </ul>
            </div>

            <div className="space-y-3">
              <h3 className="text-xs font-bold uppercase tracking-wider text-[#FDE68A]">
                {t.pub.footer.contact}
              </h3>
              {phone && <p className="text-xs text-[#E0E7FF]">{phone}</p>}
              {email && <p className="text-xs text-[#E0E7FF]">{email}</p>}
              <div className="pt-1">
                <LanguageSelector variant="dark" compact />
              </div>
            </div>
          </div>

          <div className="mt-10 flex flex-col gap-2 border-t border-white/10 pt-5 text-xs text-[#CBD5E1] sm:flex-row sm:items-center sm:justify-between">
            <span>© {new Date().getFullYear()} {t.brand.copyright}</span>
            <span className="font-medium text-[#FDE68A]">{t.brand.tagline}</span>
          </div>
        </div>
      </footer>
    </div>
  );
}
