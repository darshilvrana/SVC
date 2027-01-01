"use client";

import React, { useState } from "react";
import {
  AlertCircle,
  CheckCircle2,
  ClipboardList,
  GraduationCap,
  ShieldCheck,
  Sparkles,
  User,
  Users,
  MapPin,
  School,
  Clock,
  Percent,
  Briefcase,
} from "lucide-react";
import { useI18n } from "@/components/providers/I18nProvider";
import { useToast } from "@/components/ui/ToastProvider";
import { sanitizePercentageInput } from "@/lib/utils";
import { Badge, Button, Card, Input, PageHeader } from "@/components/ui/primitives";
import { Select } from "@/components/ui/Select";

interface CourseOption {
  id: string;
  code: string;
  name: string;
  categoryName: string;
}

const INITIAL_FORM = {
  studentFullName: "",
  parentFullName: "",
  address: "",
  schoolName: "",
  schoolTime: "",
  courseId: "",
  lastExamPercentage: "",
  parentOccupation: "",
  website: "", // Honeypot
};

export function PublicAdmissionForm({ courses }: { courses: CourseOption[] }) {
  const { t } = useI18n();
  const { notify } = useToast();

  const [form, setForm] = useState(INITIAL_FORM);
  const [submitting, setSubmitting] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [applicationNo, setApplicationNo] = useState<string | null>(null);

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setErrorMsg(null);

    const pct = Number(form.lastExamPercentage);
    if (!Number.isFinite(pct) || pct < 0 || pct > 100) {
      setErrorMsg(t.admission.invalidPercentage);
      return;
    }

    if (!form.courseId) {
      setErrorMsg(`${t.admission.standardRequired} is required.`);
      return;
    }

    setSubmitting(true);
    try {
      const res = await fetch("/api/admissions", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          studentFullName: form.studentFullName.trim(),
          parentFullName: form.parentFullName.trim(),
          address: form.address.trim(),
          schoolName: form.schoolName.trim(),
          schoolTime: form.schoolTime.trim(),
          courseId: form.courseId,
          lastExamPercentage: pct,
          parentOccupation: form.parentOccupation.trim(),
          website: form.website,
        }),
      });
      const data = (await res.json().catch(() => ({}))) as {
        ok?: boolean;
        applicationNo?: string;
        error?: string;
      };
      if (!res.ok || !data.ok) {
        if (data.error === "duplicateError") {
          setErrorMsg(t.admission.duplicateError);
        } else if (data.error === "rateLimitedError") {
          setErrorMsg(t.admission.rateLimitedError);
        } else if (data.error === "invalidPercentage") {
          setErrorMsg(t.admission.invalidPercentage);
        } else {
          setErrorMsg(t.p2.actionFailed);
        }
        return;
      }

      setApplicationNo(data.applicationNo ?? "SVC-ADM");
      setForm(INITIAL_FORM);
      notify(t.admission.successTitle, "success");
    } catch {
      setErrorMsg(t.auth.errors.networkError);
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <section className="mx-auto max-w-4xl px-4 py-10 sm:px-6 sm:py-14 lg:px-8 space-y-6">
      <PageHeader
        title={t.admission.title}
        subtitle={t.admission.subtitle}
        badge={
          <Badge variant="gold">
            <ClipboardList className="h-3 w-3" aria-hidden="true" />
            <span>{t.brand.shortName}</span>
          </Badge>
        }
      />

      {/* Official SVC Slogan Banner */}
      <div className="relative overflow-hidden rounded-3xl border border-[#F4B400]/35 bg-svc-gradient-deep px-6 py-6 text-center text-white shadow-[0_16px_38px_-16px_rgba(11,27,91,0.48)] animate-svc-enter">
        <span
          className="pointer-events-none absolute inset-x-0 top-0 h-[2px] bg-gradient-to-r from-transparent via-[#F4B400]/80 to-transparent"
          aria-hidden="true"
        />
        <div
          className="svc-glow-gold pointer-events-none absolute -right-12 -top-12 h-44 w-44 rounded-full opacity-55"
          aria-hidden="true"
        />
        <div className="relative z-10 space-y-2.5">
          <div className="inline-flex items-center gap-1.5 rounded-full border border-[#F4B400]/40 bg-[#F4B400]/16 px-3.5 py-0.5 text-[11px] font-bold text-[#FDE68A]">
            <Sparkles className="h-3 w-3" aria-hidden="true" />
            <span>{t.brand.tagline}</span>
          </div>
          <p className="text-sm sm:text-base italic font-semibold text-[#FDE68A]">
            &ldquo;{t.brand.slogan}&rdquo;
          </p>
        </div>
      </div>

      {applicationNo ? (
        <Card accent="gold" className="p-8 sm:p-10 text-center space-y-5 animate-svc-scale">
          <div className="mx-auto flex h-16 w-16 items-center justify-center rounded-2xl bg-[#ECFDF5] text-[#059669] border border-[#A7F3D0] shadow-xs">
            <CheckCircle2 className="h-8 w-8" aria-hidden="true" />
          </div>
          <div className="space-y-2">
            <h2 className="text-xl font-extrabold text-[#0B1B5B]">
              {t.admission.successTitle}
            </h2>
            <p className="mx-auto max-w-md text-sm text-[#64748B]">
              {t.admission.successBody}
            </p>
          </div>
          <div className="mx-auto inline-flex flex-col items-center rounded-2xl border border-[#FDE68A] bg-[#FFFBEB] px-7 py-3.5 shadow-xs">
            <span className="text-[11px] font-bold uppercase tracking-wider text-[#92400E]">
              {t.admission.applicationNoLabel}
            </span>
            <span className="mt-1 font-mono text-lg font-black text-[#0B1B5B] svc-num">
              {applicationNo}
            </span>
          </div>
          <div className="pt-2">
            <Button variant="primary" onClick={() => setApplicationNo(null)}>
              {t.admission.submitAnother}
            </Button>
          </div>
        </Card>
      ) : (
        <Card accent="indigo" className="p-5 sm:p-8 space-y-6 shadow-[0_14px_34px_-16px_rgba(11,27,91,0.16)]">
          {errorMsg && (
            <div
              role="alert"
              className="flex items-center justify-center gap-2 rounded-xl border border-[#FECACA] bg-[#FEF2F2] px-4 py-3 text-center text-xs font-semibold text-[#991B1B]"
            >
              <AlertCircle className="h-4 w-4 shrink-0" aria-hidden="true" />
              <span>{errorMsg}</span>
            </div>
          )}

          <form onSubmit={handleSubmit} className="space-y-6">
            {/* Hidden honeypot against spam bots */}
            <input
              type="text"
              tabIndex={-1}
              autoComplete="off"
              value={form.website}
              onChange={(e) => setForm({ ...form, website: e.target.value })}
              className="hidden"
              aria-hidden="true"
            />

            {/* Visual Group 01 — Student & Family Details (Fields 1–3) */}
            <div className="space-y-4 rounded-2xl border border-[#E2E8F0]/90 bg-[#F8FAFC]/65 p-4 sm:p-5">
              <div className="flex items-center gap-2.5 border-b border-[#E2E8F0] pb-2.5">
                <span className="svc-num flex h-6 w-6 items-center justify-center rounded-lg bg-[#0B1B5B] text-[11px] font-black text-[#F4B400]">
                  01
                </span>
                <span className="text-xs font-extrabold uppercase tracking-wider text-[#0B1B5B]">
                  {t.admission.studentFullName}
                </span>
              </div>
              <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                {/* 1. Student's Full Name */}
                <div>
                  <label className="mb-1.5 flex items-center gap-1.5 text-xs font-bold text-[#0F172A]">
                    <User className="h-3.5 w-3.5 text-[#0B1B5B]" aria-hidden="true" />
                    <span>{t.admission.studentFullName} *</span>
                  </label>
                  <Input
                    required
                    minLength={2}
                    maxLength={120}
                    value={form.studentFullName}
                    onChange={(e) => setForm({ ...form, studentFullName: e.target.value })}
                  />
                </div>

                {/* 2. Father's / Mother's Full Name */}
                <div>
                  <label className="mb-1.5 flex items-center gap-1.5 text-xs font-bold text-[#0F172A]">
                    <Users className="h-3.5 w-3.5 text-[#0B1B5B]" aria-hidden="true" />
                    <span>{t.admission.parentFullName} *</span>
                  </label>
                  <Input
                    required
                    minLength={2}
                    maxLength={120}
                    value={form.parentFullName}
                    onChange={(e) => setForm({ ...form, parentFullName: e.target.value })}
                  />
                </div>

                {/* 3. Address */}
                <div className="sm:col-span-2">
                  <label className="mb-1.5 flex items-center gap-1.5 text-xs font-bold text-[#0F172A]">
                    <MapPin className="h-3.5 w-3.5 text-[#0B1B5B]" aria-hidden="true" />
                    <span>{t.admission.address} *</span>
                  </label>
                  <textarea
                    required
                    rows={2}
                    minLength={5}
                    maxLength={400}
                    value={form.address}
                    onChange={(e) => setForm({ ...form, address: e.target.value })}
                    className="w-full rounded-xl border border-[#CBD5E1] bg-white px-3.5 py-2.5 text-sm text-[#0F172A] outline-none transition-colors focus:border-[#0B1B5B] focus:ring-2 focus:ring-[#E0E7FF]"
                  />
                </div>
              </div>
            </div>

            {/* Visual Group 02 — School Information (Fields 4–5) */}
            <div className="space-y-4 rounded-2xl border border-[#E2E8F0]/90 bg-[#F8FAFC]/65 p-4 sm:p-5">
              <div className="flex items-center gap-2.5 border-b border-[#E2E8F0] pb-2.5">
                <span className="svc-num flex h-6 w-6 items-center justify-center rounded-lg bg-[#0B1B5B] text-[11px] font-black text-[#F4B400]">
                  02
                </span>
                <span className="text-xs font-extrabold uppercase tracking-wider text-[#0B1B5B]">
                  {t.admission.schoolName}
                </span>
              </div>
              <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                {/* 4. School Name */}
                <div>
                  <label className="mb-1.5 flex items-center gap-1.5 text-xs font-bold text-[#0F172A]">
                    <School className="h-3.5 w-3.5 text-[#0B1B5B]" aria-hidden="true" />
                    <span>{t.admission.schoolName} *</span>
                  </label>
                  <Input
                    required
                    minLength={2}
                    maxLength={160}
                    value={form.schoolName}
                    onChange={(e) => setForm({ ...form, schoolName: e.target.value })}
                  />
                </div>

                {/* 5. School Time */}
                <div>
                  <label className="mb-1.5 flex items-center gap-1.5 text-xs font-bold text-[#0F172A]">
                    <Clock className="h-3.5 w-3.5 text-[#0B1B5B]" aria-hidden="true" />
                    <span>{t.admission.schoolTime} *</span>
                  </label>
                  <Input
                    required
                    minLength={2}
                    maxLength={80}
                    placeholder="e.g., 7:30 AM – 12:30 PM"
                    value={form.schoolTime}
                    onChange={(e) => setForm({ ...form, schoolTime: e.target.value })}
                  />
                </div>
              </div>
            </div>

            {/* Visual Group 03 — Admission & Previous Result (Fields 6–8) */}
            <div className="space-y-4 rounded-2xl border border-[#E2E8F0]/90 bg-[#F8FAFC]/65 p-4 sm:p-5">
              <div className="flex items-center gap-2.5 border-b border-[#E2E8F0] pb-2.5">
                <span className="svc-num flex h-6 w-6 items-center justify-center rounded-lg bg-[#0B1B5B] text-[11px] font-black text-[#F4B400]">
                  03
                </span>
                <span className="text-xs font-extrabold uppercase tracking-wider text-[#0B1B5B]">
                  {t.admission.standardRequired}
                </span>
              </div>
              <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                {/* 6. Admission Required in Which Standard */}
                <div>
                  <label className="mb-1.5 flex items-center gap-1.5 text-xs font-bold text-[#0F172A]">
                    <GraduationCap className="h-3.5 w-3.5 text-[#0B1B5B]" aria-hidden="true" />
                    <span>{t.admission.standardRequired} *</span>
                  </label>
                  <Select
                    required
                    value={form.courseId}
                    onChange={(e) => setForm({ ...form, courseId: e.target.value })}
                  >
                    <option value="">{t.p2.selectOption}</option>
                    {courses.map((c) => (
                      <option key={c.id} value={c.id}>
                        {c.name} ({c.categoryName})
                      </option>
                    ))}
                  </Select>
                </div>

                {/* 7. Percentage Obtained in Last Examination */}
                <div>
                  <label className="mb-1.5 flex items-center gap-1.5 text-xs font-bold text-[#0F172A]">
                    <Percent className="h-3.5 w-3.5 text-[#0B1B5B]" aria-hidden="true" />
                    <span>{t.admission.lastExamPercentage} *</span>
                  </label>
                  <Input
                    type="text"
                    inputMode="decimal"
                    required
                    maxLength={6}
                    placeholder="0 – 100 (e.g., 85.50)"
                    value={form.lastExamPercentage}
                    onChange={(e) =>
                      setForm({ ...form, lastExamPercentage: sanitizePercentageInput(e.target.value) })
                    }
                  />
                </div>

                {/* 8. Father's / Mother's Occupation */}
                <div className="sm:col-span-2">
                  <label className="mb-1.5 flex items-center gap-1.5 text-xs font-bold text-[#0F172A]">
                    <Briefcase className="h-3.5 w-3.5 text-[#0B1B5B]" aria-hidden="true" />
                    <span>{t.admission.parentOccupation} *</span>
                  </label>
                  <Input
                    required
                    minLength={2}
                    maxLength={120}
                    value={form.parentOccupation}
                    onChange={(e) => setForm({ ...form, parentOccupation: e.target.value })}
                  />
                </div>
              </div>
            </div>

            <div className="flex flex-col items-center gap-3 pt-2">
              <Button
                type="submit"
                variant="gold"
                size="lg"
                loading={submitting}
                className="w-full sm:w-auto sm:min-w-[290px]"
              >
                {submitting ? t.admission.submitting : t.admission.submitButton}
              </Button>
              <p className="inline-flex items-center gap-1.5 text-center text-[11px] text-[#64748B]">
                <ShieldCheck className="h-3.5 w-3.5 shrink-0 text-[#0B1B5B]" aria-hidden="true" />
                <span>{t.admission.noLoginNote}</span>
              </p>
            </div>
          </form>
        </Card>
      )}
    </section>
  );
}
