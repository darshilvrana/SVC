"use client";

import React, { useState } from "react";
import { useRouter } from "next/navigation";
import { Trash2, KeyRound, Plus, Archive, Save } from "lucide-react";
import type { TeacherDetail } from "@/lib/db/teachers";
import { useI18n } from "@/components/providers/I18nProvider";
import { useToast } from "@/components/ui/ToastProvider";
import { BackPill, Badge, Button, Card, Input, PageHeader } from "@/components/ui/primitives";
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

      <PageHeader
        title={teacher.fullName}
        subtitle={`${teacher.employeeCode} • ${teacher.username}`}
        action={
          <div className="flex flex-wrap gap-2">
            <Button variant="outline" onClick={handleResetPassword}>
              <KeyRound className="h-4 w-4" aria-hidden="true" />
              <span>{t.stage2.teachers.resetPassword}</span>
            </Button>
            {teacher.status !== "ARCHIVED" && (
              <Button variant="danger" onClick={handleArchive}>
                <Archive className="h-4 w-4" aria-hidden="true" />
                <span>{t.common.archived}</span>
              </Button>
            )}
          </div>
        }
      />

      {tempPassword && (
        <Card className="border-[#F4B400] bg-[#FFFBEB] p-4 text-xs text-[#0F172A]">
          <p className="font-bold">{t.stage2.teachers.resetPasswordDone}</p>
          <p className="mt-1 font-mono">Temporary Password: {tempPassword}</p>
        </Card>
      )}

      <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
        {/* Profile Form */}
        <Card className="p-6 lg:col-span-6">
          <h2 className="mb-4 text-base font-bold text-[#0B1B5B]">
            {t.stage2.teachers.profileSection}
          </h2>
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
                  value={profile.phone}
                  onChange={(e) => setProfile({ ...profile, phone: e.target.value })}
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
        <Card className="p-6 lg:col-span-6 space-y-5">
          <h2 className="text-base font-bold text-[#0B1B5B]">
            {t.stage2.teachers.assignmentsSection}
          </h2>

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
            <p className="text-xs text-[#64748B]">{t.stage2.teachers.noAssignments}</p>
          ) : (
            <ul className="divide-y divide-[#E2E8F0]">
              {teacher.assignments.map((a) => (
                <li key={a.id} className="flex items-center justify-between gap-3 py-3">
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
