"use client";

import React from "react";
import { ShieldCheck } from "lucide-react";
import { useI18n } from "@/components/providers/I18nProvider";
import { formatDate } from "@/lib/utils";
import { Badge, Card, EmptyState, PageHeader } from "@/components/ui/primitives";

interface AuditRow {
  id: string;
  action: string;
  entity_type: string;
  entity_id: string | null;
  actor_name: string | null;
  created_at: string;
}

export function AdminAuditView({ items }: { items: AuditRow[] }) {
  const { t, locale } = useI18n();

  return (
    <div className="space-y-6">
      <PageHeader title={t.phase5c.audit.title} subtitle={t.phase5c.audit.subtitle} />

      <Card className="p-0 overflow-hidden">
        {items.length === 0 ? (
          <div className="p-6">
            <EmptyState
              icon={<ShieldCheck className="h-6 w-6" />}
              title={t.phase5c.audit.title}
              description={t.phase5c.audit.empty}
            />
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left text-sm">
              <thead className="border-b border-[#E2E8F0] bg-[#F8FAFC] text-[11px] font-bold uppercase tracking-wider text-[#475569]">
                <tr>
                  <th className="px-4 py-3">Action</th>
                  <th className="px-4 py-3">Entity</th>
                  <th className="px-4 py-3 hidden sm:table-cell">Actor</th>
                  <th className="px-4 py-3 text-right">{t.common.date}</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#E2E8F0]">
                {items.map((a) => (
                  <tr key={a.id} className="hover:bg-[#F8FAFC]">
                    <td className="px-4 py-3">
                      <Badge variant="indigo">{a.action}</Badge>
                    </td>
                    <td className="px-4 py-3 text-xs text-[#334155]">
                      {a.entity_type}
                      {a.entity_id ? ` • ${a.entity_id.slice(0, 8)}` : ""}
                    </td>
                    <td className="px-4 py-3 hidden sm:table-cell text-xs text-[#475569]">
                      {a.actor_name || "System"}
                    </td>
                    <td className="px-4 py-3 text-right text-xs text-[#64748B]">
                      {formatDate(a.created_at, locale)}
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
