"use client";

import React, { useCallback, useEffect, useState } from "react";
import { ClipboardCheck, Save } from "lucide-react";
import { useI18n } from "@/components/providers/I18nProvider";
import { useToast } from "@/components/ui/ToastProvider";
import { cn } from "@/lib/utils";
import { Button, Card, EmptyState, Input, PageHeader } from "@/components/ui/primitives";

interface StudentAttendanceRow {
  id: string;
  full_name: string;
  student_code: string;
  course_name: string | null;
  attendance_status: "PRESENT" | "ABSENT" | null;
}

export function AdminAttendanceView() {
  const { t } = useI18n();
  const { notify } = useToast();

  const [date, setDate] = useState(new Date().toISOString().slice(0, 10));
  const [sessionLabel, setSessionLabel] = useState("DEFAULT");
  const [rows, setRows] = useState<StudentAttendanceRow[]>([]);
  const [marks, setMarks] = useState<Record<string, "PRESENT" | "ABSENT">>({});
  const [saving, setSaving] = useState(false);

  const load = useCallback(async () => {
    const sp = new URLSearchParams({ date, sessionLabel });
    const res = await fetch(`/api/admin/attendance?${sp.toString()}`);
    if (!res.ok) return;
    const data = await res.json();
    const items = (data.items ?? []) as StudentAttendanceRow[];
    setRows(items);
    const nextMarks: Record<string, "PRESENT" | "ABSENT"> = {};
    for (const item of items) {
      nextMarks[item.id] = item.attendance_status ?? "PRESENT";
    }
    setMarks(nextMarks);
  }, [date, sessionLabel]);

  useEffect(() => {
    void load();
  }, [load]);

  async function saveAttendance() {
    if (rows.length === 0) return;
    setSaving(true);
    try {
      const res = await fetch("/api/admin/attendance", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          attendanceDate: date,
          sessionLabel,
          records: rows.map((r) => ({
            studentUserId: r.id,
            status: marks[r.id] ?? "PRESENT",
          })),
        }),
      });
      if (!res.ok) throw new Error();
      notify(t.p2.updatedSuccess, "success");
    } catch {
      notify(t.p2.actionFailed, "error");
    } finally {
      setSaving(false);
    }
  }

  return (
    <div className="space-y-5">
      <PageHeader
        title={t.admin.attendanceTitle}
        subtitle={t.admin.attendanceSubtitle}
        action={
          <Button variant="gold" loading={saving} disabled={rows.length === 0} onClick={() => void saveAttendance()}>
            <Save className="h-4 w-4" />
            <span>{t.p2.attendance.saveAttendance}</span>
          </Button>
        }
      />

      <Card className="flex flex-wrap items-end gap-3">
        <div>
          <label className="mb-1 block text-xs font-semibold">{t.p2.attendance.attendanceDate}</label>
          <Input type="date" value={date} onChange={(e) => setDate(e.target.value)} />
        </div>
        <div>
          <label className="mb-1 block text-xs font-semibold">{t.p2.attendance.sessionLabel}</label>
          <Input value={sessionLabel} onChange={(e) => setSessionLabel(e.target.value || "DEFAULT")} />
        </div>
        <Button variant="outline" onClick={() => void load()}>
          {t.p2.attendance.loadStudents}
        </Button>
      </Card>

      <Card className="p-0 overflow-hidden">
        <div className="divide-y divide-[#E2E8F0]">
          {rows.map((r) => {
            const st = marks[r.id] ?? "PRESENT";
            return (
              <div key={r.id} className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2 p-4">
                <div>
                  <p className="text-sm font-bold text-[#0F172A]">{r.full_name}</p>
                  <p className="text-xs text-[#64748B]">
                    {r.student_code} • {r.course_name || t.common.notAssigned}
                  </p>
                </div>
                <div className="flex gap-2">
                  <button
                    type="button"
                    onClick={() => setMarks({ ...marks, [r.id]: "PRESENT" })}
                    className={cn(
                      "min-h-[38px] rounded-xl border px-4 text-xs font-bold cursor-pointer",
                      st === "PRESENT"
                        ? "border-[#059669] bg-[#ECFDF5] text-[#065F46]"
                        : "border-[#E2E8F0] bg-white text-[#64748B]"
                    )}
                  >
                    {t.p2.attendance.present}
                  </button>
                  <button
                    type="button"
                    onClick={() => setMarks({ ...marks, [r.id]: "ABSENT" })}
                    className={cn(
                      "min-h-[38px] rounded-xl border px-4 text-xs font-bold cursor-pointer",
                      st === "ABSENT"
                        ? "border-[#DC2626] bg-[#FEF2F2] text-[#991B1B]"
                        : "border-[#E2E8F0] bg-white text-[#64748B]"
                    )}
                  >
                    {t.p2.attendance.absent}
                  </button>
                </div>
              </div>
            );
          })}
        </div>
        {rows.length === 0 && (
          <div className="p-6">
            <EmptyState
              icon={<ClipboardCheck className="h-5 w-5" />}
              title={t.admin.emptyStudentsTitle}
              description={t.p2.noRecords}
            />
          </div>
        )}
      </Card>
    </div>
  );
}
