"use client";

import React from "react";
import Link from "next/link";
import { BookOpen, CalendarDays, ClipboardCheck, FolderOpen, Users } from "lucide-react";
import type { LinkedChildSummary } from "@/lib/db/stage3";
import { useI18n } from "@/components/providers/I18nProvider";
import { Badge, Card, EmptyState, PageHeader } from "@/components/ui/primitives";

export function ParentDashboardView({
  fullName,
  childrenList,
}: {
  fullName: string;
  childrenList: LinkedChildSummary[];
}) {
  const { t } = useI18n();

  return (
    <div className="space-y-6">
      <PageHeader
        title={`${t.portals.parent.welcome} — ${fullName}`}
        subtitle={t.portals.parent.subtitle}
      />

      {childrenList.length === 0 ? (
        <Card className="p-6">
          <EmptyState
            icon={<Users className="h-6 w-6" />}
            title={t.portals.parent.emptyTitle}
            description={t.portals.parent.emptyBody}
          />
        </Card>
      ) : (
        <div className="grid grid-cols-1 gap-5 md:grid-cols-2">
          {childrenList.map((child) => (
            <Card key={child.linkId} className="p-6 space-y-4">
              <div className="flex items-start justify-between gap-2">
                <div>
                  <h2 className="text-lg font-extrabold text-[#0B1B5B]">{child.fullName}</h2>
                  <p className="font-mono text-xs text-[#64748B]">
                    {child.studentCode} • {child.courseName || "—"}
                    {child.batchName ? ` (${child.batchName})` : ""}
                  </p>
                </div>
                <Badge variant="gold">{child.relationship}</Badge>
              </div>

              <div className="grid grid-cols-3 gap-2 text-center">
                <div className="rounded-xl bg-[#F8FAFC] p-3 border border-[#E2E8F0]">
                  <p className="text-lg font-extrabold text-[#0B1B5B]">
                    {child.attendancePercent !== null ? `${child.attendancePercent}%` : "—"}
                  </p>
                  <p className="text-[11px] text-[#64748B] flex items-center justify-center gap-1">
                    <ClipboardCheck className="h-3 w-3" /> {t.stage2.teacherPortal.attendance}
                  </p>
                </div>
                <div className="rounded-xl bg-[#F8FAFC] p-3 border border-[#E2E8F0]">
                  <p className="text-lg font-extrabold text-[#6D28D9]">{child.pendingAssignments}</p>
                  <p className="text-[11px] text-[#64748B]">{t.stage3.assignmentsNav}</p>
                </div>
                <div className="rounded-xl bg-[#F8FAFC] p-3 border border-[#E2E8F0]">
                  <p className="text-lg font-extrabold text-[#B45309]">{child.pendingLeaves}</p>
                  <p className="text-[11px] text-[#64748B]">{t.stage3.leavesNav}</p>
                </div>
              </div>

              <div className="flex flex-wrap gap-2 border-t border-[#E2E8F0] pt-3">
                <Link href="/parent/assignments" className="inline-flex min-h-[38px] items-center gap-1.5 rounded-lg border border-[#E2E8F0] px-3 text-xs font-semibold text-[#0B1B5B] hover:bg-[#E0E7FF]/40">
                  <BookOpen className="h-3.5 w-3.5" /> {t.stage3.assignmentsNav}
                </Link>
                <Link href="/parent/leaves" className="inline-flex min-h-[38px] items-center gap-1.5 rounded-lg border border-[#E2E8F0] px-3 text-xs font-semibold text-[#0B1B5B] hover:bg-[#E0E7FF]/40">
                  <CalendarDays className="h-3.5 w-3.5" /> {t.stage3.leavesNav}
                </Link>
                <Link href="/parent/documents" className="inline-flex min-h-[38px] items-center gap-1.5 rounded-lg border border-[#E2E8F0] px-3 text-xs font-semibold text-[#0B1B5B] hover:bg-[#E0E7FF]/40">
                  <FolderOpen className="h-3.5 w-3.5" /> {t.stage3.documentsNav}
                </Link>
              </div>
            </Card>
          ))}
        </div>
      )}
    </div>
  );
}
