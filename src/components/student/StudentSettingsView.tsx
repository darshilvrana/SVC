"use client";

import React from "react";
import { useRouter } from "next/navigation";
import { Globe, LogOut } from "lucide-react";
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
    <div className="space-y-6">
      <PageHeader
        title={t.student.settingsTitle}
        subtitle={t.student.settingsSubtitle}
      />

      <Card>
        <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
          <div className="flex items-center gap-3">
            <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-[#E0E7FF] text-[#0B1B5B]">
              <Globe className="h-5 w-5" aria-hidden="true" />
            </div>
            <div>
              <h2 className="text-base font-bold text-[#0B1B5B]">{t.languages.label}</h2>
              <p className="text-xs text-[#64748B]">
                English • ગુજરાતી • हिन्दी
              </p>
            </div>
          </div>
          <LanguageSelector variant="pill" />
        </div>
      </Card>

      <PasswordChangeForm />

      <Card className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div>
          <h2 className="text-base font-bold text-[#0B1B5B]">{t.common.logout}</h2>
          <p className="text-xs text-[#64748B]">{t.common.confirmLogout}</p>
        </div>
        <Button variant="danger" onClick={handleLogout}>
          <LogOut className="h-4 w-4" aria-hidden="true" />
          <span>{t.common.logout}</span>
        </Button>
      </Card>
    </div>
  );
}
