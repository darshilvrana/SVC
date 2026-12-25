"use client";

import React, { useState } from "react";
import Link from "next/link";
import {
  Plus,
  Trash2,
  ChevronDown,
  KeyRound,
  Save,
  Copy,
  Check,
  Eye,
  EyeOff,
  UserCheck,
  Users,
  Phone,
  Mail,
  Briefcase,
  ShieldCheck,
} from "lucide-react";
import type { LinkedChildSummary } from "@/lib/db/stage3";
import { useI18n } from "@/components/providers/I18nProvider";
import { useToast } from "@/components/ui/ToastProvider";
import { getInitials } from "@/lib/utils";
import { BackPill, Badge, Button, Card, Input } from "@/components/ui/primitives";

interface StudentOpt {
  id: string;
  full_name: string;
  student_code: string;
}

export function AdminParentDetailView({
  parent: initialParent,
  students,
}: {
  parent: {
    id: string;
    username: string;
    fullName: string;
    status: string;
    phone: string | null;
    email: string | null;
    relationLabel: string | null;
    occupation: string | null;
    links: LinkedChildSummary[];
  };
  students: StudentOpt[];
}) {
  const { t } = useI18n();
  const { notify } = useToast();

  const [parent, setParent] = useState(initialParent);
  const [links, setLinks] = useState<LinkedChildSummary[]>(initialParent.links);
  const [studentUserId, setStudentUserId] = useState(students[0]?.id ?? "");
  const [relationship, setRelationship] = useState<"FATHER" | "MOTHER" | "GUARDIAN" | "OTHER">(
    "GUARDIAN"
  );
  const [linking, setLinking] = useState(false);

  // Profile Edit State
  const [profileForm, setProfileForm] = useState({
    fullName: initialParent.fullName,
    phone: initialParent.phone ?? "",
    email: initialParent.email ?? "",
    relationLabel: initialParent.relationLabel ?? "",
    occupation: initialParent.occupation ?? "",
    status: (initialParent.status as "ACTIVE" | "INACTIVE" | "ARCHIVED") || "ACTIVE",
  });
  const [savingProfile, setSavingProfile] = useState(false);

  // Password Reset State
  const [newPassword, setNewPassword] = useState("");
  const [showNewPassword, setShowNewPassword] = useState(false);
  const [resetting, setResetting] = useState(false);
  const [revealedPassword, setRevealedPassword] = useState<string | null>(null);
  const [copiedPwd, setCopiedPwd] = useState(false);

  async function handleLink(e: React.FormEvent) {
    e.preventDefault();
    if (!studentUserId) return;
    setLinking(true);
    try {
      const res = await fetch(`/api/admin/parents/${parent.id}/links`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ studentUserId, relationship, isVerified: true }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        notify(data.error || t.p2.actionFailed, "error");
        return;
      }
      setLinks(data.links);
      notify(t.common.success, "success");
    } catch {
      notify(t.p2.actionFailed, "error");
    } finally {
      setLinking(false);
    }
  }

  async function handleUnlink(linkId: string) {
    const res = await fetch(`/api/admin/parents/${parent.id}/links/${linkId}`, {
      method: "DELETE",
    });
    if (res.ok) {
      setLinks((prev) => prev.filter((l) => l.linkId !== linkId));
      notify(t.common.success, "success");
    } else {
      notify(t.p2.actionFailed, "error");
    }
  }

  async function handleSaveProfile(e: React.FormEvent) {
    e.preventDefault();
    setSavingProfile(true);
    try {
      const res = await fetch(`/api/admin/parents/${parent.id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(profileForm),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok || !data.parent) {
        notify(data.error || t.p2.actionFailed, "error");
        return;
      }
      setParent((prev) => ({ ...prev, ...data.parent }));
      notify(t.p2.updatedSuccess, "success");
    } catch {
      notify(t.p2.actionFailed, "error");
    } finally {
      setSavingProfile(false);
    }
  }

  async function handleResetPassword(e: React.FormEvent) {
    e.preventDefault();
    if (newPassword.trim() && newPassword.trim().length < 8) {
      notify("New password must be at least 8 characters (or leave blank to auto-generate).", "error");
      return;
    }

    setResetting(true);
    setRevealedPassword(null);
    try {
      const res = await fetch(`/api/admin/parents/${parent.id}/reset-password`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          newPassword: newPassword.trim() || undefined,
        }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok || !data.temporaryPassword) {
        notify(data.error || t.p2.actionFailed, "error");
        return;
      }
      setRevealedPassword(data.temporaryPassword);
      setNewPassword("");
      setShowNewPassword(false);
      notify("Password updated and existing sessions revoked.", "success");
    } catch {
      notify(t.p2.actionFailed, "error");
    } finally {
      setResetting(false);
    }
  }

  return (
    <div className="space-y-6">
      <BackPill href="/admin/parents" label={t.stage3.parents.backToParents} />

      {/* Royal Indigo Profile Hero */}
      <div className="relative overflow-hidden rounded-3xl bg-svc-gradient px-5 py-6 text-white shadow-[0_14px_34px_-12px_rgba(11,27,91,0.4)] sm:px-7">
        <div
          className="svc-dot-pattern pointer-events-none absolute inset-0 opacity-30"
          aria-hidden="true"
        />
        <div className="relative z-10 flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
          <div className="flex items-center gap-4 min-w-0">
            <span className="flex h-14 w-14 shrink-0 items-center justify-center rounded-2xl border border-[#F4B400]/50 bg-white/10 text-lg font-extrabold text-[#F4B400] shadow-inner">
              {getInitials(parent.fullName)}
            </span>
            <div className="min-w-0">
              <div className="flex flex-wrap items-center gap-2">
                <h1 className="truncate text-xl font-extrabold sm:text-2xl">{parent.fullName}</h1>
                <Badge variant={parent.status === "ACTIVE" ? "success" : "neutral"}>
                  {parent.status}
                </Badge>
              </div>
              <p className="mt-1 font-mono text-xs text-[#E0E7FF]">
                {parent.username}
                {parent.relationLabel ? ` • ${parent.relationLabel}` : ""}
              </p>
              <div className="mt-2 flex flex-wrap items-center gap-3 text-xs text-[#CBD5E1]">
                {parent.phone && (
                  <span className="inline-flex items-center gap-1">
                    <Phone className="h-3.5 w-3.5 text-[#FDE68A]" aria-hidden="true" />
                    {parent.phone}
                  </span>
                )}
                {parent.email && (
                  <span className="inline-flex items-center gap-1">
                    <Mail className="h-3.5 w-3.5 text-[#FDE68A]" aria-hidden="true" />
                    {parent.email}
                  </span>
                )}
                {parent.occupation && (
                  <span className="inline-flex items-center gap-1">
                    <Briefcase className="h-3.5 w-3.5 text-[#FDE68A]" aria-hidden="true" />
                    {parent.occupation}
                  </span>
                )}
              </div>
            </div>
          </div>

          <div className="inline-flex items-center gap-2 self-start rounded-2xl border border-white/15 bg-white/10 px-4 py-2.5 sm:self-center">
            <Users className="h-4 w-4 text-[#F4B400]" aria-hidden="true" />
            <div className="leading-tight">
              <p className="text-[10px] font-semibold uppercase tracking-wide text-[#CBD5E1]">
                Linked Children
              </p>
              <p className="text-base font-extrabold text-white tabular-nums">{links.length}</p>
            </div>
          </div>
        </div>
      </div>

      {/* Linked Children Card */}
      <Card accent="gold" className="p-5 sm:p-6 space-y-5">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2.5">
            <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-[#FEF3C7] text-[#B45309]">
              <UserCheck className="h-4 w-4" aria-hidden="true" />
            </span>
            <div>
              <h2 className="text-base font-extrabold text-[#0B1B5B]">
                {t.stage3.parents.linkedChildren}
              </h2>
              <p className="text-xs text-[#64748B]">
                Verified links grant read-only access to the student&apos;s attendance, exams, and fees.
              </p>
            </div>
          </div>
        </div>

        {students.length > 0 && (
          <form
            onSubmit={handleLink}
            className="grid grid-cols-1 gap-3 rounded-2xl border border-[#E2E8F0] bg-[#F8FAFC] p-4 sm:grid-cols-3 sm:items-end"
          >
            <div>
              <label className="mb-1.5 block text-xs font-semibold text-[#334155]">Student</label>
              <div className="relative">
                <select
                  value={studentUserId}
                  onChange={(e) => setStudentUserId(e.target.value)}
                  className="h-[44px] w-full appearance-none rounded-xl border border-[#CBD5E1] bg-white pl-3.5 pr-9 text-xs font-semibold text-[#0F172A] transition-colors hover:border-[#0B1B5B]/40 svc-focus"
                >
                  {students.map((s) => (
                    <option key={s.id} value={s.id}>
                      {s.full_name} ({s.student_code})
                    </option>
                  ))}
                </select>
                <ChevronDown
                  className="pointer-events-none absolute right-3 top-1/2 h-4 w-4 -translate-y-1/2 text-[#64748B]"
                  aria-hidden="true"
                />
              </div>
            </div>

            <div>
              <label className="mb-1.5 block text-xs font-semibold text-[#334155]">
                {t.stage3.parents.relationLabel}
              </label>
              <div className="relative">
                <select
                  value={relationship}
                  onChange={(e) => setRelationship(e.target.value as typeof relationship)}
                  className="h-[44px] w-full appearance-none rounded-xl border border-[#CBD5E1] bg-white pl-3.5 pr-9 text-xs font-semibold text-[#0F172A] transition-colors hover:border-[#0B1B5B]/40 svc-focus"
                >
                  <option value="FATHER">Father</option>
                  <option value="MOTHER">Mother</option>
                  <option value="GUARDIAN">Guardian</option>
                  <option value="OTHER">Other</option>
                </select>
                <ChevronDown
                  className="pointer-events-none absolute right-3 top-1/2 h-4 w-4 -translate-y-1/2 text-[#64748B]"
                  aria-hidden="true"
                />
              </div>
            </div>

            <Button type="submit" variant="gold" loading={linking} className="h-[44px] w-full">
              <Plus className="h-4 w-4" aria-hidden="true" />
              <span>{t.stage3.parents.linkStudent}</span>
            </Button>
          </form>
        )}

        {links.length === 0 ? (
          <div className="rounded-2xl border border-dashed border-[#CBD5E1] bg-[#F8FAFC]/70 px-5 py-7 text-center text-xs text-[#64748B]">
            {t.stage3.parents.noLinks}
          </div>
        ) : (
          <ul className="divide-y divide-[#E2E8F0] rounded-2xl border border-[#E2E8F0] overflow-hidden">
            {links.map((l) => (
              <li
                key={l.linkId}
                className="flex flex-wrap items-center justify-between gap-3 bg-white px-4 py-3.5 hover:bg-[#F8FAFC] transition-colors"
              >
                <div className="flex items-center gap-3 min-w-0">
                  <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-[#E0E7FF] text-xs font-bold text-[#0B1B5B]">
                    {getInitials(l.fullName)}
                  </span>
                  <div className="min-w-0">
                    <Link
                      href={`/admin/students/${l.studentUserId}`}
                      className="truncate text-sm font-bold text-[#0B1B5B] hover:underline"
                    >
                      {l.fullName}
                    </Link>
                    <div className="mt-1 flex flex-wrap gap-1.5">
                      <Badge variant="indigo">{l.studentCode}</Badge>
                      <Badge variant="gold">{l.relationship}</Badge>
                      <Badge variant={l.isVerified ? "success" : "warning"}>
                        {l.isVerified ? "VERIFIED" : "PENDING"}
                      </Badge>
                    </div>
                  </div>
                </div>
                <Button
                  variant="outline"
                  size="sm"
                  onClick={() => void handleUnlink(l.linkId)}
                  aria-label={`Unlink ${l.fullName}`}
                  className="hover:border-[#FCA5A5] hover:bg-[#FEF2F2]"
                >
                  <Trash2 className="h-3.5 w-3.5 text-[#DC2626]" aria-hidden="true" />
                  <span className="text-[#DC2626]">Unlink</span>
                </Button>
              </li>
            ))}
          </ul>
        )}
      </Card>

      {/* Two-Column Account Controls: Profile Edit & Password Reset */}
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
        {/* Profile & Status Card */}
        <Card accent="indigo" className="p-5 sm:p-6 space-y-4">
          <div className="flex items-center gap-2.5">
            <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-[#E0E7FF] text-[#0B1B5B]">
              <ShieldCheck className="h-4 w-4" aria-hidden="true" />
            </span>
            <div>
              <h2 className="text-base font-extrabold text-[#0B1B5B]">Profile & Account Status</h2>
              <p className="text-xs text-[#64748B]">Update contact info or deactivate access.</p>
            </div>
          </div>

          <form onSubmit={handleSaveProfile} className="space-y-3.5">
            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
              <div className="sm:col-span-2">
                <label className="mb-1.5 block text-xs font-semibold text-[#334155]">
                  {t.common.name} *
                </label>
                <Input
                  required
                  value={profileForm.fullName}
                  onChange={(e) => setProfileForm({ ...profileForm, fullName: e.target.value })}
                />
              </div>
              <div>
                <label className="mb-1.5 block text-xs font-semibold text-[#334155]">Phone</label>
                <Input
                  type="tel"
                  value={profileForm.phone}
                  onChange={(e) => setProfileForm({ ...profileForm, phone: e.target.value })}
                />
              </div>
              <div>
                <label className="mb-1.5 block text-xs font-semibold text-[#334155]">Email</label>
                <Input
                  type="email"
                  value={profileForm.email}
                  onChange={(e) => setProfileForm({ ...profileForm, email: e.target.value })}
                />
              </div>
              <div>
                <label className="mb-1.5 block text-xs font-semibold text-[#334155]">
                  {t.stage3.parents.relationLabel}
                </label>
                <Input
                  value={profileForm.relationLabel}
                  onChange={(e) =>
                    setProfileForm({ ...profileForm, relationLabel: e.target.value })
                  }
                />
              </div>
              <div>
                <label className="mb-1.5 block text-xs font-semibold text-[#334155]">
                  {t.stage3.parents.occupation}
                </label>
                <Input
                  value={profileForm.occupation}
                  onChange={(e) => setProfileForm({ ...profileForm, occupation: e.target.value })}
                />
              </div>
              <div className="sm:col-span-2">
                <label className="mb-1.5 block text-xs font-semibold text-[#334155]">
                  Account Status
                </label>
                <div className="relative">
                  <select
                    value={profileForm.status}
                    onChange={(e) =>
                      setProfileForm({
                        ...profileForm,
                        status: e.target.value as "ACTIVE" | "INACTIVE" | "ARCHIVED",
                      })
                    }
                    className="h-[44px] w-full appearance-none rounded-xl border border-[#CBD5E1] bg-white pl-3.5 pr-9 text-sm font-semibold text-[#0F172A] transition-colors hover:border-[#0B1B5B]/40 svc-focus"
                  >
                    <option value="ACTIVE">ACTIVE</option>
                    <option value="INACTIVE">INACTIVE (blocks login)</option>
                    <option value="ARCHIVED">ARCHIVED (blocks login)</option>
                  </select>
                  <ChevronDown
                    className="pointer-events-none absolute right-3 top-1/2 h-4 w-4 -translate-y-1/2 text-[#64748B]"
                    aria-hidden="true"
                  />
                </div>
              </div>
            </div>

            <div className="flex justify-end pt-1">
              <Button type="submit" variant="primary" loading={savingProfile}>
                <Save className="h-4 w-4" aria-hidden="true" />
                <span>{t.p2.save}</span>
              </Button>
            </div>
          </form>
        </Card>

        {/* Password Reset Card */}
        <Card className="p-5 sm:p-6 space-y-4 border-t-2 border-t-[#8B5CF6]">
          <div className="flex items-center gap-2.5">
            <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-[#EDE9FE] text-[#6D28D9]">
              <KeyRound className="h-4 w-4" aria-hidden="true" />
            </span>
            <div>
              <h2 className="text-base font-extrabold text-[#0B1B5B]">Password & Security</h2>
              <p className="text-xs text-[#64748B]">
                Set a new password or auto-generate one. Active sessions are signed out immediately.
              </p>
            </div>
          </div>

          <form onSubmit={handleResetPassword} className="space-y-4">
            <div>
              <label className="mb-1.5 block text-xs font-semibold text-[#334155]">
                New Password (Optional)
              </label>
              <div className="relative">
                <Input
                  type={showNewPassword ? "text" : "password"}
                  autoComplete="new-password"
                  placeholder="Leave blank to auto-generate securely"
                  value={newPassword}
                  onChange={(e) => setNewPassword(e.target.value)}
                  className="pr-10"
                />
                <button
                  type="button"
                  onClick={() => setShowNewPassword((prev) => !prev)}
                  aria-label={showNewPassword ? "Hide password" : "Show password"}
                  className="absolute right-2 top-1/2 -translate-y-1/2 flex h-8 w-8 items-center justify-center rounded-lg text-[#64748B] hover:bg-[#E0E7FF]/60 hover:text-[#0B1B5B] svc-focus"
                >
                  {showNewPassword ? (
                    <EyeOff className="h-4 w-4" aria-hidden="true" />
                  ) : (
                    <Eye className="h-4 w-4" aria-hidden="true" />
                  )}
                </button>
              </div>
              <p className="mt-1 text-[11px] text-[#64748B]">
                Minimum 8 characters if typing manually. Passwords are stored hashed with scrypt.
              </p>
            </div>

            {revealedPassword && (
              <div className="rounded-2xl border border-[#F4B400]/50 bg-[#FFFBEB] p-4 space-y-2">
                <p className="text-[11px] font-bold uppercase tracking-wide text-[#92400E]">
                  One-Time Temporary Password
                </p>
                <div className="flex items-center justify-between gap-2">
                  <span className="font-mono text-sm font-extrabold text-[#0B1B5B]">
                    {revealedPassword}
                  </span>
                  <Button
                    type="button"
                    size="sm"
                    variant="outline"
                    onClick={async () => {
                      await navigator.clipboard.writeText(
                        `Username: ${parent.username}\nPassword: ${revealedPassword}`
                      );
                      setCopiedPwd(true);
                      window.setTimeout(() => setCopiedPwd(false), 1800);
                    }}
                  >
                    {copiedPwd ? <Check className="h-3.5 w-3.5" /> : <Copy className="h-3.5 w-3.5" />}
                    <span>{copiedPwd ? t.common.copied : t.common.copy}</span>
                  </Button>
                </div>
              </div>
            )}

            <Button type="submit" variant="gold" loading={resetting} className="w-full">
              <KeyRound className="h-4 w-4" aria-hidden="true" />
              <span>
                {newPassword.trim() ? "Set Custom Password" : "Generate Temporary Password"}
              </span>
            </Button>
          </form>
        </Card>
      </div>
    </div>
  );
}
