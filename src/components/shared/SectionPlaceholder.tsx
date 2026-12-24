"use client";

import React from "react";
import { Clock, CalendarDays, Megaphone, FolderOpen, ClipboardCheck } from "lucide-react";
import { useI18n } from "@/components/providers/I18nProvider";
import { Badge, Card, EmptyState, PageHeader, PhaseBanner } from "@/components/ui/primitives";

type SectionKey =
  | "studentTimetable"
  | "studentSchedule"
  | "studentAnnouncements"
  | "studentMaterials"
  | "studentAttendance"
  | "adminTimetable"
  | "adminSchedules"
  | "adminAnnouncements"
  | "adminMaterials"
  | "adminAttendance";

export function SectionView({ section }: { section: SectionKey }) {
  const { t } = useI18n();

  const configs: Record<
    SectionKey,
    {
      title: string;
      subtitle: string;
      emptyTitle: string;
      emptyBody: string;
      icon: React.ReactNode;
      showPhaseBanner?: boolean;
      showDays?: boolean;
    }
  > = {
    studentTimetable: {
      title: t.student.timetableTitle,
      subtitle: t.student.timetableSubtitle,
      emptyTitle: t.student.noTimetableTitle,
      emptyBody: t.student.noTimetableBody,
      icon: <Clock className="h-5 w-5" />,
      showDays: true,
    },
    studentSchedule: {
      title: t.student.scheduleTitle,
      subtitle: t.student.scheduleSubtitle,
      emptyTitle: t.student.noSchedulesTitle,
      emptyBody: t.student.noSchedulesBody,
      icon: <CalendarDays className="h-5 w-5" />,
    },
    studentAnnouncements: {
      title: t.student.announcementsTitle,
      subtitle: t.student.announcementsSubtitle,
      emptyTitle: t.student.noAnnouncementsTitle,
      emptyBody: t.student.noAnnouncementsBody,
      icon: <Megaphone className="h-5 w-5" />,
    },
    studentMaterials: {
      title: t.student.materialsTitle,
      subtitle: t.student.materialsSubtitle,
      emptyTitle: t.student.noMaterialsTitle,
      emptyBody: t.student.noMaterialsBody,
      icon: <FolderOpen className="h-5 w-5" />,
    },
    studentAttendance: {
      title: t.student.attendanceTitle,
      subtitle: t.student.attendanceSubtitle,
      emptyTitle: t.student.noAttendanceTitle,
      emptyBody: t.student.noAttendanceBody,
      icon: <ClipboardCheck className="h-5 w-5" />,
    },
    adminTimetable: {
      title: t.admin.timetableTitle,
      subtitle: t.admin.timetableSubtitle,
      emptyTitle: t.student.noTimetableTitle,
      emptyBody: t.common.phase2Note,
      icon: <Clock className="h-5 w-5" />,
      showPhaseBanner: true,
      showDays: true,
    },
    adminSchedules: {
      title: t.admin.schedulesTitle,
      subtitle: t.admin.schedulesSubtitle,
      emptyTitle: t.student.noSchedulesTitle,
      emptyBody: t.common.phase2Note,
      icon: <CalendarDays className="h-5 w-5" />,
      showPhaseBanner: true,
    },
    adminAnnouncements: {
      title: t.admin.announcementsTitle,
      subtitle: t.admin.announcementsSubtitle,
      emptyTitle: t.student.noAnnouncementsTitle,
      emptyBody: t.common.phase2Note,
      icon: <Megaphone className="h-5 w-5" />,
      showPhaseBanner: true,
    },
    adminMaterials: {
      title: t.admin.materialsTitle,
      subtitle: t.admin.materialsSubtitle,
      emptyTitle: t.student.noMaterialsTitle,
      emptyBody: t.common.phase2Note,
      icon: <FolderOpen className="h-5 w-5" />,
      showPhaseBanner: true,
    },
    adminAttendance: {
      title: t.admin.attendanceTitle,
      subtitle: t.admin.attendanceSubtitle,
      emptyTitle: t.student.noAttendanceTitle,
      emptyBody: t.common.phase2Note,
      icon: <ClipboardCheck className="h-5 w-5" />,
      showPhaseBanner: true,
    },
  };

  const cfg = configs[section];
  const days = [
    t.student.days.mon,
    t.student.days.tue,
    t.student.days.wed,
    t.student.days.thu,
    t.student.days.fri,
    t.student.days.sat,
  ];

  return (
    <div>
      <PageHeader
        title={cfg.title}
        subtitle={cfg.subtitle}
        badge={
          cfg.showPhaseBanner ? (
            <Badge variant="gold">{t.common.phase2Badge}</Badge>
          ) : undefined
        }
      />

      {cfg.showPhaseBanner && (
        <PhaseBanner badge={t.common.phase2Badge} note={t.common.phase2Note} />
      )}

      {cfg.showDays && (
        <div className="mb-5 grid grid-cols-3 gap-2 sm:grid-cols-6">
          {days.map((day, idx) => (
            <div
              key={day}
              className={`rounded-xl border px-3 py-2.5 text-center text-xs font-semibold ${
                idx === 0
                  ? "border-[#0B1B5B] bg-[#0B1B5B] text-white"
                  : "border-[#E2E8F0] bg-white text-[#475569]"
              }`}
            >
              {day}
            </div>
          ))}
        </div>
      )}

      <Card>
        <EmptyState
          icon={cfg.icon}
          title={cfg.emptyTitle}
          description={cfg.emptyBody}
        />
      </Card>
    </div>
  );
}
