"use client";

import React from "react";
import { useRouter } from "next/navigation";
import { Globe, LogOut, ShieldCheck } from "lucide-react";
import { useI18n } from "@/components/providers/I18nProvider";
import { LanguageSelector } from "@/components/brand/LanguageSelector";
import { PasswordChangeForm } from "@/components/auth/PasswordChangeForm";
import { Button, Card, PageHeader } from "@/components/ui/primitives";

export function StudentSettingsView() {
  const { t } = useI18n();
  const router = useRouter();

  async function handleLogout() {
    await fetch("/api/auth/logout", { method: "POST" });
    router.replace("/login");
    router.refresh();
  }

  return (
    <div className="mx-auto max-w-4xl space-y-6">
      <PageHeader
        title={t.student.settingsTitle}
        subtitle={t.student.settingsSubtitle}
      />

      <Card accent="indigo">
        <div className="flex flex-col items-center gap-4 text-center">
          <div className="flex flex-col items-center gap-2">
            <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-2xl border border-[#C7D2FE] bg-gradient-to-br from-[#E0E7FF] to-white text-[#0B1B5B] shadow-xs">
              <Globe className="h-5 w-5" aria-hidden="true" />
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
          <ShieldCheck className="h-3.5 w-3.5 text-[#0B1B5B]" aria-hidden="true" />
          <span>Account Security</span>
        </div>
        <PasswordChangeForm />
      </div>

      <Card className="border-[#FECACA] bg-gradient-to-r from-[#FEF2F2]/70 to-white">
        <div className="flex flex-col items-center justify-between gap-4 text-center sm:flex-row sm:text-left">
          <div>
            <h2 className="text-base font-extrabold text-[#991B1B]">{t.common.logout}</h2>
            <p className="text-xs text-[#64748B]">{t.common.confirmLogout}</p>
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
