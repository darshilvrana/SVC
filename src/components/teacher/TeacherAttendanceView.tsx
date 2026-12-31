"use client";

import React, { useMemo, useState } from "react";
import Link from "next/link";
import { ArrowRight, CalendarDays, CheckCircle2, ClipboardCheck, Save, Search, X, XCircle } from "lucide-react";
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
  const [rosterQuery, setRosterQuery] = useState("");

  const selected = assignments.find((a) => a.id === selectedId);
  const presentCount = roster.filter((r) => (marks[r.id] ?? "PRESENT") === "PRESENT").length;
  const absentCount = roster.length - presentCount;
  const presentPct = roster.length > 0 ? Math.round((presentCount / roster.length) * 100) : 0;

  const visibleRoster = useMemo(() => {
    const q = rosterQuery.trim().toLowerCase();
    if (!q) return roster;
    return roster.filter(
      (r) =>
        r.full_name.toLowerCase().includes(q) ||
        r.student_code.toLowerCase().includes(q)
    );
  }, [roster, rosterQuery]);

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

  function markAllAbsent() {
    const next: Record<string, "PRESENT" | "ABSENT"> = {};
    for (const r of roster) next[r.id] = "ABSENT";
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
        action={
          <Link
            href="/teacher/attendance-calendar"
            className="inline-flex min-h-[42px] items-center gap-2 rounded-xl border border-[#CBD5E1] bg-white px-4 text-xs font-bold text-[#0B1B5B] shadow-xs hover:border-[#0B1B5B]/35 hover:bg-[#E0E7FF]/35 svc-focus"
          >
            <CalendarDays className="h-4 w-4 text-[#6D28D9]" aria-hidden="true" />
            <span>{t.common.viewAll}</span>
            <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
          </Link>
        }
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
              {/* Live Roster Summary + Visual Ratio Bar + Search */}
              <div className="space-y-3 rounded-2xl border border-[#E2E8F0] bg-[#F8FAFC] p-4">
                <div className="flex flex-wrap items-center justify-between gap-3">
                  <div className="flex flex-wrap items-center gap-2 text-xs font-bold">
                    <span className="inline-flex items-center gap-1 rounded-full bg-[#ECFDF5] border border-[#A7F3D0] px-3 py-1 text-[#065F46] svc-num">
                      <CheckCircle2 className="h-3.5 w-3.5" aria-hidden="true" />
                      {t.p2.attendance.present}: {presentCount}
                    </span>
                    <span className="inline-flex items-center gap-1 rounded-full bg-[#FEF2F2] border border-[#FECACA] px-3 py-1 text-[#991B1B] svc-num">
                      <XCircle className="h-3.5 w-3.5" aria-hidden="true" />
                      {t.p2.attendance.absent}: {absentCount}
                    </span>
                    <span className="text-[#64748B] px-1 svc-num">
                      {presentPct}% ({roster.length})
                    </span>
                  </div>
                  <div className="flex flex-wrap gap-2">
                    <Button type="button" size="sm" variant="outline" onClick={markAllPresent}>
                      {t.p2.attendance.present} ({t.common.all})
                    </Button>
                    <Button type="button" size="sm" variant="outline" onClick={markAllAbsent}>
                      {t.p2.attendance.absent} ({t.common.all})
                    </Button>
                  </div>
                </div>

                <div className="flex h-2.5 w-full overflow-hidden rounded-full bg-[#E2E8F0]">
                  <div
                    className="h-full bg-[#059669] transition-all duration-300"
                    style={{ width: `${presentPct}%` }}
                  />
                  <div
                    className="h-full bg-[#DC2626] transition-all duration-300"
                    style={{ width: `${100 - presentPct}%` }}
                  />
                </div>

                {roster.length > 5 && (
                  <div className="relative">
                    <Search className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-[#64748B]" aria-hidden="true" />
                    <Input
                      value={rosterQuery}
                      onChange={(e) => setRosterQuery(e.target.value)}
                      placeholder={t.common.search}
                      className="pl-10 pr-10"
                      aria-label={t.common.search}
                    />
                    {rosterQuery && (
                      <button
                        type="button"
                        onClick={() => setRosterQuery("")}
                        aria-label={t.common.close}
                        className="absolute right-2 top-1/2 -translate-y-1/2 flex h-8 w-8 items-center justify-center rounded-lg text-[#64748B] hover:bg-[#E2E8F0] hover:text-[#0B1B5B] svc-focus"
                      >
                        <X className="h-4 w-4" aria-hidden="true" />
                      </button>
                    )}
                  </div>
                )}
              </div>

              <div className="space-y-2">
                {visibleRoster.map((student) => {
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
                          <p className="font-mono text-xs text-[#64748B] svc-num">{student.student_code}</p>
                        </div>
                      </div>
                      <div className="grid grid-cols-2 gap-2 sm:flex">
                        <button
                          type="button"
                          aria-pressed={status === "PRESENT"}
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
                          aria-pressed={status === "ABSENT"}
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
