"use client";

import React, { useState } from "react";
import { useRouter } from "next/navigation";
import {
  Eye,
  EyeOff,
  Lock,
  User,
  ShieldCheck,
  CheckCircle2,
  AlertTriangle,
  HelpCircle,
} from "lucide-react";
import { useI18n } from "@/components/providers/I18nProvider";
import { SvcLogo } from "@/components/brand/SvcLogo";
import { LanguageSelector } from "@/components/brand/LanguageSelector";
import { BackPill, Button, Input } from "@/components/ui/primitives";
import { LoginVisual } from "@/components/ui/LoginVisual";

export function LoginForm({
  adminProvisioned,
  nextPath = null,
}: {
  adminProvisioned: boolean;
  nextPath?: string | null;
}) {
  const { t } = useI18n();
  const router = useRouter();

  const [username, setUsername] = useState("");
  const [password, setPassword] = useState("");
  const [rememberMe, setRememberMe] = useState(false);
  const [showPassword, setShowPassword] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [errorKey, setErrorKey] = useState<string | null>(null);
  const [showHelp, setShowHelp] = useState(false);

  const resolveErrorMessage = (key: string | null): string | null => {
    if (!key) return null;
    const errors = t.auth.errors as Record<string, string>;
    return errors[key] ?? errors.invalidCredentials;
  };

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setErrorKey(null);

    if (!username.trim()) {
      setErrorKey("usernameRequired");
      return;
    }
    if (!password) {
      setErrorKey("passwordRequired");
      return;
    }

    setSubmitting(true);
    try {
      const res = await fetch("/api/auth/login", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          username: username.trim(),
          password,
          rememberMe,
          ...(nextPath ? { next: nextPath } : {}),
        }),
      });
      const data = (await res.json().catch(() => ({}))) as {
        ok?: boolean;
        error?: string;
        redirectTo?: string;
      };

      if (!res.ok || !data.ok) {
        setErrorKey(data.error ?? "invalidCredentials");
        setSubmitting(false);
        return;
      }

      // Immediately flush HttpOnly session cookie to disk in Android Capacitor WebView
      // so closing/swiping away the app never loses the authenticated session.
      try {
        (
          window as Window & { SvcAndroidCookies?: { flush?: () => void } }
        ).SvcAndroidCookies?.flush?.();
      } catch {
        // Non-fatal on web browsers
      }

      router.replace(data.redirectTo || "/");
      router.refresh();
    } catch {
      setErrorKey("networkError");
      setSubmitting(false);
    }
  }

  const errorMessage = resolveErrorMessage(errorKey);

  return (
    <div className="min-h-dvh w-full bg-[#F8FAFC] flex flex-col lg:flex-row">
      {/* Left Brand Showcase Panel — compact header on mobile so full login fits without scrolling */}
      <aside className="relative z-20 bg-svc-gradient-deep text-white lg:w-[46%] xl:w-[48%] px-4 py-4 sm:px-8 sm:py-5 lg:px-12 lg:py-12 flex flex-col justify-between overflow-x-clip">
        <LoginVisual />

        <div className="relative z-30 flex items-center justify-between gap-3">
          <SvcLogo variant="light" />
          <div className="lg:hidden">
            <LanguageSelector variant="dark" compact />
          </div>
        </div>

        <div className="relative z-10 mt-3 mb-0 lg:my-auto max-w-lg animate-svc-enter">
          <div className="hidden lg:inline-flex items-center gap-2 rounded-full border border-[#F4B400]/40 bg-[#F4B400]/15 px-3 py-1 text-xs font-semibold text-[#FDE68A] mb-5">
            <ShieldCheck className="h-3.5 w-3.5" aria-hidden="true" />
            <span>{t.brand.tagline}</span>
          </div>

          <h1 className="text-lg sm:text-2xl lg:text-3xl xl:text-4xl font-extrabold tracking-tight leading-tight text-balance">
            {t.brand.name}
          </h1>
          <blockquote className="mt-3 hidden lg:block border-l-2 border-[#F4B400] pl-3.5 text-sm italic font-medium text-[#FDE68A]/95">
            &ldquo;{t.brand.slogan}&rdquo;
          </blockquote>
          <p className="mt-1 lg:mt-3 text-[11.5px] sm:text-sm lg:text-base text-[#E0E7FF]/90 leading-snug lg:leading-relaxed line-clamp-2 lg:line-clamp-none">
            {t.auth.featureBody}
          </p>

          <ul className="mt-7 hidden lg:grid gap-3">
            {[
              t.auth.featurePoints.one,
              t.auth.featurePoints.two,
              t.auth.featurePoints.three,
            ].map((point) => (
              <li
                key={point}
                className="flex items-center gap-3 rounded-xl border border-white/12 bg-white/6 px-4 py-3 text-sm text-[#F8FAFC] transition-colors hover:border-[#F4B400]/35 hover:bg-white/10"
              >
                <CheckCircle2 className="h-4 w-4 shrink-0 text-[#F4B400]" aria-hidden="true" />
                <span>{point}</span>
              </li>
            ))}
          </ul>
        </div>

        <div className="relative z-10 hidden lg:flex items-center justify-between text-xs text-[#CBD5E1]">
          <span>© {new Date().getFullYear()} {t.brand.shortName}</span>
          <span>{t.brand.copyright}</span>
        </div>
      </aside>

      {/* Right Authentication Form Panel */}
      <main className="flex-1 flex flex-col justify-start lg:justify-between px-4 py-3 sm:px-8 sm:py-5 lg:px-16 lg:py-6 relative">
        {/* Home pill (mobile + desktop) & Desktop Language Switcher in normal flow */}
        <div className="flex items-center justify-between gap-3 pb-2.5 lg:pb-4">
          <BackPill href="/" label={`${t.brand.shortName} ${t.pub.nav.home}`} />
          <div className="hidden lg:block">
            <LanguageSelector variant="pill" />
          </div>
        </div>

        <div className="mx-auto w-full max-w-md lg:my-auto animate-svc-scale">
          {!adminProvisioned && (
            <div className="mb-3 sm:mb-5 flex items-start gap-2.5 rounded-2xl border border-[#FDE68A] bg-[#FFFBEB] p-3 text-xs text-[#78350F]">
              <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0 text-[#D97706]" aria-hidden="true" />
              <div>
                <p className="font-bold text-[#92400E]">{t.auth.setupNoticeTitle}</p>
                <p className="mt-0.5 leading-relaxed">{t.auth.setupNoticeBody}</p>
              </div>
            </div>
          )}

          <div className="relative overflow-hidden svc-card p-5 sm:p-6 lg:p-8 shadow-[0_16px_38px_-14px_rgba(11,27,91,0.16)] border-[#E2E8F0]">
            <span
              className="pointer-events-none absolute inset-x-0 top-0 h-[3px] bg-gradient-to-r from-[#0B1B5B] via-[#F4B400] to-[#0B1B5B]"
              aria-hidden="true"
            />
            <div className="mb-4 lg:mb-6">
              <h2 className="svc-h2 text-[#0B1B5B]">
                {t.auth.title}
              </h2>
              <p className="mt-0.5 text-xs sm:text-sm text-[#64748B]">{t.auth.subtitle}</p>
            </div>

            {errorMessage && (
              <div
                role="alert"
                className="mb-3.5 rounded-xl border border-[#FECACA] bg-[#FEF2F2] px-3.5 py-2.5 text-xs sm:text-sm font-medium text-[#991B1B]"
              >
                {errorMessage}
              </div>
            )}

            <form onSubmit={handleSubmit} className="space-y-3 lg:space-y-4" noValidate>
              <div>
                <label
                  htmlFor="svc-username"
                  className="mb-1.5 block text-xs font-semibold text-[#0F172A] sm:text-sm"
                >
                  {t.auth.usernameLabel}
                </label>
                <div className="relative">
                  <User
                    className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-[#64748B]"
                    aria-hidden="true"
                  />
                  <Input
                    id="svc-username"
                    name="username"
                    type="text"
                    autoComplete="username"
                    autoCapitalize="none"
                    spellCheck={false}
                    value={username}
                    onChange={(e) => setUsername(e.target.value)}
                    placeholder={t.auth.usernamePlaceholder}
                    className="pl-10"
                    error={errorKey === "usernameRequired" || errorKey === "invalidCredentials"}
                  />
                </div>
              </div>

              <div>
                <label
                  htmlFor="svc-password"
                  className="mb-1.5 block text-xs font-semibold text-[#0F172A] sm:text-sm"
                >
                  {t.auth.passwordLabel}
                </label>
                <div className="relative">
                  <Lock
                    className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-[#64748B]"
                    aria-hidden="true"
                  />
                  <Input
                    id="svc-password"
                    name="password"
                    type={showPassword ? "text" : "password"}
                    autoComplete="current-password"
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    placeholder={t.auth.passwordPlaceholder}
                    className="pl-10 pr-12"
                    error={errorKey === "passwordRequired" || errorKey === "invalidCredentials"}
                  />
                  <button
                    type="button"
                    onClick={() => setShowPassword((prev) => !prev)}
                    aria-label={showPassword ? t.auth.hidePassword : t.auth.showPassword}
                    className="absolute right-2 top-1/2 -translate-y-1/2 flex h-9 w-9 items-center justify-center rounded-lg text-[#64748B] hover:bg-[#E0E7FF]/60 hover:text-[#0B1B5B] svc-focus"
                  >
                    {showPassword ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                  </button>
                </div>
              </div>

              <div className="flex items-center justify-between gap-2 pt-0.5">
                <label className="inline-flex min-h-[36px] cursor-pointer items-center gap-2 text-xs sm:text-sm text-[#475569] select-none">
                  <input
                    type="checkbox"
                    checked={rememberMe}
                    onChange={(e) => setRememberMe(e.target.checked)}
                    className="h-4 w-4 rounded border-[#CBD5E1] text-[#0B1B5B] accent-[#0B1B5B]"
                  />
                  <span>{t.auth.rememberMe}</span>
                </label>
              </div>

              <Button
                type="submit"
                variant="gold"
                size="lg"
                loading={submitting}
                className="w-full mt-2"
              >
                {submitting ? t.auth.signingIn : t.auth.signIn}
              </Button>
            </form>

            <div className="mt-4 lg:mt-6 border-t border-[#E2E8F0] pt-3 lg:pt-4">
              <button
                type="button"
                onClick={() => setShowHelp((prev) => !prev)}
                className="inline-flex min-h-[32px] items-center gap-1.5 text-xs font-semibold text-[#0B1B5B] hover:underline svc-focus rounded-md"
              >
                <HelpCircle className="h-3.5 w-3.5 text-[#8B5CF6]" aria-hidden="true" />
                <span>{t.auth.forgotTitle}</span>
              </button>
              {showHelp && (
                <p className="mt-1.5 rounded-xl bg-[#E0E7FF]/50 px-3 py-2 text-xs leading-relaxed text-[#1E293B]">
                  {t.auth.forgotBody}
                </p>
              )}
              <p className="mt-2 text-[10.5px] sm:text-[11px] text-[#64748B]">{t.auth.noSignupNote}</p>
            </div>
          </div>

          <p className="mt-3 text-center text-[10.5px] text-[#64748B] lg:hidden">
            © {new Date().getFullYear()} {t.brand.copyright}
          </p>
        </div>
      </main>
    </div>
  );
}
