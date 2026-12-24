"use client";

import React from "react";
import { useI18n } from "@/components/providers/I18nProvider";
import { Badge, PageHeader, PhaseBanner } from "@/components/ui/primitives";

export function AdminClassesHeader() {
  const { t } = useI18n();
  return (
    <>
      <PageHeader
        title={t.admin.classesTitle}
        subtitle={t.admin.classesSubtitle}
        badge={<Badge variant="gold">{t.common.phase2Badge}</Badge>}
      />
      <PhaseBanner badge={t.common.phase2Badge} note={t.common.phase2Note} />
    </>
  );
}
