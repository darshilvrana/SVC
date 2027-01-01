"use client";

import React, { useState } from "react";
import { useRouter } from "next/navigation";
import { Trash2, KeyRound, Plus, Archive, Save, GraduationCap, Phone, Mail, ShieldCheck, Copy, Check } from "lucide-react";
import type { TeacherDetail } from "@/lib/db/teachers";
import { useI18n } from "@/components/providers/I18nProvider";
import { useToast } from "@/components/ui/ToastProvider";
import { getInitials, sanitizePhoneDigits } from "@/lib/utils";
import { BackPill, Badge, Button, Card, Input } from "@/components/ui/primitives";
import { Select } from "@/components/ui/Select";

interface CourseOpt {
  id: string;
  code: string;
  name_en: string;
}
interface SubjectOpt {
  id: string;
  course_id: string;
  name_en: string;
}
interface BatchOpt {
  id: string;
  course_id: string;
  name: string;
  academic_year: string;
}

export function AdminTeacherDetailView({
  initialTeacher,
  courses,
  subjects,
  batches,
}: {
  initialTeacher: TeacherDetail;
  courses: CourseOpt[];
  subjects: SubjectOpt[];
  batches: BatchOpt[];
}) {
  const { t } = useI18n();
  const { notify } = useToast();
  const router = useRouter();

  const [teacher, setTeacher] = useState<TeacherDetail>(initialTeacher);
  const [saving, setSaving] = useState(false);
  const [assigning, setAssigning] = useState(false);
  const [tempPassword, setTempPassword] = useState<string | null>(null);
  const [copiedPwd, setCopiedPwd] = useState(false);

  const [profile, setProfile] = useState({
    fullName: initialTeacher.fullName,
    phone: initialTeacher.phone ?? "",
    email: initialTeacher.email ?? "",
    specialization: initialTeacher.specialization ?? "",
    qualification: initialTeacher.qualification ?? "",
    bio: initialTeacher.bio ?? "",
    notes: initialTeacher.notes ?? "",
    status: initialTeacher.status,
  });

  const [assignForm, setAssignForm] = useState({
    courseId: courses[0]?.id ?? "",
    subjectId: "",
    batchId: "",
    academicYear: "2026-27",
  });

  const filteredSubjects = subjects.filter((s) => s.course_id === assignForm.courseId);
  const filteredBatches = batches.filter((b) => b.course_id === assignForm.courseId);

  async function handleSaveProfile(e: React.FormEvent) {
    e.preventDefault();
    setSaving(true);
    try {
      const res = await fetch(`/api/admin/teachers/${teacher.id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(profile),
      });
      const data = await res.json();
      if (!res.ok) {
        notify(data.error || t.p2.actionFailed, "error");
        return;
      }
      setTeacher(data.teacher);
      notify(t.stage2.teachers.teacherUpdated, "success");
    } catch {
      notify(t.p2.actionFailed, "error");
    } finally {
      setSaving(false);
    }
  }

  async function handleAssign(e: React.FormEvent) {
    e.preventDefault();
    if (!assignForm.courseId) return;
    setAssigning(true);
    try {
      const res = await fetch(`/api/admin/teachers/${teacher.id}/assignments`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(assignForm),
      });
      const data = await res.json();
      if (!res.ok) {
        notify(
          data.error === "duplicateAssignment"
            ? t.stage2.teachers.duplicateAssignment
            : data.error || t.p2.actionFailed,
          "error"
        );
        return;
      }
      setTeacher((prev) => ({ ...prev, assignments: data.items }));
      setAssignForm((prev) => ({ ...prev, subjectId: "", batchId: "" }));
      notify(t.stage2.teachers.assignmentAdded, "success");
    } catch {
      notify(t.p2.actionFailed, "error");
    } finally {
      setAssigning(false);
    }
  }

  async function handleRemoveAssignment(assignmentId: string) {
    try {
      const res = await fetch(`/api/admin/teachers/${teacher.id}/assignments/${assignmentId}`, {
        method: "DELETE",
      });
      if (!res.ok) throw new Error();
      setTeacher((prev) => ({
        ...prev,
        assignments: prev.assignments.filter((a) => a.id !== assignmentId),
      }));
      notify(t.stage2.teachers.assignmentRemoved, "success");
    } catch {
      notify(t.p2.actionFailed, "error");
    }
  }

  async function handleResetPassword() {
    try {
      const res = await fetch(`/api/admin/teachers/${teacher.id}/reset-password`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({}),
      });
      const data = await res.json();
      if (!res.ok) throw new Error();
      setTempPassword(data.temporaryPassword);
      notify(t.stage2.teachers.resetPasswordDone, "success");
    } catch {
      notify(t.p2.actionFailed, "error");
    }
  }

  async function handleArchive() {
    if (!window.confirm(t.stage2.teachers.archiveConfirm)) return;
    try {
      const res = await fetch(`/api/admin/teachers/${teacher.id}`, { method: "DELETE" });
      if (!res.ok) throw new Error();
      notify(t.stage2.teachers.teacherArchived, "success");
      router.push("/admin/teachers");
      router.refresh();
    } catch {
      notify(t.p2.actionFailed, "error");
    }
  }

  return (
    <div className="space-y-6">
      <BackPill href="/admin/teachers" label={t.stage2.teachers.backToTeachers} />

      {/* Royal Indigo Profile Hero (matching Parents) */}
      <div className="relative overflow-hidden rounded-3xl bg-svc-gradient px-5 py-6 text-white shadow-[0_14px_34px_-12px_rgba(11,27,91,0.4)] sm:px-7">
        <div
          className="svc-dot-pattern pointer-events-none absolute inset-0 opacity-30"
          aria-hidden="true"
        />
        <div className="relative z-10 flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
          <div className="flex items-center gap-4 min-w-0">
            <span className="flex h-14 w-14 shrink-0 items-center justify-center rounded-2xl border border-[#F4B400]/50 bg-white/10 text-lg font-extrabold text-[#F4B400] shadow-inner">
              {getInitials(teacher.fullName)}
            </span>
            <div className="min-w-0">
              <div className="flex flex-wrap items-center gap-2">
                <h1 className="truncate text-xl font-extrabold sm:text-2xl">{teacher.fullName}</h1>
                <Badge
                  variant={
                    teacher.status === "ACTIVE"
                      ? "success"
                      : teacher.status === "ARCHIVED"
                      ? "neutral"
                      : "danger"
                  }
                >
                  {teacher.status}
                </Badge>
              </div>
              <p className="mt-1 font-mono text-xs text-[#E0E7FF]">
                {teacher.employeeCode} • {teacher.username}
                {teacher.specialization ? ` • ${teacher.specialization}` : ""}
              </p>
              <div className="mt-2 flex flex-wrap items-center gap-3 text-xs text-[#CBD5E1]">
                {teacher.phone && (
                  <span className="inline-flex items-center gap-1">
                    <Phone className="h-3.5 w-3.5 text-[#FDE68A]" aria-hidden="true" />
                    {teacher.phone}
                  </span>
                )}
                {teacher.email && (
                  <span className="inline-flex items-center gap-1">
                    <Mail className="h-3.5 w-3.5 text-[#FDE68A]" aria-hidden="true" />
                    {teacher.email}
                  </span>
                )}
              </div>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2.5 self-start sm:self-center">
            <div className="inline-flex items-center gap-2 rounded-2xl border border-white/15 bg-white/10 px-4 py-2.5">
              <GraduationCap className="h-4 w-4 text-[#F4B400]" aria-hidden="true" />
              <div className="leading-tight">
                <p className="text-[10px] font-semibold uppercase tracking-wide text-[#CBD5E1]">
                  Assignments
                </p>
                <p className="text-base font-extrabold text-white tabular-nums">
                  {teacher.assignments.length}
                </p>
              </div>
            </div>
            <Button
              variant="outline"
              onClick={handleResetPassword}
              className="border-white/25 bg-white/10 text-white hover:bg-white/20"
            >
              <KeyRound className="h-4 w-4 text-[#F4B400]" aria-hidden="true" />
              <span>{t.stage2.teachers.resetPassword}</span>
            </Button>
            {teacher.status !== "ARCHIVED" && (
              <Button variant="danger" onClick={handleArchive}>
                <Archive className="h-4 w-4" aria-hidden="true" />
                <span>{t.common.archived}</span>
              </Button>
            )}
          </div>
        </div>
      </div>

      {tempPassword && (
        <Card className="border-[#F4B400]/50 bg-[#FFFBEB] p-4">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div>
              <p className="text-xs font-bold text-[#92400E]">
                {t.stage2.teachers.resetPasswordDone}
              </p>
              <p className="mt-1 font-mono text-sm font-extrabold text-[#0B1B5B]">
                {tempPassword}
              </p>
            </div>
            <Button
              size="sm"
              variant="outline"
              onClick={async () => {
                await navigator.clipboard.writeText(
                  `Username: ${teacher.username}\nPassword: ${tempPassword}`
                );
                setCopiedPwd(true);
                window.setTimeout(() => setCopiedPwd(false), 1800);
              }}
            >
              {copiedPwd ? <Check className="h-3.5 w-3.5" /> : <Copy className="h-3.5 w-3.5" />}
              <span>{copiedPwd ? t.common.copied : t.common.copy}</span>
            </Button>
          </div>
        </Card>
      )}

      <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
        {/* Profile Form */}
        <Card accent="indigo" className="p-5 sm:p-6 lg:col-span-6">
          <div className="mb-4 flex items-center gap-2.5">
            <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-[#E0E7FF] text-[#0B1B5B]">
              <ShieldCheck className="h-4 w-4" aria-hidden="true" />
            </span>
            <div>
              <h2 className="text-base font-extrabold text-[#0B1B5B]">
                {t.stage2.teachers.profileSection}
              </h2>
              <p className="text-xs text-[#64748B]">Update teacher details and account status.</p>
            </div>
          </div>
          <form onSubmit={handleSaveProfile} className="space-y-3">
            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
              <div>
                <label className="mb-1 block text-xs font-semibold text-[#334155]">
                  {t.common.name}
                </label>
                <Input
                  value={profile.fullName}
                  onChange={(e) => setProfile({ ...profile, fullName: e.target.value })}
                />
              </div>
              <div>
                <label className="mb-1 block text-xs font-semibold text-[#334155]">
                  {t.common.status}
                </label>
                <Select
                  value={profile.status}
                  onChange={(e) =>
                    setProfile({ ...profile, status: e.target.value as TeacherDetail["status"] })
                  }
                  className="min-h-[44px] w-full rounded-xl border border-[#CBD5E1] bg-white px-3 text-sm font-medium text-[#0F172A] svc-focus"
                >
                  <option value="ACTIVE">{t.common.active}</option>
                  <option value="INACTIVE">{t.common.inactive}</option>
                  <option value="ARCHIVED">{t.common.archived}</option>
                </Select>
              </div>
              <div>
                <label className="mb-1 block text-xs font-semibold text-[#334155]">
                  {t.stage2.teachers.specialization}
                </label>
                <Input
                  value={profile.specialization}
                  onChange={(e) => setProfile({ ...profile, specialization: e.target.value })}
                />
              </div>
              <div>
                <label className="mb-1 block text-xs font-semibold text-[#334155]">
                  {t.stage2.teachers.qualification}
                </label>
                <Input
                  value={profile.qualification}
                  onChange={(e) => setProfile({ ...profile, qualification: e.target.value })}
                />
              </div>
              <div>
                <label className="mb-1 block text-xs font-semibold text-[#334155]">Phone</label>
                <Input
                  type="tel"
                  inputMode="numeric"
                  pattern="[0-9]*"
                  maxLength={10}
                  placeholder="10-digit mobile number"
                  value={profile.phone}
                  onChange={(e) => setProfile({ ...profile, phone: sanitizePhoneDigits(e.target.value) })}
                />
              </div>
              <div>
                <label className="mb-1 block text-xs font-semibold text-[#334155]">Email</label>
                <Input
                  type="email"
                  value={profile.email}
                  onChange={(e) => setProfile({ ...profile, email: e.target.value })}
                />
              </div>
            </div>
            <div>
              <label className="mb-1 block text-xs font-semibold text-[#334155]">
                {t.stage2.teachers.bio}
              </label>
              <Input
                value={profile.bio}
                onChange={(e) => setProfile({ ...profile, bio: e.target.value })}
              />
            </div>
            <div>
              <label className="mb-1 block text-xs font-semibold text-[#334155]">
                {t.stage2.teachers.notes}
              </label>
              <Input
                value={profile.notes}
                onChange={(e) => setProfile({ ...profile, notes: e.target.value })}
              />
            </div>
            <div className="pt-2">
              <Button type="submit" variant="primary" disabled={saving}>
                <Save className="h-4 w-4" aria-hidden="true" />
                <span>{saving ? t.common.saving : t.common.save}</span>
              </Button>
            </div>
          </form>
        </Card>

        {/* Assignments */}
        <Card accent="gold" className="p-5 sm:p-6 lg:col-span-6 space-y-5">
          <div className="flex items-center gap-2.5">
            <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-[#FEF3C7] text-[#B45309]">
              <GraduationCap className="h-4 w-4" aria-hidden="true" />
            </span>
            <div>
              <h2 className="text-base font-extrabold text-[#0B1B5B]">
                {t.stage2.teachers.assignmentsSection}
              </h2>
              <p className="text-xs text-[#64748B]">Control which courses and batches this teacher accesses.</p>
            </div>
          </div>

          <form onSubmit={handleAssign} className="space-y-3 rounded-xl border border-[#E2E8F0] bg-[#F8FAFC] p-4">
            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
              <div>
                <label className="mb-1 block text-xs font-semibold text-[#334155]">
                  {t.stage2.teachers.course}
                </label>
                <Select
                  value={assignForm.courseId}
                  onChange={(e) =>
                    setAssignForm({
                      ...assignForm,
                      courseId: e.target.value,
                      subjectId: "",
                      batchId: "",
                    })
                  }
                  className="min-h-[44px] w-full rounded-xl border border-[#CBD5E1] bg-white px-3 text-xs font-semibold text-[#0F172A] svc-focus"
                >
                  {courses.map((c) => (
                    <option key={c.id} value={c.id}>
                      {c.name_en} ({c.code})
                    </option>
                  ))}
                </Select>
              </div>
              <div>
                <label className="mb-1 block text-xs font-semibold text-[#334155]">
                  {t.stage2.teachers.academicYear}
                </label>
                <Input
                  value={assignForm.academicYear}
                  onChange={(e) => setAssignForm({ ...assignForm, academicYear: e.target.value })}
                />
              </div>
              <div>
                <label className="mb-1 block text-xs font-semibold text-[#334155]">
                  {t.stage2.teachers.subjectOptional}
                </label>
                <Select
                  value={assignForm.subjectId}
                  onChange={(e) => setAssignForm({ ...assignForm, subjectId: e.target.value })}
                  className="min-h-[44px] w-full rounded-xl border border-[#CBD5E1] bg-white px-3 text-xs font-semibold text-[#0F172A] svc-focus"
                >
                  <option value="">{t.stage2.teachers.allSubjects}</option>
                  {filteredSubjects.map((s) => (
                    <option key={s.id} value={s.id}>
                      {s.name_en}
                    </option>
                  ))}
                </Select>
              </div>
              <div>
                <label className="mb-1 block text-xs font-semibold text-[#334155]">
                  {t.stage2.teachers.batchOptional}
                </label>
                <Select
                  value={assignForm.batchId}
                  onChange={(e) => setAssignForm({ ...assignForm, batchId: e.target.value })}
                  className="min-h-[44px] w-full rounded-xl border border-[#CBD5E1] bg-white px-3 text-xs font-semibold text-[#0F172A] svc-focus"
                >
                  <option value="">{t.stage2.teachers.allBatches}</option>
                  {filteredBatches.map((b) => (
                    <option key={b.id} value={b.id}>
                      {b.name}
                    </option>
                  ))}
                </Select>
              </div>
            </div>
            <Button type="submit" variant="gold" disabled={assigning}>
              <Plus className="h-4 w-4" aria-hidden="true" />
              <span>{t.stage2.teachers.assignClass}</span>
            </Button>
          </form>

          {teacher.assignments.length === 0 ? (
            <div className="rounded-2xl border border-dashed border-[#CBD5E1] bg-[#F8FAFC]/70 px-5 py-7 text-center text-xs text-[#64748B]">
              {t.stage2.teachers.noAssignments}
            </div>
          ) : (
            <ul className="divide-y divide-[#E2E8F0] rounded-2xl border border-[#E2E8F0] overflow-hidden">
              {teacher.assignments.map((a) => (
                <li
                  key={a.id}
                  className="flex items-center justify-between gap-3 bg-white px-4 py-3.5 hover:bg-[#F8FAFC] transition-colors"
                >
                  <div className="min-w-0">
                    <p className="text-sm font-bold text-[#0F172A]">
                      {a.courseName} <span className="text-xs font-normal text-[#64748B]">({a.courseCode})</span>
                    </p>
                    <div className="mt-1 flex flex-wrap gap-1.5">
                      <Badge variant="indigo">{a.subjectName || t.stage2.teachers.allSubjects}</Badge>
                      <Badge variant="gold">{a.batchName || t.stage2.teachers.allBatches}</Badge>
                      <Badge variant="neutral">{a.academicYear}</Badge>
                    </div>
                  </div>
                  <Button
                    variant="outline"
                    size="sm"
                    onClick={() => handleRemoveAssignment(a.id)}
                    aria-label={t.stage2.teachers.removeAssignment}
                  >
                    <Trash2 className="h-3.5 w-3.5 text-[#DC2626]" />
                  </Button>
                </li>
              ))}
            </ul>
          )}
        </Card>
      </div>
    </div>
  );
}
