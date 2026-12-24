"use client";

import React from "react";
import { Globe, ShieldCheck, Building2 } from "lucide-react";
import { useI18n } from "@/components/providers/I18nProvider";
import { formatDate } from "@/lib/utils";
import { LanguageSelector } from "@/components/brand/LanguageSelector";
import { PasswordChangeForm } from "@/components/auth/PasswordChangeForm";
import { Card, EmptyState, PageHeader } from "@/components/ui/primitives";

interface AuditItem {
  id: string;
  action: string;
  entity_type: string;
  entity_id: string | null;
  created_at: string;
  actor_name: string | null;
}

export function AdminSettingsView({ recentLogs }: { recentLogs: AuditItem[] }) {
  const { t, locale } = useI18n();

  return (
    <div className="space-y-6">
      <PageHeader
        title={t.admin.settingsTitle}
        subtitle={t.admin.settingsSubtitle}
      />

      <Card>
        <div className="flex items-start gap-3">
          <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-[#0B1B5B] text-[#F4B400]">
            <Building2 className="h-5 w-5" aria-hidden="true" />
          </div>
          <div>
            <h2 className="text-base font-bold text-[#0B1B5B]">{t.admin.instituteInfo}</h2>
            <p className="mt-1 text-sm font-semibold text-[#0F172A]">{t.brand.name}</p>
            <p className="text-xs text-[#64748B]">{t.brand.shortName} • {t.brand.tagline}</p>
          </div>
        </div>
      </Card>

      <Card>
        <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
          <div className="flex items-center gap-3">
            <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-[#E0E7FF] text-[#0B1B5B]">
              <Globe className="h-5 w-5" aria-hidden="true" />
            </div>
            <div>
              <h2 className="text-base font-bold text-[#0B1B5B]">{t.languages.label}</h2>
              <p className="text-xs text-[#64748B]">English • ગુજરાતી • हिन्दी</p>
            </div>
          </div>
          <LanguageSelector variant="pill" />
        </div>
      </Card>

      <PasswordChangeForm />

      <Card>
        <div className="mb-4 flex items-center gap-2">
          <ShieldCheck className="h-5 w-5 text-[#0B1B5B]" aria-hidden="true" />
          <div>
            <h2 className="text-base font-bold text-[#0B1B5B]">{t.admin.recentActivity}</h2>
            <p className="text-xs text-[#64748B]">{t.admin.securityNote}</p>
          </div>
        </div>
        {recentLogs.length === 0 ? (
          <EmptyState
            icon={<ShieldCheck className="h-5 w-5" />}
            title={t.admin.noActivityTitle}
            description={t.admin.noActivityBody}
          />
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead className="border-b border-[#E2E8F0] bg-[#F8FAFC] text-[#475569]">
                <tr>
                  <th className="px-3 py-2.5 font-semibold">{t.common.actions}</th>
                  <th className="px-3 py-2.5 font-semibold">{t.common.status}</th>
                  <th className="px-3 py-2.5 font-semibold">{t.common.date}</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#E2E8F0]">
                {recentLogs.map((log) => (
                  <tr key={log.id}>
                    <td className="px-3 py-2.5 font-semibold text-[#0F172A]">{log.action}</td>
                    <td className="px-3 py-2.5 text-[#475569]">
                      {log.actor_name || t.brand.shortName} • {log.entity_type}
                    </td>
                    <td className="px-3 py-2.5 text-[#64748B] whitespace-nowrap">
                      {formatDate(log.created_at, locale)}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </Card>
    </div>
  );
}
