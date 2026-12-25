"use client";

import React, { useState } from "react";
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
    myAttempts?: {
      id: string;
      title: string;
      status: string;
      total_score: number;
      max_score: number;
      submitted_at: string | null;
    }[];
  };
}) {
  const { t } = useI18n();
  const [hoveredSegment, setHoveredSegment] = useState<string | null>(null);

  const totalChapters =
    data.chapterCounts.COMPLETED +
    data.chapterCounts.IN_PROGRESS +
    data.chapterCounts.NOT_STARTED;

  const pct = (val: number) =>
    totalChapters > 0 ? Math.round((val / totalChapters) * 100) : 0;

  const segments = [
    { key: "COMPLETED", label: "Completed", count: data.chapterCounts.COMPLETED, color: "#059669" },
    { key: "IN_PROGRESS", label: "In Progress", count: data.chapterCounts.IN_PROGRESS, color: "#F4B400" },
    { key: "NOT_STARTED", label: "Not Started", count: data.chapterCounts.NOT_STARTED, color: "#CBD5E1" },
  ];

  const barItems = [
    { label: t.phase5b.analytics.totalExams, value: data.totalExams, color: "#0B1B5B" },
    { label: t.phase5b.analytics.totalTests, value: data.totalTests, color: "#8B5CF6" },
    { label: t.phase5b.analytics.activeQuestions, value: data.totalActiveQuestions, color: "#F4B400" },
    { label: t.phase5b.analytics.chaptersCompleted, value: data.chapterCounts.COMPLETED, color: "#059669" },
  ];
  const maxBar = Math.max(1, ...barItems.map((b) => b.value));

  return (
    <div className="space-y-6">
      <PageHeader title={t.phase5b.analytics.title} subtitle={t.phase5b.analytics.subtitle} />

      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <StatCard label={t.phase5b.analytics.totalExams} value={data.totalExams} icon={<GraduationCap className="h-5 w-5" />} accent="indigo" />
        <StatCard label={t.phase5b.analytics.totalTests} value={data.totalTests} icon={<Clock className="h-5 w-5" />} accent="purple" />
        <StatCard label={t.phase5b.analytics.activeQuestions} value={data.totalActiveQuestions} icon={<BookOpen className="h-5 w-5" />} accent="gold" />
        <StatCard label={t.phase5b.analytics.chaptersCompleted} value={data.chapterCounts.COMPLETED} icon={<CheckCircle2 className="h-5 w-5" />} accent="success" />
      </div>

      <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
        {/* Interactive SVG Bar Chart */}
        <Card className="p-6 space-y-4">
          <h2 className="text-sm font-bold text-[#0B1B5B]">Assessment Overview</h2>
          <div className="w-full overflow-x-auto">
            <svg
              viewBox="0 0 420 180"
              className="w-full h-auto min-w-[280px]"
              role="img"
              aria-label="Assessment overview bar chart"
            >
              {barItems.map((item, i) => {
                const x = 24 + i * 98;
                const barH = Math.max(4, Math.round((item.value / maxBar) * 115));
                const y = 135 - barH;
                return (
                  <g
                    key={item.label}
                    onMouseEnter={() => setHoveredSegment(item.label)}
                    onMouseLeave={() => setHoveredSegment(null)}
                    className="cursor-pointer transition-opacity"
                    opacity={hoveredSegment && hoveredSegment !== item.label ? 0.55 : 1}
                  >
                    <rect x={x} y={y} width={64} height={barH} rx={8} fill={item.color} />
                    <text x={x + 32} y={y - 6} textAnchor="middle" className="fill-[#0F172A] text-[11px] font-bold">
                      {item.value}
                    </text>
                    <text x={x + 32} y={158} textAnchor="middle" className="fill-[#475569] text-[9.5px] font-semibold">
                      {item.label.length > 12 ? `${item.label.slice(0, 12)}…` : item.label}
                    </text>
                  </g>
                );
              })}
            </svg>
          </div>
        </Card>

        {/* Chapter Completion Stacked Bar */}
        <Card className="p-6 space-y-4">
          <div className="flex items-center justify-between">
            <h2 className="text-sm font-bold text-[#0B1B5B]">{t.phase5b.chapters.title}</h2>
            <span className="text-xs font-semibold text-[#64748B]">
              {totalChapters} tracked
            </span>
          </div>
          {totalChapters === 0 ? (
            <EmptyState
              icon={<BarChart3 className="h-5 w-5" />}
              title={t.phase5b.chapters.title}
              description={t.phase5b.chapters.noChapters}
            />
          ) : (
            <div className="space-y-4">
              <div className="flex h-6 w-full overflow-hidden rounded-full bg-[#E2E8F0]">
                {segments.map((seg) =>
                  seg.count > 0 ? (
                    <div
                      key={seg.key}
                      style={{ width: `${pct(seg.count)}%`, backgroundColor: seg.color }}
                      title={`${seg.label}: ${seg.count} (${pct(seg.count)}%)`}
                      className="transition-all duration-300"
                    />
                  ) : null
                )}
              </div>
              <div className="grid grid-cols-3 gap-2 text-center text-xs">
                {segments.map((seg) => (
                  <div key={seg.key} className="rounded-xl border border-[#E2E8F0] p-2.5">
                    <span
                      className="mx-auto mb-1 block h-2.5 w-2.5 rounded-full"
                      style={{ backgroundColor: seg.color }}
                    />
                    <p className="font-bold text-[#0F172A]">{seg.count}</p>
                    <p className="text-[10px] text-[#64748B]">{seg.label}</p>
                  </div>
                ))}
              </div>
            </div>
          )}
        </Card>
      </div>

      {/* Published Marks Summary */}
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
              Computed strictly from {data.publishedMarkEntries} published mark entries.
            </p>
          </div>
        )}
      </Card>

      {/* Student Released Test Scores */}
      {data.myAttempts && data.myAttempts.length > 0 && (
        <Card className="p-6 space-y-3">
          <h2 className="text-sm font-bold text-[#0B1B5B]">Released Online Test Scores</h2>
          <div className="space-y-2.5">
            {data.myAttempts.map((a) => {
              const p = a.max_score > 0 ? Math.min(100, Math.round((a.total_score / a.max_score) * 100)) : 0;
              return (
                <div key={a.id} className="space-y-1">
                  <div className="flex justify-between text-xs font-semibold text-[#0F172A]">
                    <span>{a.title}</span>
                    <span>
                      {a.total_score} / {a.max_score} ({p}%)
                    </span>
                  </div>
                  <div className="h-2.5 w-full overflow-hidden rounded-full bg-[#E2E8F0]">
                    <div className="h-full rounded-full bg-[#0B1B5B]" style={{ width: `${p}%` }} />
                  </div>
                </div>
              );
            })}
          </div>
        </Card>
      )}
    </div>
  );
}
