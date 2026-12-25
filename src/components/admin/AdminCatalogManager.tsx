"use client";

import React, { useCallback, useEffect, useState } from "react";
import { Plus } from "lucide-react";
import type { EducationCategoryItem } from "@/lib/types";
import { useI18n } from "@/components/providers/I18nProvider";
import { useToast } from "@/components/ui/ToastProvider";
import { cn } from "@/lib/utils";
import { Badge, Button, Card, Input, PageHeader } from "@/components/ui/primitives";
import { Modal } from "@/components/ui/Modal";
import { Select } from "@/components/ui/Select";

interface SubjectRow {
  id: string;
  course_id: string;
  code: string;
  name_en: string;
  name_gu: string;
  name_hi: string;
  course_name: string;
}

interface BatchRow {
  id: string;
  course_id: string;
  name: string;
  academic_year: string;
  course_name: string;
}

export function AdminCatalogManager() {
  const { t, locale } = useI18n();
  const { notify } = useToast();

  const [tab, setTab] = useState<"courses" | "subjects" | "batches">("courses");
  const [categories, setCategories] = useState<EducationCategoryItem[]>([]);
  const [subjects, setSubjects] = useState<SubjectRow[]>([]);
  const [batches, setBatches] = useState<BatchRow[]>([]);

  const [courseModal, setCourseModal] = useState(false);
  const [subjectModal, setSubjectModal] = useState(false);
  const [batchModal, setBatchModal] = useState(false);

  const [courseForm, setCourseForm] = useState({
    categoryId: "cat-school",
    code: "",
    nameEn: "",
    nameGu: "",
    nameHi: "",
    levelLabel: "",
  });
  const [subjectForm, setSubjectForm] = useState({
    courseId: "",
    code: "",
    nameEn: "",
    nameGu: "",
    nameHi: "",
  });
  const [batchForm, setBatchForm] = useState({
    courseId: "",
    name: "",
    academicYear: "2026-27",
  });

  const load = useCallback(async () => {
    const res = await fetch("/api/admin/catalog");
    if (!res.ok) return;
    const data = await res.json();
    setCategories(data.categories ?? []);
    setSubjects(data.subjects ?? []);
    setBatches(data.batches ?? []);
  }, []);

  useEffect(() => {
    void load();
  }, [load]);

  const allCourses = categories.flatMap((c) => c.courses.map((co) => ({ ...co, categoryId: c.id })));

  async function addCourse(e: React.FormEvent) {
    e.preventDefault();
    const res = await fetch("/api/admin/catalog/courses", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(courseForm),
    });
    if (res.ok) {
      setCourseModal(false);
      setCourseForm({ categoryId: "cat-school", code: "", nameEn: "", nameGu: "", nameHi: "", levelLabel: "" });
      notify(t.p2.createdSuccess, "success");
      void load();
    } else {
      notify(t.p2.actionFailed, "error");
    }
  }

  async function addSubject(e: React.FormEvent) {
    e.preventDefault();
    const res = await fetch("/api/admin/catalog/subjects", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(subjectForm),
    });
    if (res.ok) {
      setSubjectModal(false);
      setSubjectForm({ courseId: "", code: "", nameEn: "", nameGu: "", nameHi: "" });
      notify(t.p2.createdSuccess, "success");
      void load();
    } else {
      notify(t.p2.actionFailed, "error");
    }
  }

  async function addBatch(e: React.FormEvent) {
    e.preventDefault();
    const res = await fetch("/api/admin/catalog/batches", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(batchForm),
    });
    if (res.ok) {
      setBatchModal(false);
      setBatchForm({ courseId: "", name: "", academicYear: "2026-27" });
      notify(t.p2.createdSuccess, "success");
      void load();
    } else {
      notify(t.p2.actionFailed, "error");
    }
  }

  return (
    <div className="space-y-5">
      <PageHeader
        title={t.admin.classesTitle}
        subtitle={t.admin.classesSubtitle}
        action={
          <Button
            variant="gold"
            onClick={() => {
              if (tab === "courses") setCourseModal(true);
              if (tab === "subjects") setSubjectModal(true);
              if (tab === "batches") setBatchModal(true);
            }}
          >
            <Plus className="h-4 w-4" />
            <span>
              {tab === "courses"
                ? t.p2.catalog.addCourse
                : tab === "subjects"
                ? t.p2.catalog.addSubject
                : t.p2.catalog.addBatch}
            </span>
          </Button>
        }
      />

      <div className="flex flex-wrap gap-2">
        {(["courses", "subjects", "batches"] as const).map((k) => (
          <button
            key={k}
            type="button"
            onClick={() => setTab(k)}
            className={cn(
              "min-h-[40px] rounded-full border px-4 text-xs font-semibold cursor-pointer svc-focus",
              tab === k
                ? "border-[#0B1B5B] bg-[#0B1B5B] text-white"
                : "border-[#E2E8F0] bg-white text-[#475569]"
            )}
          >
            {t.p2.catalog[`${k}Tab` as "coursesTab" | "subjectsTab" | "batchesTab"]}
          </button>
        ))}
      </div>

      {tab === "courses" && (
        <div className="space-y-5">
          {categories.map((cat) => (
            <div key={cat.id} className="space-y-2.5">
              <h2 className="text-sm font-bold text-[#0B1B5B]">{cat.name[locale] || cat.name.en}</h2>
              <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-4">
                {cat.courses.map((co) => (
                  <Card key={co.id} className="p-4 space-y-1.5">
                    <div className="flex items-center justify-between gap-2">
                      <Badge variant="indigo">{co.code}</Badge>
                      <Badge variant={co.isActive === false ? "neutral" : "success"}>
                        {co.subjectsCount} {t.common.subjects}
                      </Badge>
                    </div>
                    <p className="text-sm font-bold text-[#0F172A]">{co.name[locale] || co.name.en}</p>
                    <p className="text-[11px] text-[#64748B]">{co.levelLabel}</p>
                  </Card>
                ))}
              </div>
            </div>
          ))}
        </div>
      )}

      {tab === "subjects" && (
        <Card className="p-0 overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead className="border-b border-[#E2E8F0] bg-[#F8FAFC] text-[#475569]">
                <tr>
                  <th className="px-4 py-3 font-semibold">{t.p2.catalog.subjectCode}</th>
                  <th className="px-4 py-3 font-semibold">{t.common.subjects}</th>
                  <th className="px-4 py-3 font-semibold">{t.common.course}</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#E2E8F0]">
                {subjects.map((s) => (
                  <tr key={s.id}>
                    <td className="px-4 py-3 font-bold text-[#0B1B5B]">{s.code}</td>
                    <td className="px-4 py-3 font-medium">
                      {locale === "gu" ? s.name_gu || s.name_en : locale === "hi" ? s.name_hi || s.name_en : s.name_en}
                    </td>
                    <td className="px-4 py-3 text-[#64748B]">{s.course_name}</td>
                  </tr>
                ))}
                {subjects.length === 0 && (
                  <tr>
                    <td colSpan={3} className="px-4 py-8 text-center text-[#64748B]">{t.p2.noRecords}</td>
                  </tr>
                )}
              </tbody>
            </table>
          </div>
        </Card>
      )}

      {tab === "batches" && (
        <Card className="p-0 overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead className="border-b border-[#E2E8F0] bg-[#F8FAFC] text-[#475569]">
                <tr>
                  <th className="px-4 py-3 font-semibold">{t.p2.catalog.batchName}</th>
                  <th className="px-4 py-3 font-semibold">{t.common.course}</th>
                  <th className="px-4 py-3 font-semibold">{t.common.academicYear}</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#E2E8F0]">
                {batches.map((b) => (
                  <tr key={b.id}>
                    <td className="px-4 py-3 font-bold text-[#0B1B5B]">{b.name}</td>
                    <td className="px-4 py-3">{b.course_name}</td>
                    <td className="px-4 py-3 text-[#64748B]">{b.academic_year}</td>
                  </tr>
                ))}
                {batches.length === 0 && (
                  <tr>
                    <td colSpan={3} className="px-4 py-8 text-center text-[#64748B]">{t.p2.noRecords}</td>
                  </tr>
                )}
              </tbody>
            </table>
          </div>
        </Card>
      )}

      {/* Course Modal */}
      <Modal open={courseModal} onClose={() => setCourseModal(false)} title={t.p2.catalog.addCourse} size="sm">
        <form onSubmit={addCourse} className="space-y-3">
          <div>
            <label className="mb-1 block text-xs font-semibold">{t.common.category}</label>
            <Select
              value={courseForm.categoryId}
              onChange={(e) => setCourseForm({ ...courseForm, categoryId: e.target.value })}
              className="min-h-[44px] w-full rounded-xl border border-[#CBD5E1] bg-white px-3 text-xs"
            >
              {categories.map((c) => (
                <option key={c.id} value={c.id}>{c.name.en}</option>
              ))}
            </Select>
          </div>
          <Input required placeholder={t.p2.catalog.courseCode} value={courseForm.code} onChange={(e) => setCourseForm({ ...courseForm, code: e.target.value })} />
          <Input required placeholder={t.p2.catalog.nameEn} value={courseForm.nameEn} onChange={(e) => setCourseForm({ ...courseForm, nameEn: e.target.value })} />
          <Input placeholder={t.p2.catalog.nameGu} value={courseForm.nameGu} onChange={(e) => setCourseForm({ ...courseForm, nameGu: e.target.value })} />
          <Input placeholder={t.p2.catalog.nameHi} value={courseForm.nameHi} onChange={(e) => setCourseForm({ ...courseForm, nameHi: e.target.value })} />
          <Input placeholder={t.p2.catalog.levelLabel} value={courseForm.levelLabel} onChange={(e) => setCourseForm({ ...courseForm, levelLabel: e.target.value })} />
          <div className="flex justify-end gap-2">
            <Button type="button" variant="outline" onClick={() => setCourseModal(false)}>{t.p2.cancel}</Button>
            <Button type="submit" variant="gold">{t.p2.create}</Button>
          </div>
        </form>
      </Modal>

      {/* Subject Modal */}
      <Modal open={subjectModal} onClose={() => setSubjectModal(false)} title={t.p2.catalog.addSubject} size="sm">
        <form onSubmit={addSubject} className="space-y-3">
          <Select
            required
            value={subjectForm.courseId}
            onChange={(e) => setSubjectForm({ ...subjectForm, courseId: e.target.value })}
            className="min-h-[44px] w-full rounded-xl border border-[#CBD5E1] bg-white px-3 text-xs"
          >
            <option value="">{t.common.course}...</option>
            {allCourses.map((c) => (
              <option key={c.id} value={c.id}>{c.name.en}</option>
            ))}
          </Select>
          <Input required placeholder={t.p2.catalog.subjectCode} value={subjectForm.code} onChange={(e) => setSubjectForm({ ...subjectForm, code: e.target.value })} />
          <Input required placeholder={t.p2.catalog.nameEn} value={subjectForm.nameEn} onChange={(e) => setSubjectForm({ ...subjectForm, nameEn: e.target.value })} />
          <Input placeholder={t.p2.catalog.nameGu} value={subjectForm.nameGu} onChange={(e) => setSubjectForm({ ...subjectForm, nameGu: e.target.value })} />
          <Input placeholder={t.p2.catalog.nameHi} value={subjectForm.nameHi} onChange={(e) => setSubjectForm({ ...subjectForm, nameHi: e.target.value })} />
          <div className="flex justify-end gap-2">
            <Button type="button" variant="outline" onClick={() => setSubjectModal(false)}>{t.p2.cancel}</Button>
            <Button type="submit" variant="gold">{t.p2.create}</Button>
          </div>
        </form>
      </Modal>

      {/* Batch Modal */}
      <Modal open={batchModal} onClose={() => setBatchModal(false)} title={t.p2.catalog.addBatch} size="sm">
        <form onSubmit={addBatch} className="space-y-3">
          <Select
            required
            value={batchForm.courseId}
            onChange={(e) => setBatchForm({ ...batchForm, courseId: e.target.value })}
            className="min-h-[44px] w-full rounded-xl border border-[#CBD5E1] bg-white px-3 text-xs"
          >
            <option value="">{t.common.course}...</option>
            {allCourses.map((c) => (
              <option key={c.id} value={c.id}>{c.name.en}</option>
            ))}
          </Select>
          <Input required placeholder={t.p2.catalog.batchName} value={batchForm.name} onChange={(e) => setBatchForm({ ...batchForm, name: e.target.value })} />
          <Input required placeholder={t.common.academicYear} value={batchForm.academicYear} onChange={(e) => setBatchForm({ ...batchForm, academicYear: e.target.value })} />
          <div className="flex justify-end gap-2">
            <Button type="button" variant="outline" onClick={() => setBatchModal(false)}>{t.p2.cancel}</Button>
            <Button type="submit" variant="gold">{t.p2.create}</Button>
          </div>
        </form>
      </Modal>
    </div>
  );
}
