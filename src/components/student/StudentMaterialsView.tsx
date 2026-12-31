"use client";

import React, { useEffect, useMemo, useState } from "react";
import { Download, FileText, FolderOpen, Search, X } from "lucide-react";
import { useI18n } from "@/components/providers/I18nProvider";
import { cn } from "@/lib/utils";
import { Badge, Card, EmptyState, Input, PageHeader, SkeletonCard } from "@/components/ui/primitives";

interface MaterialItem {
  id: string;
  title_en: string;
  title_gu: string;
  title_hi: string;
  description_en: string;
  file_name: string;
  file_size: number;
  subject_name: string | null;
}

function getFileExt(name: string): string {
  const parts = name.split(".");
  return parts.length > 1 ? parts[parts.length - 1].toUpperCase().slice(0, 5) : "FILE";
}

function formatFileSize(bytes: number): string {
  if (bytes >= 1024 * 1024) return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
  return `${Math.max(0.1, bytes / 1024).toFixed(1)} KB`;
}

export function StudentMaterialsView() {
  const { t, locale } = useI18n();
  const [items, setItems] = useState<MaterialItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [query, setQuery] = useState("");
  const [subject, setSubject] = useState<string>("ALL");

  useEffect(() => {
    let active = true;
    fetch("/api/materials")
      .then((r) => r.json())
      .then((d) => {
        if (active) setItems(d.items ?? []);
      })
      .catch(() => {})
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, []);

  const subjects = useMemo(() => {
    const map = new Map<string, number>();
    for (const m of items) {
      if (m.subject_name) {
        map.set(m.subject_name, (map.get(m.subject_name) ?? 0) + 1);
      }
    }
    return Array.from(map.entries()).sort((a, b) => a[0].localeCompare(b[0]));
  }, [items]);

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    return items.filter((m) => {
      if (subject !== "ALL" && m.subject_name !== subject) return false;
      if (!q) return true;
      return (
        m.title_en.toLowerCase().includes(q) ||
        m.title_gu.toLowerCase().includes(q) ||
        m.title_hi.toLowerCase().includes(q) ||
        m.file_name.toLowerCase().includes(q) ||
        (m.subject_name || "").toLowerCase().includes(q)
      );
    });
  }, [items, query, subject]);

  return (
    <div className="space-y-5 animate-svc-enter">
      <PageHeader
        title={t.student.materialsTitle}
        subtitle={t.student.materialsSubtitle}
        badge={
          items.length > 0 ? (
            <Badge variant="gold">
              <span className="svc-num">{items.length}</span>
            </Badge>
          ) : undefined
        }
      />

      {!loading && items.length > 0 && (
        <Card className="p-4 space-y-3">
          <div className="relative">
            <Search
              className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-[#64748B]"
              aria-hidden="true"
            />
            <Input
              type="search"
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

          {subjects.length > 1 && (
            <div className="flex flex-wrap gap-1.5" role="group" aria-label={t.common.subjects}>
              <button
                type="button"
                aria-pressed={subject === "ALL"}
                onClick={() => setSubject("ALL")}
                className={cn(
                  "inline-flex min-h-[36px] items-center gap-1.5 rounded-xl border px-3 text-xs font-bold transition-colors cursor-pointer svc-focus",
                  subject === "ALL"
                    ? "border-[#0B1B5B] bg-[#0B1B5B] text-white"
                    : "border-[#E2E8F0] bg-[#F8FAFC] text-[#475569] hover:border-[#0B1B5B]/30 hover:text-[#0B1B5B]"
                )}
              >
                <span>{t.common.all}</span>
                <span className={cn("svc-num rounded-full px-1.5 py-0.5 text-[10px]", subject === "ALL" ? "bg-[#F4B400]/25 text-[#FDE68A]" : "bg-[#E2E8F0] text-[#475569]")}>
                  {items.length}
                </span>
              </button>
              {subjects.map(([name, count]) => {
                const active = subject === name;
                return (
                  <button
                    key={name}
                    type="button"
                    aria-pressed={active}
                    onClick={() => setSubject(name)}
                    className={cn(
                      "inline-flex min-h-[36px] items-center gap-1.5 rounded-xl border px-3 text-xs font-bold transition-colors cursor-pointer svc-focus",
                      active
                        ? "border-[#0B1B5B] bg-[#0B1B5B] text-white"
                        : "border-[#E2E8F0] bg-[#F8FAFC] text-[#475569] hover:border-[#0B1B5B]/30 hover:text-[#0B1B5B]"
                    )}
                  >
                    <span>{name}</span>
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

      {loading ? (
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
          <SkeletonCard />
          <SkeletonCard />
          <SkeletonCard />
        </div>
      ) : filtered.length === 0 ? (
        <EmptyState
          icon={<FolderOpen className="h-6 w-6" />}
          title={t.student.noMaterialsTitle}
          description={t.student.noMaterialsBody}
        />
      ) : (
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {filtered.map((m) => (
            <Card key={m.id} hoverable accent="indigo" className="flex flex-col justify-between gap-4">
              <div className="space-y-2.5">
                <div className="flex items-start justify-between gap-2">
                  <div className="flex items-center gap-2">
                    <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-[#E0E7FF] text-[#0B1B5B]">
                      <FileText className="h-5 w-5" aria-hidden="true" />
                    </span>
                    <span className="rounded-lg border border-[#E2E8F0] bg-[#F8FAFC] px-2 py-0.5 font-mono text-[10px] font-bold text-[#475569]">
                      {getFileExt(m.file_name)}
                    </span>
                  </div>
                  {m.subject_name && <Badge variant="gold">{m.subject_name}</Badge>}
                </div>
                <h3 className="text-sm sm:text-base font-extrabold text-[#0B1B5B] leading-snug">
                  {locale === "gu"
                    ? m.title_gu || m.title_en
                    : locale === "hi"
                    ? m.title_hi || m.title_en
                    : m.title_en}
                </h3>
                {m.description_en && (
                  <p className="text-xs text-[#64748B] line-clamp-2 leading-relaxed">
                    {m.description_en}
                  </p>
                )}
                <p className="truncate rounded-xl bg-[#F8FAFC] border border-[#E2E8F0] px-3 py-2 font-mono text-[11px] text-[#475569]">
                  {m.file_name} • {formatFileSize(m.file_size)}
                </p>
              </div>
              <a
                href={`/api/materials/${m.id}`}
                className="inline-flex min-h-[44px] items-center justify-center gap-2 rounded-xl bg-svc-gradient px-4 text-xs font-bold text-white shadow-xs transition-all hover:brightness-110 active:scale-[0.99] svc-focus"
              >
                <Download className="h-4 w-4 text-[#F4B400]" aria-hidden="true" />
                <span>{t.p2.download}</span>
              </a>
            </Card>
          ))}
        </div>
      )}
    </div>
  );
}
