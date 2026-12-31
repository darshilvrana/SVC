"use client";

import React, { useCallback, useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { ArrowRight, CalendarDays, CheckCircle2, ClipboardCheck, Save, Search, X, XCircle } from "lucide-react";
import { useI18n } from "@/components/providers/I18nProvider";
import { useToast } from "@/components/ui/ToastProvider";
import { cn, getInitials } from "@/lib/utils";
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
  const [query, setQuery] = useState("");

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

  const presentCount = useMemo(
    () => rows.filter((r) => (marks[r.id] ?? "PRESENT") === "PRESENT").length,
    [rows, marks]
  );
  const absentCount = rows.length - presentCount;
  const presentPct = rows.length > 0 ? Math.round((presentCount / rows.length) * 100) : 0;

  const visibleRows = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!q) return rows;
    return rows.filter(
      (r) =>
        r.full_name.toLowerCase().includes(q) ||
        r.student_code.toLowerCase().includes(q) ||
        (r.course_name || "").toLowerCase().includes(q)
    );
  }, [rows, query]);

  function markAll(status: "PRESENT" | "ABSENT") {
    const next: Record<string, "PRESENT" | "ABSENT"> = {};
    for (const r of rows) next[r.id] = status;
    setMarks(next);
  }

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
    <div className="space-y-5 animate-svc-enter">
      <PageHeader
        title={t.admin.attendanceTitle}
        subtitle={t.admin.attendanceSubtitle}
        action={
          <div className="flex flex-wrap items-center justify-center gap-2">
            <Link
              href="/admin/attendance-calendar"
              className="inline-flex min-h-[42px] items-center gap-1.5 rounded-xl border border-[#CBD5E1] bg-white px-3.5 text-xs font-bold text-[#0B1B5B] hover:border-[#0B1B5B]/35 hover:bg-[#E0E7FF]/35 svc-focus"
            >
              <CalendarDays className="h-4 w-4 text-[#6D28D9]" aria-hidden="true" />
              <span>{t.common.viewAll}</span>
              <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
            </Link>
            <Button variant="gold" loading={saving} disabled={rows.length === 0} onClick={() => void saveAttendance()}>
              <Save className="h-4 w-4" aria-hidden="true" />
              <span>{t.p2.attendance.saveAttendance}</span>
            </Button>
          </div>
        }
      />

      <Card accent="indigo" className="space-y-4 p-4 sm:p-5">
        <div className="grid grid-cols-1 gap-3 sm:grid-cols-3 sm:items-end">
          <div>
            <label className="mb-1.5 block text-xs font-bold text-[#334155]">{t.p2.attendance.attendanceDate}</label>
            <Input type="date" value={date} onChange={(e) => setDate(e.target.value)} />
          </div>
          <div>
            <label className="mb-1.5 block text-xs font-bold text-[#334155]">{t.p2.attendance.sessionLabel}</label>
            <Input value={sessionLabel} onChange={(e) => setSessionLabel(e.target.value || "DEFAULT")} />
          </div>
          <Button variant="primary" onClick={() => void load()} className="w-full">
            {t.p2.attendance.loadStudents}
          </Button>
        </div>

        {rows.length > 0 && (
          <div className="space-y-3 rounded-2xl border border-[#E2E8F0] bg-[#F8FAFC] p-4">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex flex-wrap items-center gap-2 text-xs font-bold">
                <span className="inline-flex items-center gap-1 rounded-full border border-[#A7F3D0] bg-[#ECFDF5] px-3 py-1 text-[#065F46] svc-num">
                  <CheckCircle2 className="h-3.5 w-3.5" aria-hidden="true" />
                  {t.p2.attendance.present}: {presentCount}
                </span>
                <span className="inline-flex items-center gap-1 rounded-full border border-[#FECACA] bg-[#FEF2F2] px-3 py-1 text-[#991B1B] svc-num">
                  <XCircle className="h-3.5 w-3.5" aria-hidden="true" />
                  {t.p2.attendance.absent}: {absentCount}
                </span>
                <span className="px-1 text-[#64748B] svc-num">{presentPct}% ({rows.length})</span>
              </div>
              <div className="flex flex-wrap gap-2">
                <Button type="button" size="sm" variant="outline" onClick={() => markAll("PRESENT")}>
                  {t.p2.attendance.present} ({t.common.all})
                </Button>
                <Button type="button" size="sm" variant="outline" onClick={() => markAll("ABSENT")}>
                  {t.p2.attendance.absent} ({t.common.all})
                </Button>
              </div>
            </div>

            <div className="flex h-2.5 w-full overflow-hidden rounded-full bg-[#E2E8F0]">
              <div className="h-full bg-[#059669] transition-all duration-300" style={{ width: `${presentPct}%` }} />
              <div className="h-full bg-[#DC2626] transition-all duration-300" style={{ width: `${100 - presentPct}%` }} />
            </div>

            {rows.length > 5 && (
              <div className="relative">
                <Search className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-[#64748B]" aria-hidden="true" />
                <Input
                  value={query}
                  onChange={(e) => setQuery(e.target.value)}
                  placeholder={t.common.search}
                  className="pl-10 pr-10"
                  aria-label={t.common.search}
                />
                {query && (
                  <button
                    type="button"
                    onClick={() => setQuery("")}
                    aria-label={t.common.close}
                    className="absolute right-2 top-1/2 -translate-y-1/2 flex h-8 w-8 items-center justify-center rounded-lg text-[#64748B] hover:bg-[#E2E8F0] hover:text-[#0B1B5B] svc-focus"
                  >
                    <X className="h-4 w-4" aria-hidden="true" />
                  </button>
                )}
              </div>
            )}
          </div>
        )}
      </Card>

      <div className="space-y-2">
        {visibleRows.map((r) => {
          const st = marks[r.id] ?? "PRESENT";
          return (
            <div
              key={r.id}
              className={cn(
                "flex flex-col gap-3 rounded-xl border border-l-4 px-4 py-3.5 sm:flex-row sm:items-center sm:justify-between transition-colors",
                st === "PRESENT"
                  ? "border-[#E2E8F0] border-l-[#059669] bg-white"
                  : "border-[#FECACA] border-l-[#DC2626] bg-[#FEF2F2]/40"
              )}
            >
              <div className="flex items-center gap-3 min-w-0">
                <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-[#0B1B5B] text-xs font-bold text-[#F4B400]">
                  {getInitials(r.full_name)}
                </span>
                <div className="min-w-0">
                  <p className="truncate text-sm font-bold text-[#0F172A]">{r.full_name}</p>
                  <p className="truncate text-xs text-[#64748B] svc-num">
                    {r.student_code} • {r.course_name || t.common.notAssigned}
                  </p>
                </div>
              </div>
              <div className="grid grid-cols-2 gap-2 sm:flex">
                <button
                  type="button"
                  aria-pressed={st === "PRESENT"}
                  onClick={() => setMarks({ ...marks, [r.id]: "PRESENT" })}
                  className={cn(
                    "min-h-[44px] rounded-xl px-4 text-xs font-bold cursor-pointer transition-all svc-focus",
                    st === "PRESENT"
                      ? "bg-[#059669] text-white shadow-xs"
                      : "border border-[#CBD5E1] bg-white text-[#475569] hover:border-[#059669]/50"
                  )}
                >
                  {t.p2.attendance.present}
                </button>
                <button
                  type="button"
                  aria-pressed={st === "ABSENT"}
                  onClick={() => setMarks({ ...marks, [r.id]: "ABSENT" })}
                  className={cn(
                    "min-h-[44px] rounded-xl px-4 text-xs font-bold cursor-pointer transition-all svc-focus",
                    st === "ABSENT"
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

        {visibleRows.length === 0 && (
          <Card>
            <EmptyState
              icon={<ClipboardCheck className="h-5 w-5" />}
              title={t.admin.emptyStudentsTitle}
              description={t.p2.noRecords}
            />
          </Card>
        )}
      </div>
    </div>
  );
}
