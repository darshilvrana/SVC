"use client";

import React from "react";
import { ShieldCheck } from "lucide-react";
import { useI18n } from "@/components/providers/I18nProvider";
import { formatDate } from "@/lib/utils";
import { Badge, Card, EmptyState, PageHeader, TableShell } from "@/components/ui/primitives";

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
    <div className="space-y-5">
      <PageHeader
        title={t.phase5c.audit.title}
        subtitle={t.phase5c.audit.subtitle}
        badge={items.length > 0 ? <Badge variant="indigo">{items.length} Events</Badge> : undefined}
      />

      {items.length === 0 ? (
        <EmptyState
          icon={<ShieldCheck className="h-6 w-6" />}
          title={t.phase5c.audit.title}
          description={t.phase5c.audit.empty}
        />
      ) : (
        <>
          {/* Mobile Audit Cards */}
          <div className="grid grid-cols-1 gap-3 md:hidden">
            {items.map((a) => (
              <Card key={a.id} className="p-4 border-l-4 border-l-[#0B1B5B] space-y-2">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <Badge variant="indigo">{a.action}</Badge>
                  <span className="text-[11px] font-medium text-[#64748B] tabular-nums">
                    {formatDate(a.created_at, locale)}
                  </span>
                </div>
                <p className="text-xs font-semibold text-[#0F172A]">
                  {a.entity_type}
                  {a.entity_id ? ` • ${a.entity_id.slice(0, 8)}` : ""}
                </p>
                <p className="text-[11px] text-[#64748B]">By: {a.actor_name || "System"}</p>
              </Card>
            ))}
          </div>

          {/* Desktop Audit Table */}
          <TableShell className="hidden md:block">
            <table className="w-full text-left text-sm">
              <thead className="border-b border-[#E2E8F0] bg-[#F8FAFC] text-[11px] font-bold uppercase tracking-wider text-[#475569]">
                <tr>
                  <th className="px-4 py-3.5">Action</th>
                  <th className="px-4 py-3.5">Entity</th>
                  <th className="px-4 py-3.5">Actor</th>
                  <th className="px-4 py-3.5 text-right">{t.common.date}</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#E2E8F0]">
                {items.map((a) => (
                  <tr key={a.id} className="hover:bg-[#F8FAFC]/80 transition-colors">
                    <td className="px-4 py-3.5">
                      <Badge variant="indigo">{a.action}</Badge>
                    </td>
                    <td className="px-4 py-3.5 font-mono text-xs text-[#334155]">
                      {a.entity_type}
                      {a.entity_id ? ` • ${a.entity_id.slice(0, 8)}` : ""}
                    </td>
                    <td className="px-4 py-3.5 text-xs font-semibold text-[#475569]">
                      {a.actor_name || "System"}
                    </td>
                    <td className="px-4 py-3.5 text-right text-xs text-[#64748B] tabular-nums">
                      {formatDate(a.created_at, locale)}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </TableShell>
        </>
      )}
    </div>
  );
}
