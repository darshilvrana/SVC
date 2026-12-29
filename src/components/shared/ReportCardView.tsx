"use client";

import React from "react";
import { Printer } from "lucide-react";
import { useI18n } from "@/components/providers/I18nProvider";
import { SvcLogo } from "@/components/brand/SvcLogo";
import { Badge, Button, Card } from "@/components/ui/primitives";
import { triggerPrint } from "@/lib/print";

export interface ReportCardPayload {
  exam: {
    id: string;
    name: string;
    examType: string;
    academicYear: string;
    examDate: string | null;
    courseName: string;
    batchName: string | null;
    status: string;
  };
  reportCard: {
    studentUserId: string;
    studentName: string;
    studentCode: string;
    totalObtained: number;
    totalMax: number;
    percentage: number | null;
    grade: string;
    passed: boolean;
    hasMissingMarks: boolean;
    rank: number | null;
    subjects: {
      examSubjectId: string;
      subjectName: string;
      maxMarks: number;
      passingMarks: number;
      marksObtained: number | null;
      isAbsent: boolean;
      isExempt: boolean;
      remarks: string | null;
    }[];
  };
  attendance: {
    presentDays: number;
    absentDays: number;
    totalDays: number;
    percentage: number | null;
  };
}

export function ReportCardView({ data }: { data: ReportCardPayload }) {
  const { t } = useI18n();
  const { exam, reportCard, attendance } = data;

  return (
    <div className="mx-auto max-w-4xl space-y-4 p-4 sm:p-6">
      <div className="flex items-center justify-end gap-2 print:hidden">
        <Button variant="gold" onClick={() => triggerPrint(`SVC Report Card - ${exam.name}`)}>
          <Printer className="h-4 w-4" aria-hidden="true" />
          <span>{t.print.printSavePdf}</span>
        </Button>
      </div>

      <Card className="border-2 border-[#0B1B5B]/20 bg-white p-6 sm:p-10 print:border-[#0B1B5B] print:shadow-none">
        {/* Header */}
        <div className="flex flex-col items-center justify-between gap-4 border-b-2 border-[#F4B400] pb-5 sm:flex-row">
          <SvcLogo variant="dark" showTagline />
          <div className="text-center sm:text-right">
            <h1 className="text-lg font-extrabold tracking-tight text-[#0B1B5B]">
              {t.print.reportCardTitle}
            </h1>
            <p className="text-xs font-semibold text-[#475569]">
              {exam.name} • {exam.academicYear}
            </p>
          </div>
        </div>

        {/* Student Info */}
        <div className="mt-6 grid grid-cols-2 gap-4 rounded-xl border border-[#E2E8F0] bg-[#F8FAFC] p-4 text-xs sm:grid-cols-4">
          <div>
            <p className="font-semibold text-[#64748B]">Student Name</p>
            <p className="mt-0.5 text-sm font-bold text-[#0F172A]">{reportCard.studentName}</p>
          </div>
          <div>
            <p className="font-semibold text-[#64748B]">Student ID</p>
            <p className="mt-0.5 font-mono text-sm font-bold text-[#0B1B5B]">{reportCard.studentCode}</p>
          </div>
          <div>
            <p className="font-semibold text-[#64748B]">Course / Batch</p>
            <p className="mt-0.5 text-sm font-bold text-[#0F172A]">
              {exam.courseName}
              {exam.batchName ? ` (${exam.batchName})` : ""}
            </p>
          </div>
          <div>
            <p className="font-semibold text-[#64748B]">Examination Date</p>
            <p className="mt-0.5 text-sm font-bold text-[#0F172A]">{exam.examDate || "—"}</p>
          </div>
        </div>

        {/* Marks Table */}
        <div className="mt-6 overflow-x-auto">
          <table className="w-full border-collapse text-left text-sm">
            <thead>
              <tr className="bg-[#0B1B5B] text-xs uppercase tracking-wider text-white">
                <th className="px-4 py-2.5">Subject</th>
                <th className="px-4 py-2.5 text-right">Max</th>
                <th className="px-4 py-2.5 text-right">Pass</th>
                <th className="px-4 py-2.5 text-right">Obtained</th>
                <th className="px-4 py-2.5 text-center">Status</th>
                <th className="px-4 py-2.5">Remarks</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#E2E8F0] border border-[#E2E8F0]">
              {reportCard.subjects.map((sub) => {
                const statusText = sub.isExempt
                  ? "EXEMPT"
                  : sub.isAbsent
                  ? "ABSENT"
                  : sub.marksObtained === null
                  ? "PENDING"
                  : sub.marksObtained >= sub.passingMarks
                  ? "PASS"
                  : "FAIL";
                return (
                  <tr key={sub.examSubjectId}>
                    <td className="px-4 py-2.5 font-semibold text-[#0F172A]">{sub.subjectName}</td>
                    <td className="px-4 py-2.5 text-right">{sub.maxMarks}</td>
                    <td className="px-4 py-2.5 text-right">{sub.passingMarks}</td>
                    <td className="px-4 py-2.5 text-right font-bold text-[#0B1B5B]">
                      {sub.isExempt || sub.isAbsent || sub.marksObtained === null ? "—" : sub.marksObtained}
                    </td>
                    <td className="px-4 py-2.5 text-center">
                      <Badge
                        variant={
                          statusText === "PASS"
                            ? "success"
                            : statusText === "FAIL"
                            ? "danger"
                            : "neutral"
                        }
                      >
                        {statusText}
                      </Badge>
                    </td>
                    <td className="px-4 py-2.5 text-xs text-[#475569]">{sub.remarks || "—"}</td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>

        {/* Summary KPIs */}
        <div className="mt-6 grid grid-cols-2 gap-3 sm:grid-cols-5">
          <div className="rounded-xl border border-[#E2E8F0] p-3 text-center">
            <p className="text-[11px] font-semibold text-[#64748B]">Total</p>
            <p className="text-base font-extrabold text-[#0B1B5B]">
              {reportCard.totalObtained} / {reportCard.totalMax}
            </p>
          </div>
          <div className="rounded-xl border border-[#E2E8F0] p-3 text-center">
            <p className="text-[11px] font-semibold text-[#64748B]">Percentage</p>
            <p className="text-base font-extrabold text-[#0B1B5B]">
              {reportCard.percentage !== null ? `${reportCard.percentage}%` : "INC"}
            </p>
          </div>
          <div className="rounded-xl border border-[#E2E8F0] p-3 text-center">
            <p className="text-[11px] font-semibold text-[#64748B]">Grade</p>
            <p className="text-base font-extrabold text-[#B45309]">{reportCard.grade}</p>
          </div>
          <div className="rounded-xl border border-[#E2E8F0] p-3 text-center">
            <p className="text-[11px] font-semibold text-[#64748B]">Result</p>
            <p className="text-base font-extrabold text-[#059669]">
              {reportCard.hasMissingMarks ? "INCOMPLETE" : reportCard.passed ? "PASS" : "FAIL"}
            </p>
          </div>
          <div className="rounded-xl border border-[#E2E8F0] p-3 text-center col-span-2 sm:col-span-1">
            <p className="text-[11px] font-semibold text-[#64748B]">Rank</p>
            <p className="text-base font-extrabold text-[#6D28D9]">{reportCard.rank ?? "—"}</p>
          </div>
        </div>

        {/* Attendance Summary */}
        <div className="mt-5 rounded-xl border border-[#E2E8F0] bg-[#F8FAFC] p-4 text-xs text-[#334155]">
          <strong>Attendance Summary:</strong>{" "}
          {attendance.totalDays > 0
            ? `${attendance.presentDays} Present / ${attendance.absentDays} Absent (${attendance.percentage}%)`
            : "No attendance records recorded yet."}
        </div>

        {/* Signatures */}
        <div className="mt-12 grid grid-cols-3 gap-6 border-t border-[#E2E8F0] pt-6 text-center text-xs text-[#64748B]">
          <div>
            <div className="mx-auto mb-2 h-8 w-28 border-b border-[#94A3B8]" />
            <span>Class Teacher</span>
          </div>
          <div>
            <div className="mx-auto mb-2 h-8 w-28 border-b border-[#94A3B8]" />
            <span>Parent / Guardian</span>
          </div>
          <div>
            <div className="mx-auto mb-2 h-8 w-28 border-b border-[#94A3B8]" />
            <span>Principal / Admin</span>
          </div>
        </div>
      </Card>
    </div>
  );
}
