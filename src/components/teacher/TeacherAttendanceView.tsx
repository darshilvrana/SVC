"use client";

import React, { useState } from "react";
import { CheckCircle2, ClipboardCheck, Save, XCircle } from "lucide-react";
import type { TeacherAssignmentItem } from "@/lib/db/teachers";
import { useI18n } from "@/components/providers/I18nProvider";
import { useToast } from "@/components/ui/ToastProvider";
import { cn, getInitials } from "@/lib/utils";
import { Button, Card, EmptyState, Input, PageHeader } from "@/components/ui/primitives";
import { Select } from "@/components/ui/Select";

interface RosterItem {
  id: string;
  full_name: string;
  student_code: string;
  attendance_status: "PRESENT" | "ABSENT" | null;
  note: string | null;
}

export function TeacherAttendanceView({
  assignments,
  initialCourseId = "",
  initialBatchId = "",
}: {
  assignments: TeacherAssignmentItem[];
  initialCourseId?: string;
  initialBatchId?: string;
}) {
  const { t } = useI18n();
  const { notify } = useToast();

  const defaultAssignment =
    assignments.find(
      (a) =>
        a.courseId === initialCourseId &&
        (!initialBatchId || a.batchId === initialBatchId)
    ) ?? assignments[0];

  const [selectedId, setSelectedId] = useState(defaultAssignment?.id ?? "");
  const [date, setDate] = useState(new Date().toISOString().slice(0, 10));
  const [sessionLabel] = useState("DEFAULT");
  const [roster, setRoster] = useState<RosterItem[]>([]);
  const [marks, setMarks] = useState<Record<string, "PRESENT" | "ABSENT">>({});
  const [loading, setLoading] = useState(false);
  const [saving, setSaving] = useState(false);
  const [loaded, setLoaded] = useState(false);

  const selected = assignments.find((a) => a.id === selectedId);
  const presentCount = roster.filter((r) => (marks[r.id] ?? "PRESENT") === "PRESENT").length;
  const absentCount = roster.length - presentCount;

  async function loadRoster() {
    if (!selected) return;
    setLoading(true);
    try {
      const sp = new URLSearchParams({
        date,
        sessionLabel,
        courseId: selected.courseId,
        ...(selected.batchId ? { batchId: selected.batchId } : {}),
      });
      const res = await fetch(`/api/teacher/attendance?${sp.toString()}`);
      const data = await res.json();
      if (!res.ok) {
        notify(data.error || t.p2.actionFailed, "error");
        return;
      }
      const items: RosterItem[] = data.items ?? [];
      setRoster(items);
      const nextMarks: Record<string, "PRESENT" | "ABSENT"> = {};
      for (const item of items) {
        nextMarks[item.id] = item.attendance_status ?? "PRESENT";
      }
      setMarks(nextMarks);
      setLoaded(true);
    } catch {
      notify(t.p2.actionFailed, "error");
    } finally {
      setLoading(false);
    }
  }

  function markAllPresent() {
    const next: Record<string, "PRESENT" | "ABSENT"> = {};
    for (const r of roster) next[r.id] = "PRESENT";
    setMarks(next);
  }

  async function handleSave() {
    if (!selected || roster.length === 0) return;
    setSaving(true);
    try {
      const res = await fetch("/api/teacher/attendance", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          attendanceDate: date,
          sessionLabel,
          courseId: selected.courseId,
          batchId: selected.batchId ?? "",
          records: roster.map((r) => ({
            studentUserId: r.id,
            status: marks[r.id] ?? "PRESENT",
          })),
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        notify(data.error || t.p2.actionFailed, "error");
        return;
      }
      notify(t.stage2.teacherPortal.attendanceSaved, "success");
    } catch {
      notify(t.p2.actionFailed, "error");
    } finally {
      setSaving(false);
    }
  }

  return (
    <div className="space-y-6">
      <PageHeader
        title={t.stage2.teacherPortal.attendanceTitle}
        subtitle={t.stage2.teacherPortal.attendanceSubtitle}
      />

      {assignments.length === 0 ? (
        <EmptyState
          icon={<ClipboardCheck className="h-6 w-6" />}
          title={t.stage2.teacherPortal.attendanceTitle}
          description={t.stage2.teacherPortal.noAssignmentsForAttendance}
        />
      ) : (
        <Card accent="indigo" className="p-5 sm:p-6 space-y-5">
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-4 sm:items-end">
            <div className="sm:col-span-2">
              <label className="mb-1.5 block text-xs font-bold text-[#334155]">
                {t.stage2.teacherPortal.selectAssignment}
              </label>
              <Select
                value={selectedId}
                onChange={(e) => {
                  setSelectedId(e.target.value);
                  setLoaded(false);
                }}
                className="min-h-[44px] w-full rounded-xl border border-[#CBD5E1] bg-white px-3 text-xs font-bold text-[#0F172A] svc-focus"
              >
                {assignments.map((a) => (
                  <option key={a.id} value={a.id}>
                    {a.courseName}
                    {a.batchName ? ` — ${a.batchName}` : ` — ${t.stage2.teachers.allBatches}`}
                    {a.subjectName ? ` (${a.subjectName})` : ""}
                  </option>
                ))}
              </Select>
            </div>
            <div>
              <label className="mb-1.5 block text-xs font-bold text-[#334155]">
                {t.common.date}
              </label>
              <Input
                type="date"
                value={date}
                onChange={(e) => {
                  setDate(e.target.value);
                  setLoaded(false);
                }}
              />
            </div>
            <Button variant="primary" onClick={loadRoster} disabled={loading} className="w-full">
              {loading ? t.common.loading : t.p2.attendance.loadStudents}
            </Button>
          </div>

          {loaded && roster.length === 0 ? (
            <EmptyState
              icon={<ClipboardCheck className="h-5 w-5" />}
              title={t.stage2.teacherPortal.noStudentsTitle}
              description={t.stage2.teacherPortal.noStudentsBody}
              className="py-8"
            />
          ) : loaded ? (
            <div className="space-y-4">
              {/* Live Roster Summary */}
              <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-[#E2E8F0] bg-[#F8FAFC] p-3.5">
                <div className="flex flex-wrap items-center gap-2 text-xs font-bold">
                  <span className="inline-flex items-center gap-1 rounded-full bg-[#ECFDF5] border border-[#A7F3D0] px-3 py-1 text-[#065F46] tabular-nums">
                    <CheckCircle2 className="h-3.5 w-3.5" aria-hidden="true" />
                    {t.p2.attendance.present}: {presentCount}
                  </span>
                  <span className="inline-flex items-center gap-1 rounded-full bg-[#FEF2F2] border border-[#FECACA] px-3 py-1 text-[#991B1B] tabular-nums">
                    <XCircle className="h-3.5 w-3.5" aria-hidden="true" />
                    {t.p2.attendance.absent}: {absentCount}
                  </span>
                  <span className="text-[#64748B] px-1 tabular-nums">
                    {t.p2.attendance.totalSessions}: {roster.length}
                  </span>
                </div>
                <Button type="button" size="sm" variant="outline" onClick={markAllPresent}>
                  Mark all Present
                </Button>
              </div>

              <div className="space-y-2">
                {roster.map((student) => {
                  const status = marks[student.id] ?? "PRESENT";
                  return (
                    <div
                      key={student.id}
                      className={cn(
                        "flex flex-col gap-3 rounded-xl border border-l-4 px-4 py-3.5 sm:flex-row sm:items-center sm:justify-between transition-colors",
                        status === "PRESENT"
                          ? "border-[#E2E8F0] border-l-[#059669] bg-white"
                          : "border-[#FECACA] border-l-[#DC2626] bg-[#FEF2F2]/40"
                      )}
                    >
                      <div className="flex items-center gap-3 min-w-0">
                        <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-[#0B1B5B] text-xs font-bold text-[#F4B400]">
                          {getInitials(student.full_name)}
                        </span>
                        <div className="min-w-0">
                          <p className="truncate text-sm font-bold text-[#0F172A]">
                            {student.full_name}
                          </p>
                          <p className="font-mono text-xs text-[#64748B]">{student.student_code}</p>
                        </div>
                      </div>
                      <div className="grid grid-cols-2 gap-2 sm:flex">
                        <button
                          type="button"
                          onClick={() => setMarks((m) => ({ ...m, [student.id]: "PRESENT" }))}
                          className={cn(
                            "min-h-[44px] rounded-xl px-4 text-xs font-bold transition-all cursor-pointer svc-focus",
                            status === "PRESENT"
                              ? "bg-[#059669] text-white shadow-xs"
                              : "border border-[#CBD5E1] bg-white text-[#475569] hover:border-[#059669]/50"
                          )}
                        >
                          {t.p2.attendance.present}
                        </button>
                        <button
                          type="button"
                          onClick={() => setMarks((m) => ({ ...m, [student.id]: "ABSENT" }))}
                          className={cn(
                            "min-h-[44px] rounded-xl px-4 text-xs font-bold transition-all cursor-pointer svc-focus",
                            status === "ABSENT"
                              ? "bg-[#DC2626] text-white shadow-xs"
                              : "border border-[#CBD5E1] bg-white text-[#475569] hover:border-[#DC2626]/50"
                          )}
                        >
                          {t.p2.attendance.absent}
                        </button>
                      </div>
                    </div>
                  );
                })}
              </div>
              <div className="flex justify-end pt-2">
                <Button variant="gold" onClick={handleSave} disabled={saving} className="w-full sm:w-auto">
                  <Save className="h-4 w-4" aria-hidden="true" />
                  <span>{saving ? t.common.saving : t.p2.attendance.saveAttendance}</span>
                </Button>
              </div>
            </div>
          ) : null}
        </Card>
      )}
    </div>
  );
}
