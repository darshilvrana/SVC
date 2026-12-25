"use client";

import React from "react";
import Link from "next/link";
import { BookOpen, GraduationCap, Users, Clock, ClipboardCheck, Layers } from "lucide-react";
import type { TeacherAssignmentItem } from "@/lib/db/teachers";
import { useI18n } from "@/components/providers/I18nProvider";
import { Badge, Card, EmptyState, PageHeader, StatCard } from "@/components/ui/primitives";

export function TeacherDashboardView({
  fullName,
  metrics,
  todayClasses,
  recentStudents,
}: {
  fullName: string;
  assignments: TeacherAssignmentItem[];
  metrics: {
    assignedCourses: number;
    assignedSubjects: number;
    assignedBatches: number;
    authorizedStudents: number;
    todayPresent: number;
    todayAbsent: number;
  };
  todayClasses: {
    id: string;
    course_name: string;
    batch_name: string | null;
    subject_name: string;
    start_time: string;
    end_time: string;
    room: string | null;
  }[];
  recentStudents: {
    id: string;
    fullName: string;
    studentCode: string;
    courseName: string | null;
    batchName: string | null;
    attendancePercent: number | null;
  }[];
}) {
  const { t } = useI18n();

  return (
    <div className="space-y-6">
      <PageHeader
        title={`${t.stage2.teacherPortal.dashboardTitle} — ${fullName}`}
        subtitle={t.stage2.teacherPortal.dashboardSubtitle}
        action={
          <Link
            href="/teacher/attendance"
            className="inline-flex min-h-[44px] items-center justify-center gap-2 rounded-xl bg-[#F4B400] px-4 py-2 text-sm font-bold text-[#0B1B5B] shadow-xs hover:bg-[#E0A500] svc-focus"
          >
            <ClipboardCheck className="h-4 w-4" aria-hidden="true" />
            <span>{t.stage2.teacherPortal.attendance}</span>
          </Link>
        }
      />

      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <StatCard
          label={t.stage2.teacherPortal.assignedCourses}
          value={metrics.assignedCourses}
          icon={<GraduationCap className="h-5 w-5" />}
          accent="indigo"
        />
        <StatCard
          label={t.stage2.teacherPortal.assignedSubjects}
          value={metrics.assignedSubjects}
          icon={<BookOpen className="h-5 w-5" />}
          accent="purple"
        />
        <StatCard
          label={t.stage2.teacherPortal.assignedBatches}
          value={metrics.assignedBatches}
          icon={<Layers className="h-5 w-5" />}
          accent="gold"
        />
        <StatCard
          label={t.stage2.teacherPortal.authorizedStudents}
          value={metrics.authorizedStudents}
          icon={<Users className="h-5 w-5" />}
          accent="success"
        />
      </div>

      <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
        <Card className="p-6">
          <div className="mb-4 flex items-center justify-between">
            <h2 className="text-base font-bold text-[#0B1B5B]">
              {t.stage2.teacherPortal.todayClasses}
            </h2>
            <Link href="/teacher/classes" className="text-xs font-bold text-[#0B1B5B] hover:text-[#8B5CF6]">
              {t.common.viewAll} →
            </Link>
          </div>
          {todayClasses.length === 0 ? (
            <EmptyState
              icon={<Clock className="h-5 w-5" />}
              title={t.stage2.teacherPortal.todayClasses}
              description={t.stage2.teacherPortal.noTodayClasses}
            />
          ) : (
            <ul className="divide-y divide-[#E2E8F0]">
              {todayClasses.map((c) => (
                <li key={c.id} className="flex items-center justify-between gap-3 py-3">
                  <div>
                    <p className="text-sm font-bold text-[#0F172A]">{c.subject_name}</p>
                    <p className="text-xs text-[#64748B]">
                      {c.course_name}
                      {c.batch_name ? ` • ${c.batch_name}` : ""}
                      {c.room ? ` • ${c.room}` : ""}
                    </p>
                  </div>
                  <Badge variant="gold">
                    {c.start_time} – {c.end_time}
                  </Badge>
                </li>
              ))}
            </ul>
          )}
        </Card>

        <Card className="p-6">
          <div className="mb-4 flex items-center justify-between">
            <h2 className="text-base font-bold text-[#0B1B5B]">
              {t.stage2.teacherPortal.recentStudents}
            </h2>
            <Link href="/teacher/students" className="text-xs font-bold text-[#0B1B5B] hover:text-[#8B5CF6]">
              {t.common.viewAll} →
            </Link>
          </div>
          {recentStudents.length === 0 ? (
            <EmptyState
              icon={<Users className="h-5 w-5" />}
              title={t.stage2.teacherPortal.noStudentsTitle}
              description={t.stage2.teacherPortal.noStudentsBody}
            />
          ) : (
            <ul className="divide-y divide-[#E2E8F0]">
              {recentStudents.map((s) => (
                <li key={s.id} className="flex items-center justify-between gap-3 py-3">
                  <div className="min-w-0">
                    <p className="truncate text-sm font-bold text-[#0F172A]">{s.fullName}</p>
                    <p className="text-xs text-[#64748B]">
                      {s.studentCode} • {s.courseName || "—"}
                      {s.batchName ? ` (${s.batchName})` : ""}
                    </p>
                  </div>
                  <Badge variant={s.attendancePercent !== null && s.attendancePercent >= 75 ? "success" : "neutral"}>
                    {s.attendancePercent !== null ? `${s.attendancePercent}%` : "—"}
                  </Badge>
                </li>
              ))}
            </ul>
          )}
        </Card>
      </div>
    </div>
  );
}
