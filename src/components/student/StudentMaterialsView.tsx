"use client";

import React, { useEffect, useState } from "react";
import { Download, FileText, FolderOpen } from "lucide-react";
import { useI18n } from "@/components/providers/I18nProvider";
import { Badge, Card, EmptyState, PageHeader, SkeletonCard } from "@/components/ui/primitives";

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

export function StudentMaterialsView() {
  const { t, locale } = useI18n();
  const [items, setItems] = useState<MaterialItem[]>([]);
  const [loading, setLoading] = useState(true);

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

  return (
    <div className="space-y-5">
      <PageHeader title={t.student.materialsTitle} subtitle={t.student.materialsSubtitle} />

      {loading ? (
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
          <SkeletonCard />
          <SkeletonCard />
          <SkeletonCard />
        </div>
      ) : items.length === 0 ? (
        <EmptyState
          icon={<FolderOpen className="h-6 w-6" />}
          title={t.student.noMaterialsTitle}
          description={t.student.noMaterialsBody}
        />
      ) : (
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {items.map((m) => (
            <Card key={m.id} hoverable accent="indigo" className="flex flex-col justify-between gap-4">
              <div className="space-y-2.5">
                <div className="flex items-start justify-between gap-2">
                  <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-[#E0E7FF] text-[#0B1B5B]">
                    <FileText className="h-5 w-5" aria-hidden="true" />
                  </span>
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
                <p className="truncate rounded-lg bg-[#F8FAFC] border border-[#E2E8F0] px-2.5 py-1.5 font-mono text-[11px] text-[#475569]">
                  {m.file_name} • {(m.file_size / 1024).toFixed(1)} KB
                </p>
              </div>
              <a
                href={`/api/materials/${m.id}`}
                className="inline-flex min-h-[44px] items-center justify-center gap-2 rounded-xl bg-[#0B1B5B] px-4 text-xs font-bold text-white shadow-xs transition-all hover:bg-[#132A7A] active:scale-[0.99] svc-focus"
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
