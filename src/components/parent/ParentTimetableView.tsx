"use client";

import React, { useState } from "react";
import { Users, GraduationCap, CalendarDays, Layers } from "lucide-react";
import type { ParentChildTimetable } from "@/lib/db/timetable";
import { cn, getInitials } from "@/lib/utils";
import { useI18n } from "@/components/providers/I18nProvider";
import { Badge, Card, EmptyState, PageHeader } from "@/components/ui/primitives";
import { TimetableDisplay } from "@/components/shared/TimetableDisplay";

export function ParentTimetableView({
  childrenList,
}: {
  childrenList: ParentChildTimetable[];
}) {
  const { t } = useI18n();
  const [selectedId, setSelectedId] = useState<string>(
    childrenList[0]?.studentUserId ?? ""
  );

  const selected =
    childrenList.find((c) => c.studentUserId === selectedId) ?? childrenList[0] ?? null;

  return (
    <div className="mx-auto max-w-6xl space-y-5">
      <PageHeader
        title={t.nav.student.timetable}
        subtitle="View the verified weekly and weekend class schedule for your linked children."
      />

      {childrenList.length === 0 ? (
        <EmptyState
          icon={<Users className="h-6 w-6" />}
          title={t.portals.parent.emptyTitle}
          description={t.portals.parent.emptyBody}
        />
      ) : (
        <>
          {/* Multi-child Selector */}
          {childrenList.length > 1 && (
            <div className="flex flex-wrap items-center justify-center gap-2.5">
              {childrenList.map((child) => {
                const active = child.studentUserId === selected?.studentUserId;
                return (
                  <button
                    key={child.studentUserId}
                    type="button"
                    onClick={() => setSelectedId(child.studentUserId)}
                    className={cn(
                      "inline-flex min-h-[44px] items-center gap-2.5 rounded-full border py-1.5 pl-1.5 pr-4 text-xs font-bold transition-all cursor-pointer svc-focus",
                      active
                        ? "border-[#0B1B5B] bg-[#0B1B5B] text-white shadow-sm"
                        : "border-[#E2E8F0] bg-white text-[#334155] hover:border-[#0B1B5B]/35"
                    )}
                  >
                    <span
                      className={cn(
                        "flex h-8 w-8 items-center justify-center rounded-full text-[11px] font-extrabold",
                        active ? "bg-[#F4B400] text-[#0B1B5B]" : "bg-[#E0E7FF] text-[#0B1B5B]"
                      )}
                    >
                      {getInitials(child.fullName)}
                    </span>
                    <span>{child.fullName}</span>
                  </button>
                );
              })}
            </div>
          )}

          {selected && (
            <>
              <Card accent="gold" className="p-4">
                <div className="flex flex-col items-center justify-between gap-3 text-center sm:flex-row sm:text-left">
                  <div className="flex items-center gap-3">
                    <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-2xl bg-[#0B1B5B] text-xs font-extrabold text-[#F4B400]">
                      {getInitials(selected.fullName)}
                    </div>
                    <div>
                      <h2 className="text-base font-extrabold text-[#0B1B5B]">
                        {selected.fullName}
                      </h2>
                      <p className="font-mono text-xs text-[#64748B]">
                        {selected.studentCode}
                      </p>
                    </div>
                  </div>
                  <div className="flex flex-wrap items-center justify-center gap-2">
                    <Badge variant="gold">{selected.relationship}</Badge>
                    {selected.courseName && (
                      <Badge variant="indigo">
                        <GraduationCap className="h-3 w-3" aria-hidden="true" />
                        {selected.courseName}
                      </Badge>
                    )}
                    {selected.batchName && (
                      <Badge variant="purple">
                        <Layers className="h-3 w-3" aria-hidden="true" />
                        {selected.batchName}
                      </Badge>
                    )}
                    {selected.academicYear && (
                      <Badge variant="neutral">
                        <CalendarDays className="h-3 w-3" aria-hidden="true" />
                        {selected.academicYear}
                      </Badge>
                    )}
                  </div>
                </div>
              </Card>

              <TimetableDisplay
                entries={selected.entries}
                windows={selected.windows}
                showCourse={false}
                emptyTitle={t.student.noTimetableTitle}
                emptyBody="Once the SVC administrator publishes this child's batch timetable, classes will appear here."
              />
            </>
          )}
        </>
      )}
    </div>
  );
}
