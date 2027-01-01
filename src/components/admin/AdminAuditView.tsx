"use client";

import React, { useMemo, useState } from "react";
import { Search, ShieldCheck, X } from "lucide-react";
import { useI18n } from "@/components/providers/I18nProvider";
import { cn, formatDate } from "@/lib/utils";
import { SortableHeader, cycleSortState, type SortState } from "@/components/ui/SortableHeader";
import { sortRows } from "@/lib/table-sort";
import { Badge, Card, EmptyState, Input, PageHeader, TableShell } from "@/components/ui/primitives";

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
  const [query, setQuery] = useState("");
  const [entityFilter, setEntityFilter] = useState("ALL");
  type AuditSortKey = "action" | "entity_type" | "actor_name" | "created_at";
  const DEFAULT_AUDIT_SORT: SortState<AuditSortKey> = { key: "created_at", dir: "desc" };
  const [sort, setSort] = useState<SortState<AuditSortKey>>(DEFAULT_AUDIT_SORT);

  const entityTypes = useMemo(() => {
    const map = new Map<string, number>();
    for (const a of items) {
      map.set(a.entity_type, (map.get(a.entity_type) ?? 0) + 1);
    }
    return Array.from(map.entries()).sort((a, b) => b[1] - a[1]);
  }, [items]);

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    const list = items.filter((a) => {
      if (entityFilter !== "ALL" && a.entity_type !== entityFilter) return false;
      if (!q) return true;
      return (
        a.action.toLowerCase().includes(q) ||
        a.entity_type.toLowerCase().includes(q) ||
        (a.entity_id || "").toLowerCase().includes(q) ||
        (a.actor_name || "").toLowerCase().includes(q)
      );
    });
    return sortRows(list, sort, {
      action: { type: "text", get: (r) => r.action },
      entity_type: { type: "text", get: (r) => r.entity_type },
      actor_name: { type: "text", get: (r) => r.actor_name },
      created_at: { type: "date", get: (r) => r.created_at },
    });
  }, [items, query, entityFilter, sort]);

  const handleSort = (key: AuditSortKey) =>
    setSort((prev) => cycleSortState(prev, key, DEFAULT_AUDIT_SORT));

  return (
    <div className="space-y-5 animate-svc-enter">
      <PageHeader
        title={t.phase5c.audit.title}
        subtitle={t.phase5c.audit.subtitle}
        badge={
          items.length > 0 ? (
            <Badge variant="indigo">
              <span className="svc-num">{filtered.length}</span>
            </Badge>
          ) : undefined
        }
      />

      {items.length > 0 && (
        <Card className="p-4 space-y-3">
          <div className="relative">
            <Search className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-[#64748B]" aria-hidden="true" />
            <Input
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder={t.common.search}
              className="pl-10 pr-10"
              aria-label={t.common.search}
            />
            {query && (
              <button
                type="button"
                onClick={() => setQuery("")}
                aria-label={t.common.close}
                className="absolute right-2 top-1/2 -translate-y-1/2 flex h-8 w-8 items-center justify-center rounded-lg text-[#64748B] hover:bg-[#F1F5F9] hover:text-[#0B1B5B] svc-focus"
              >
                <X className="h-4 w-4" aria-hidden="true" />
              </button>
            )}
          </div>

          {entityTypes.length > 1 && (
            <div className="flex flex-wrap gap-1.5" role="group" aria-label={t.phase5c.audit.title}>
              <button
                type="button"
                aria-pressed={entityFilter === "ALL"}
                onClick={() => setEntityFilter("ALL")}
                className={cn(
                  "inline-flex min-h-[36px] items-center gap-1.5 rounded-xl border px-3 text-xs font-bold transition-colors cursor-pointer svc-focus",
                  entityFilter === "ALL"
                    ? "border-[#0B1B5B] bg-[#0B1B5B] text-white"
                    : "border-[#E2E8F0] bg-[#F8FAFC] text-[#475569] hover:border-[#0B1B5B]/30 hover:text-[#0B1B5B]"
                )}
              >
                <span>{t.common.all}</span>
                <span className={cn("svc-num rounded-full px-1.5 py-0.5 text-[10px]", entityFilter === "ALL" ? "bg-[#F4B400]/25 text-[#FDE68A]" : "bg-[#E2E8F0] text-[#475569]")}>
                  {items.length}
                </span>
              </button>
              {entityTypes.slice(0, 8).map(([entity, count]) => {
                const active = entityFilter === entity;
                return (
                  <button
                    key={entity}
                    type="button"
                    aria-pressed={active}
                    onClick={() => setEntityFilter(entity)}
                    className={cn(
                      "inline-flex min-h-[36px] items-center gap-1.5 rounded-xl border px-3 text-xs font-bold transition-colors cursor-pointer svc-focus",
                      active
                        ? "border-[#0B1B5B] bg-[#0B1B5B] text-white"
                        : "border-[#E2E8F0] bg-[#F8FAFC] text-[#475569] hover:border-[#0B1B5B]/30 hover:text-[#0B1B5B]"
                    )}
                  >
                    <span>{entity}</span>
                    <span className={cn("svc-num rounded-full px-1.5 py-0.5 text-[10px]", active ? "bg-[#F4B400]/25 text-[#FDE68A]" : "bg-[#E2E8F0] text-[#475569]")}>
                      {count}
                    </span>
                  </button>
                );
              })}
            </div>
          )}
        </Card>
      )}

      {filtered.length === 0 ? (
        <EmptyState
          icon={<ShieldCheck className="h-6 w-6" />}
          title={t.phase5c.audit.title}
          description={t.phase5c.audit.empty}
        />
      ) : (
        <>
          {/* Mobile Audit Cards */}
          <div className="grid grid-cols-1 gap-3 md:hidden">
            {filtered.map((a) => (
              <Card key={a.id} className="p-4 border-l-4 border-l-[#0B1B5B] space-y-2">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <Badge variant="indigo">{a.action}</Badge>
                  <span className="text-[11px] font-medium text-[#64748B] svc-num">
                    {formatDate(a.created_at, locale)}
                  </span>
                </div>
                <p className="text-xs font-semibold text-[#0F172A]">
                  {a.entity_type}
                  {a.entity_id ? ` • ${a.entity_id.slice(0, 8)}` : ""}
                </p>
                <p className="text-[11px] text-[#64748B]">{a.actor_name || "System"}</p>
              </Card>
            ))}
          </div>

          {/* Desktop Audit Table */}
          <TableShell className="hidden md:block">
            <table className="w-full text-left text-sm">
              <thead className="border-b border-[#E2E8F0] bg-[#F8FAFC] text-[11px] font-bold uppercase tracking-wider text-[#475569]">
                <tr>
                  <SortableHeader label="Action" sortKey="action" sort={sort} onSort={handleSort} className="px-4 py-3.5" />
                  <SortableHeader label="Entity" sortKey="entity_type" sort={sort} onSort={handleSort} className="px-4 py-3.5" />
                  <SortableHeader label="Actor" sortKey="actor_name" sort={sort} onSort={handleSort} className="px-4 py-3.5" />
                  <SortableHeader label={t.common.date} sortKey="created_at" sort={sort} onSort={handleSort} align="right" className="px-4 py-3.5" />
                </tr>
              </thead>
              <tbody className="divide-y divide-[#E2E8F0]">
                {filtered.map((a, idx) => (
                  <tr
                    key={a.id}
                    className={`transition-colors hover:bg-[#E0E7FF]/25 ${
                      idx % 2 === 1 ? "bg-[#F8FAFC]/55" : "bg-white"
                    }`}
                  >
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
                    <td className="px-4 py-3.5 text-right text-xs text-[#64748B] svc-num">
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
