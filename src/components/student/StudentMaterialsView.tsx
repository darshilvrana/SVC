"use client";

import React, { useEffect, useState } from "react";
import { Download, FolderOpen } from "lucide-react";
import { useI18n } from "@/components/providers/I18nProvider";
import { Card, EmptyState, PageHeader } from "@/components/ui/primitives";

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

  useEffect(() => {
    fetch("/api/materials")
      .then((r) => r.json())
      .then((d) => setItems(d.items ?? []))
      .catch(() => {});
  }, []);

  return (
    <div>
      <PageHeader title={t.student.materialsTitle} subtitle={t.student.materialsSubtitle} />
      {items.length === 0 ? (
        <Card>
          <EmptyState
            icon={<FolderOpen className="h-5 w-5" />}
            title={t.student.noMaterialsTitle}
            description={t.student.noMaterialsBody}
          />
        </Card>
      ) : (
        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-3">
          {items.map((m) => (
            <Card key={m.id} hoverable className="flex flex-col justify-between gap-3">
              <div>
                <h3 className="text-sm font-bold text-[#0B1B5B]">
                  {locale === "gu" ? m.title_gu || m.title_en : locale === "hi" ? m.title_hi || m.title_en : m.title_en}
                </h3>
                {m.description_en && <p className="mt-1 text-xs text-[#64748B]">{m.description_en}</p>}
                <p className="mt-2 text-[11px] text-[#64748B]">
                  {m.file_name} • {(m.file_size / 1024).toFixed(1)} KB
                </p>
              </div>
              <a
                href={`/api/materials/${m.id}`}
                className="inline-flex min-h-[38px] items-center justify-center gap-2 rounded-xl bg-[#0B1B5B] px-4 text-xs font-semibold text-white hover:bg-[#132A7A]"
              >
                <Download className="h-4 w-4 text-[#F4B400]" />
                <span>{t.p2.download}</span>
              </a>
            </Card>
          ))}
        </div>
      )}
    </div>
  );
}
