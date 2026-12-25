"use client";

import React from "react";
import { BarChart3, BookOpen, CheckCircle2, Clock, GraduationCap } from "lucide-react";
import { useI18n } from "@/components/providers/I18nProvider";
import { Card, EmptyState, PageHeader, StatCard } from "@/components/ui/primitives";

export function AnalyticsView({
  data,
}: {
  data: {
    totalExams: number;
    totalTests: number;
    totalActiveQuestions: number;
    chapterCounts: { NOT_STARTED: number; IN_PROGRESS: number; COMPLETED: number };
    publishedMarkEntries: number;
    averagePublishedMark: number | null;
  };
}) {
  const { t } = useI18n();

  return (
    <div className="space-y-6">
      <PageHeader title={t.phase5b.analytics.title} subtitle={t.phase5b.analytics.subtitle} />

      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <StatCard label={t.phase5b.analytics.totalExams} value={data.totalExams} icon={<GraduationCap className="h-5 w-5" />} accent="indigo" />
        <StatCard label={t.phase5b.analytics.totalTests} value={data.totalTests} icon={<Clock className="h-5 w-5" />} accent="purple" />
        <StatCard label={t.phase5b.analytics.activeQuestions} value={data.totalActiveQuestions} icon={<BookOpen className="h-5 w-5" />} accent="gold" />
        <StatCard label={t.phase5b.analytics.chaptersCompleted} value={data.chapterCounts.COMPLETED} icon={<CheckCircle2 className="h-5 w-5" />} accent="success" />
      </div>

      <Card className="p-6">
        {data.publishedMarkEntries === 0 ? (
          <EmptyState
            icon={<BarChart3 className="h-6 w-6" />}
            title={t.phase5b.analytics.title}
            description={t.phase5b.analytics.noDataYet}
          />
        ) : (
          <div className="space-y-2">
            <p className="text-sm font-bold text-[#0B1B5B]">
              {t.phase5b.analytics.avgPublishedMark}: {data.averagePublishedMark ?? "—"}
            </p>
            <p className="text-xs text-[#64748B]">
              Computed from {data.publishedMarkEntries} published mark entries.
            </p>
          </div>
        )}
      </Card>
    </div>
  );
}
