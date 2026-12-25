"use client";

import React, { useState } from "react";
import { ClipboardCheck, Save } from "lucide-react";
import type { TeacherAssignmentItem } from "@/lib/db/teachers";
import { useI18n } from "@/components/providers/I18nProvider";
import { useToast } from "@/components/ui/ToastProvider";
import { Button, Card, EmptyState, Input, PageHeader } from "@/components/ui/primitives";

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
  const [sessionLabel, setSessionLabel] = useState("DEFAULT");
  const [roster, setRoster] = useState<RosterItem[]>([]);
  const [marks, setMarks] = useState<Record<string, "PRESENT" | "ABSENT">>({});
  const [loading, setLoading] = useState(false);
  const [saving, setSaving] = useState(false);
  const [loaded, setLoaded] = useState(false);

  const selected = assignments.find((a) => a.id === selectedId);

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
        <Card className="p-6">
          <EmptyState
            icon={<ClipboardCheck className="h-6 w-6" />}
            title={t.stage2.teacherPortal.attendanceTitle}
            description={t.stage2.teacherPortal.noAssignmentsForAttendance}
          />
        </Card>
      ) : (
        <Card className="p-5 space-y-5">
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-4 sm:items-end">
            <div className="sm:col-span-2">
              <label className="mb-1 block text-xs font-semibold text-[#334155]">
                {t.stage2.teacherPortal.selectAssignment}
              </label>
              <select
                value={selectedId}
                onChange={(e) => {
                  setSelectedId(e.target.value);
                  setLoaded(false);
                }}
                className="min-h-[44px] w-full rounded-xl border border-[#CBD5E1] bg-white px-3 text-xs font-semibold text-[#0F172A] svc-focus"
              >
                {assignments.map((a) => (
                  <option key={a.id} value={a.id}>
                    {a.courseName}
                    {a.batchName ? ` — ${a.batchName}` : ` — ${t.stage2.teachers.allBatches}`}
                    {a.subjectName ? ` (${a.subjectName})` : ""}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className="mb-1 block text-xs font-semibold text-[#334155]">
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
            <div className="flex gap-2">
              <div className="hidden">
                <Input value={sessionLabel} onChange={(e) => setSessionLabel(e.target.value)} />
              </div>
              <Button variant="primary" onClick={loadRoster} disabled={loading} className="w-full">
                {loading ? t.common.loading : t.p2.attendance.loadStudents}
              </Button>
            </div>
          </div>

          {loaded && roster.length === 0 ? (
            <EmptyState
              icon={<ClipboardCheck className="h-5 w-5" />}
              title={t.stage2.teacherPortal.noStudentsTitle}
              description={t.stage2.teacherPortal.noStudentsBody}
            />
          ) : loaded ? (
            <div className="space-y-4">
              <div className="divide-y divide-[#E2E8F0] rounded-xl border border-[#E2E8F0]">
                {roster.map((student) => {
                  const status = marks[student.id] ?? "PRESENT";
                  return (
                    <div
                      key={student.id}
                      className="flex flex-col gap-2 px-4 py-3 sm:flex-row sm:items-center sm:justify-between"
                    >
                      <div>
                        <p className="text-sm font-bold text-[#0F172A]">{student.full_name}</p>
                        <p className="font-mono text-xs text-[#64748B]">{student.student_code}</p>
                      </div>
                      <div className="flex gap-2">
                        <button
                          type="button"
                          onClick={() => setMarks((m) => ({ ...m, [student.id]: "PRESENT" }))}
                          className={`min-h-[40px] rounded-lg px-4 text-xs font-bold transition-colors ${
                            status === "PRESENT"
                              ? "bg-[#059669] text-white"
                              : "border border-[#CBD5E1] bg-white text-[#475569]"
                          }`}
                        >
                          {t.p2.attendance.present}
                        </button>
                        <button
                          type="button"
                          onClick={() => setMarks((m) => ({ ...m, [student.id]: "ABSENT" }))}
                          className={`min-h-[40px] rounded-lg px-4 text-xs font-bold transition-colors ${
                            status === "ABSENT"
                              ? "bg-[#DC2626] text-white"
                              : "border border-[#CBD5E1] bg-white text-[#475569]"
                          }`}
                        >
                          {t.p2.attendance.absent}
                        </button>
                      </div>
                    </div>
                  );
                })}
              </div>
              <div className="flex justify-end">
                <Button variant="gold" onClick={handleSave} disabled={saving}>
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
