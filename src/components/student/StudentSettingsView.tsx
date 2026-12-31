"use client";

import React from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { ArrowRight, Globe, LogOut, ShieldCheck, User } from "lucide-react";
import { useI18n } from "@/components/providers/I18nProvider";
import { LanguageSelector } from "@/components/brand/LanguageSelector";
import { PasswordChangeForm } from "@/components/auth/PasswordChangeForm";
import { Button, Card, PageHeader } from "@/components/ui/primitives";

export function StudentSettingsView() {
  const { t } = useI18n();
  const router = useRouter();

  async function handleLogout() {
    const pushState = (
      window as Window & {
        __svcPushState?: { fcmToken: string | null; deviceId: string | null };
      }
    ).__svcPushState;
    if (pushState?.fcmToken || pushState?.deviceId) {
      await fetch("/api/auth/logout", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          fcmToken: pushState.fcmToken,
          deviceId: pushState.deviceId,
        }),
      });
      if (window.__svcPushState) window.__svcPushState.fcmToken = null;
    } else {
      await fetch("/api/auth/logout", { method: "POST" });
    }
    router.replace("/login");
    router.refresh();
  }

  return (
    <div className="mx-auto max-w-4xl space-y-6 animate-svc-enter">
      <PageHeader
        title={t.student.settingsTitle}
        subtitle={t.student.settingsSubtitle}
        action={
          <Link
            href="/student/profile"
            className="inline-flex min-h-[42px] items-center gap-2 rounded-xl border border-[#CBD5E1] bg-white px-4 text-xs font-bold text-[#0B1B5B] shadow-xs hover:border-[#0B1B5B]/35 hover:bg-[#E0E7FF]/35 svc-focus"
          >
            <User className="h-4 w-4 text-[#0B1B5B]" aria-hidden="true" />
            <span>{t.nav.student.profile}</span>
            <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
          </Link>
        }
      />

      <Card accent="indigo">
        <div className="flex flex-col items-center gap-4 text-center">
          <div className="flex flex-col items-center gap-2">
            <div className="flex items-center gap-2">
              <span className="svc-num flex h-6 w-6 items-center justify-center rounded-lg bg-[#0B1B5B] text-[10.5px] font-black text-[#F4B400]">
                01
              </span>
              <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-2xl border border-[#C7D2FE] bg-gradient-to-br from-[#E0E7FF] to-white text-[#0B1B5B] shadow-xs">
                <Globe className="h-5 w-5" aria-hidden="true" />
              </div>
            </div>
            <div>
              <h2 className="text-lg font-extrabold tracking-tight text-[#0B1B5B]">
                {t.languages.label}
              </h2>
              <p className="text-xs text-[#64748B]">English • ગુજરાતી • हिन्दी</p>
            </div>
          </div>
          <LanguageSelector variant="pill" />
        </div>
      </Card>

      <div className="space-y-2.5">
        <div className="flex items-center justify-center gap-2 text-[11px] font-bold uppercase tracking-[0.12em] text-[#64748B]">
          <span className="svc-num flex h-5 w-5 items-center justify-center rounded-md bg-[#0B1B5B] text-[10px] font-black text-[#F4B400]">
            02
          </span>
          <ShieldCheck className="h-3.5 w-3.5 text-[#0B1B5B]" aria-hidden="true" />
          <span>{t.auth.passwordLabel}</span>
        </div>
        <PasswordChangeForm />
      </div>

      <Card className="border-[#FECACA] bg-gradient-to-r from-[#FEF2F2]/75 to-white">
        <div className="flex flex-col items-center justify-between gap-4 text-center sm:flex-row sm:text-left">
          <div className="flex items-center gap-3">
            <span className="svc-num flex h-6 w-6 shrink-0 items-center justify-center rounded-lg bg-[#991B1B] text-[10.5px] font-black text-white">
              03
            </span>
            <div>
              <h2 className="text-base font-extrabold text-[#991B1B]">{t.common.logout}</h2>
              <p className="text-xs text-[#64748B]">{t.common.confirmLogout}</p>
            </div>
          </div>
          <Button variant="danger" onClick={handleLogout} className="w-full sm:w-auto">
            <LogOut className="h-4 w-4" aria-hidden="true" />
            <span>{t.common.logout}</span>
          </Button>
        </div>
      </Card>
    </div>
  );
}
