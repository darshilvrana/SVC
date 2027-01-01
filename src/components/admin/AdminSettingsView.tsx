"use client";

import React, { useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  Globe,
  ShieldCheck,
  Building2,
  UserCog,
  Crown,
  Laptop,
  LogOut,
  Eye,
  EyeOff,
  Wallet,
  Bell,
  ArrowRight,
  Lock,
  Mail,
  Phone,
  AtSign,
} from "lucide-react";
import type { UserRole } from "@/lib/types";
import { useI18n } from "@/components/providers/I18nProvider";
import { formatDate, getInitials, sanitizePhoneDigits } from "@/lib/utils";
import { LanguageSelector } from "@/components/brand/LanguageSelector";
import { PasswordChangeForm } from "@/components/auth/PasswordChangeForm";
import {
  OwnerManageAdminsCard,
  type ManagedAdminItem,
} from "@/components/admin/OwnerManageAdminsCard";
import { PortalHero } from "@/components/shared/PortalHero";
import { useToast } from "@/components/ui/ToastProvider";
import { Badge, Button, Card, EmptyState, Input, PageHeader } from "@/components/ui/primitives";

interface AuditItem {
  id: string;
  action: string;
  entity_type: string;
  entity_id: string | null;
  created_at: string;
  actor_name: string | null;
}

interface AdminAccountUser {
  id: string;
  username: string;
  fullName: string;
  role: UserRole;
  phone: string | null;
  email: string | null;
}

export function AdminSettingsView({
  user,
  activeSessionsCount: initialSessionCount,
  managedAdmins = [],
  recentLogs,
}: {
  user: AdminAccountUser;
  activeSessionsCount: number;
  managedAdmins?: ManagedAdminItem[];
  recentLogs: AuditItem[];
}) {
  const { t, locale } = useI18n();
  const router = useRouter();
  const { notify } = useToast();

  const isOwner = user.role === "OWNER";

  const [fullName, setFullName] = useState(user.fullName);
  const [username, setUsername] = useState(user.username);
  const [phone, setPhone] = useState(user.phone ?? "");
  const [email, setEmail] = useState(user.email ?? "");
  const [currentPassword, setCurrentPassword] = useState("");
  const [showCurrentPassword, setShowCurrentPassword] = useState(false);
  const [savingProfile, setSavingProfile] = useState(false);
  const [profileError, setProfileError] = useState<string | null>(null);

  const [sessionCount, setSessionCount] = useState(initialSessionCount);
  const [revokingSessions, setRevokingSessions] = useState(false);

  const normalizedUsername = username.trim().toLowerCase();
  const usernameChanged = normalizedUsername !== user.username.toLowerCase();

  async function handleSaveProfile(e: React.FormEvent) {
    e.preventDefault();
    setProfileError(null);

    if (fullName.trim().length < 2) {
      setProfileError("Full name must be at least 2 characters.");
      return;
    }
    if (!/^[a-z0-9._-]{3,40}$/.test(normalizedUsername)) {
      setProfileError(
        "Username must be 3–40 characters using lowercase letters, numbers, dots, hyphens, or underscores."
      );
      return;
    }
    if (usernameChanged && !currentPassword) {
      setProfileError("Please enter your current password to confirm the username change.");
      return;
    }

    setSavingProfile(true);
    try {
      const res = await fetch("/api/admin/account", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          fullName: fullName.trim(),
          username: normalizedUsername,
          phone: phone.trim(),
          email: email.trim(),
          currentPassword: usernameChanged ? currentPassword : undefined,
        }),
      });
      const data = (await res.json().catch(() => ({}))) as { ok?: boolean; error?: string };

      if (!res.ok || !data.ok) {
        setProfileError(data.error ?? "Unable to update account settings.");
        return;
      }

      setCurrentPassword("");
      setUsername(normalizedUsername);
      notify(
        usernameChanged
          ? "Username and profile updated successfully."
          : "Profile updated successfully.",
        "success"
      );
      router.refresh();
    } catch {
      setProfileError(t.auth.errors.networkError);
    } finally {
      setSavingProfile(false);
    }
  }

  async function handleRevokeOtherSessions() {
    if (revokingSessions) return;
    setRevokingSessions(true);
    try {
      const res = await fetch("/api/admin/account/revoke-sessions", { method: "POST" });
      const data = (await res.json().catch(() => ({}))) as {
        ok?: boolean;
        revokedCount?: number;
        error?: string;
      };
      if (!res.ok || !data.ok) {
        notify(data.error ?? "Unable to revoke other sessions.", "error");
        return;
      }
      setSessionCount(1);
      notify(
        data.revokedCount && data.revokedCount > 0
          ? `Signed out of ${data.revokedCount} other device(s).`
          : "No other active devices were signed in.",
        "success"
      );
      router.refresh();
    } catch {
      notify(t.auth.errors.networkError, "error");
    } finally {
      setRevokingSessions(false);
    }
  }

  const quickShortcuts = [
    { href: "/admin/website", label: t.pub.nav.websiteAdmin, icon: Globe, tone: "bg-[#E0E7FF] text-[#0B1B5B]" },
    { href: "/admin/fee-structures", label: t.phase5c.feeStructuresNav, icon: Wallet, tone: "bg-[#FEF3C7] text-[#B45309]" },
    { href: "/admin/audit", label: t.phase5c.auditNav, icon: ShieldCheck, tone: "bg-[#EDE9FE] text-[#6D28D9]" },
    { href: "/notifications", label: t.phase5c.notificationsNav, icon: Bell, tone: "bg-[#ECFDF5] text-[#047857]" },
  ];

  return (
    <div className="space-y-6">
      <PageHeader
        title={t.admin.settingsTitle}
        subtitle={t.admin.settingsSubtitle}
        action={
          <Link
            href="/admin/profile"
            className="inline-flex min-h-[40px] items-center gap-2 rounded-full border border-[#E2E8F0] bg-white px-4 py-1.5 text-xs font-bold text-[#0B1B5B] shadow-xs transition-all hover:border-[#0B1B5B]/30 hover:bg-[#F8FAFC] svc-focus"
          >
            <UserCog className="h-3.5 w-3.5 text-[#0B1B5B]" aria-hidden="true" />
            <span>{t.nav.student.profile}</span>
            <ArrowRight className="h-3.5 w-3.5 text-[#64748B]" aria-hidden="true" />
          </Link>
        }
      />

      {/* Account Overview Hero */}
      <PortalHero
        accent={isOwner ? "owner" : "admin"}
        eyebrow={
          <>
            {isOwner ? (
              <Crown className="h-3 w-3 text-[#F4B400]" aria-hidden="true" />
            ) : (
              <ShieldCheck className="h-3 w-3 text-[#F4B400]" aria-hidden="true" />
            )}
            <span>{isOwner ? "Owner Account" : "Administrator Account"}</span>
          </>
        }
        title={user.fullName}
        subtitle={`@${user.username} • ${t.brand.name}`}
        avatar={
          <div className="flex h-16 w-16 items-center justify-center rounded-2xl border-2 border-[#F4B400]/80 bg-gradient-to-br from-white/18 to-white/6 text-xl font-extrabold text-[#FDE68A] shadow-[0_0_28px_-6px_rgba(244,180,0,0.45)] ring-4 ring-[#F4B400]/12">
            {getInitials(user.fullName)}
          </div>
        }
        actions={
          <div className="grid grid-cols-2 gap-2.5 sm:gap-3 w-full max-w-xs sm:max-w-sm">
            <div className="rounded-2xl border border-white/15 bg-white/10 px-4 py-2.5 text-center">
              <span className="block text-[10px] font-bold uppercase tracking-[0.12em] text-[#FDE68A]">
                Role
              </span>
              <span className="mt-0.5 block text-xs sm:text-sm font-bold text-white">
                {user.role}
              </span>
            </div>
            <div className="rounded-2xl border border-white/15 bg-white/10 px-4 py-2.5 text-center">
              <span className="block text-[10px] font-bold uppercase tracking-[0.12em] text-[#FDE68A]">
                Active Sessions
              </span>
              <span className="mt-0.5 block text-xs sm:text-sm font-bold text-white svc-num">
                {sessionCount}
              </span>
            </div>
          </div>
        }
      />

      {/* Profile & Username Management */}
      <Card accent="gold">
        <div className="mb-5 flex flex-col items-center gap-2 text-center">
          <div className="flex items-center gap-2">
            <span className="svc-num flex h-6 w-6 items-center justify-center rounded-lg bg-[#0B1B5B] text-[10.5px] font-black text-[#F4B400]">
              01
            </span>
            <div className="flex h-10 w-10 items-center justify-center rounded-2xl border border-[#FDE68A] bg-gradient-to-br from-[#FEF3C7] to-white text-[#B45309] shadow-xs">
              <UserCog className="h-5 w-5" aria-hidden="true" />
            </div>
          </div>
          <div>
            <h2 className="text-lg font-extrabold tracking-tight text-[#0B1B5B]">
              Account Profile & Username
            </h2>
            <p className="mt-0.5 max-w-lg text-xs text-[#64748B]">
              Update your display name, login username, phone, or email. Changing your username requires password confirmation.
            </p>
          </div>
          <span
            className="h-0.5 w-10 rounded-full bg-gradient-to-r from-[#0B1B5B] via-[#F4B400] to-[#8B5CF6]"
            aria-hidden="true"
          />
        </div>

        {profileError && (
          <div
            role="alert"
            className="mx-auto mb-4 max-w-xl rounded-xl border border-[#FECACA] bg-[#FEF2F2] px-4 py-3 text-center text-xs font-medium text-[#991B1B]"
          >
            {profileError}
          </div>
        )}

        <form onSubmit={handleSaveProfile} className="mx-auto max-w-xl space-y-4">
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <div>
              <label className="mb-1.5 block text-xs font-semibold text-[#0F172A]">
                Full Name
              </label>
              <Input
                value={fullName}
                onChange={(e) => setFullName(e.target.value)}
                placeholder="SVC Administrator"
                maxLength={120}
              />
            </div>

            <div>
              <label className="mb-1.5 block text-xs font-semibold text-[#0F172A]">
                Login Username
              </label>
              <div className="relative">
                <AtSign
                  className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-[#64748B]"
                  aria-hidden="true"
                />
                <Input
                  value={username}
                  onChange={(e) => setUsername(e.target.value)}
                  autoCapitalize="none"
                  spellCheck={false}
                  placeholder="admin"
                  maxLength={40}
                  className="pl-9"
                />
              </div>
              <p className="mt-1 text-[11px] text-[#64748B]">
                Lowercase letters, numbers, dot, hyphen, or underscore.
              </p>
            </div>

            <div>
              <label className="mb-1.5 block text-xs font-semibold text-[#0F172A]">
                Phone Number (Optional)
              </label>
              <div className="relative">
                <Phone
                  className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-[#64748B]"
                  aria-hidden="true"
                />
                <Input
                  type="tel"
                  inputMode="numeric"
                  pattern="[0-9]*"
                  value={phone}
                  onChange={(e) => setPhone(sanitizePhoneDigits(e.target.value))}
                  placeholder="10-digit mobile number"
                  maxLength={10}
                  className="pl-9"
                />
              </div>
            </div>

            <div>
              <label className="mb-1.5 block text-xs font-semibold text-[#0F172A]">
                Email Address (Optional)
              </label>
              <div className="relative">
                <Mail
                  className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-[#64748B]"
                  aria-hidden="true"
                />
                <Input
                  type="email"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder="admin@example.com"
                  maxLength={120}
                  className="pl-9"
                />
              </div>
            </div>
          </div>

          {usernameChanged && (
            <div className="rounded-2xl border border-[#FDE68A] bg-[#FFFBEB] p-4 space-y-2">
              <div className="flex items-center justify-center gap-1.5 text-xs font-bold text-[#92400E]">
                <Lock className="h-3.5 w-3.5" aria-hidden="true" />
                <span>Confirm Username Change</span>
              </div>
              <p className="text-center text-[11px] text-[#78350F]">
                You are changing your username from <strong>@{user.username}</strong> to{" "}
                <strong>@{normalizedUsername}</strong>. Enter your current password to confirm.
              </p>
              <div className="relative mx-auto max-w-sm">
                <Input
                  type={showCurrentPassword ? "text" : "password"}
                  value={currentPassword}
                  onChange={(e) => setCurrentPassword(e.target.value)}
                  autoComplete="current-password"
                  placeholder="Enter current password"
                  className="pr-11 bg-white"
                />
                <button
                  type="button"
                  onClick={() => setShowCurrentPassword((p) => !p)}
                  aria-label={showCurrentPassword ? t.auth.hidePassword : t.auth.showPassword}
                  className="absolute right-1.5 top-1/2 -translate-y-1/2 flex h-8 w-8 items-center justify-center rounded-lg text-[#64748B] hover:bg-[#FEF3C7] hover:text-[#92400E] svc-focus"
                >
                  {showCurrentPassword ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                </button>
              </div>
            </div>
          )}

          <div className="pt-1 flex justify-center">
            <Button
              type="submit"
              variant="gold"
              loading={savingProfile}
              className="w-full sm:w-auto sm:min-w-[220px]"
            >
              {savingProfile ? t.common.saving : "Save Profile Changes"}
            </Button>
          </div>
        </form>
      </Card>

      {/* Owner-Only: Manage Admin Accounts */}
      {isOwner && <OwnerManageAdminsCard admins={managedAdmins} />}

      {/* Security & Preferences Grid */}
      <div className="grid grid-cols-1 gap-5 lg:grid-cols-2">
        {/* Language Preference */}
        <Card className="flex flex-col items-center justify-between gap-4 text-center">
          <div className="flex flex-col items-center gap-2">
            <div className="flex h-11 w-11 items-center justify-center rounded-2xl border border-[#C7D2FE] bg-gradient-to-br from-[#E0E7FF] to-white text-[#0B1B5B] shadow-xs">
              <Globe className="h-5 w-5" aria-hidden="true" />
            </div>
            <h2 className="text-lg font-extrabold tracking-tight text-[#0B1B5B]">
              {t.languages.label}
            </h2>
            <p className="text-xs text-[#64748B]">English • ગુજરાતી • हिन्दी</p>
          </div>
          <LanguageSelector variant="pill" />
        </Card>

        {/* Active Sessions & Device Security */}
        <Card className="flex flex-col items-center justify-between gap-4 text-center">
          <div className="flex flex-col items-center gap-2">
            <div className="flex h-11 w-11 items-center justify-center rounded-2xl border border-[#DDD6FE] bg-gradient-to-br from-[#EDE9FE] to-white text-[#6D28D9] shadow-xs">
              <Laptop className="h-5 w-5" aria-hidden="true" />
            </div>
            <h2 className="text-lg font-extrabold tracking-tight text-[#0B1B5B]">
              Active Sessions
            </h2>
            <p className="max-w-xs text-xs text-[#64748B]">
              Currently signed in on{" "}
              <strong className="text-[#0B1B5B] tabular-nums">{sessionCount}</strong>{" "}
              {sessionCount === 1 ? "device" : "devices"}. Revoke all other sessions if you suspect unauthorized access.
            </p>
          </div>
          <Button
            type="button"
            variant="outline"
            loading={revokingSessions}
            disabled={sessionCount <= 1}
            onClick={handleRevokeOtherSessions}
            className="w-full sm:w-auto"
          >
            <LogOut className="h-4 w-4 text-[#DC2626]" aria-hidden="true" />
            <span>
              {sessionCount <= 1 ? "Only This Device Active" : "Sign Out Other Devices"}
            </span>
          </Button>
        </Card>
      </div>

      {/* Password Change */}
      <PasswordChangeForm />

      {/* Institute Identity & Quick Links */}
      <Card accent="purple">
        <div className="flex flex-col items-center gap-4 text-center">
          <div className="flex h-12 w-12 items-center justify-center rounded-2xl bg-[#0B1B5B] text-[#F4B400] shadow-sm">
            <Building2 className="h-6 w-6" aria-hidden="true" />
          </div>
          <div>
            <h2 className="text-lg font-extrabold tracking-tight text-[#0B1B5B]">
              {t.admin.instituteInfo}
            </h2>
            <p className="mt-1 text-sm font-bold text-[#0F172A]">{t.brand.name}</p>
            <p className="text-xs font-medium text-[#64748B]">
              {t.brand.shortName} • {t.brand.tagline}
            </p>
          </div>

          <div className="grid w-full max-w-3xl grid-cols-2 gap-2.5 pt-2 sm:grid-cols-4">
            {quickShortcuts.map((item) => {
              const Icon = item.icon;
              return (
                <Link
                  key={item.href}
                  href={item.href}
                  className="group flex flex-col items-center justify-center gap-2 rounded-2xl border border-[#E2E8F0] bg-[#F8FAFC] p-3.5 text-center transition-all hover:-translate-y-0.5 hover:border-[#0B1B5B]/30 hover:bg-white hover:shadow-md svc-focus"
                >
                  <span
                    className={`flex h-9 w-9 items-center justify-center rounded-xl transition-transform group-hover:scale-105 ${item.tone}`}
                  >
                    <Icon className="h-4 w-4" aria-hidden="true" />
                  </span>
                  <span className="flex items-center gap-1 text-[11px] font-bold text-[#0F172A]">
                    <span>{item.label}</span>
                    <ArrowRight className="h-3 w-3 opacity-0 transition-opacity group-hover:opacity-100" aria-hidden="true" />
                  </span>
                </Link>
              );
            })}
          </div>
        </div>
      </Card>

      {/* Recent Audit Activity */}
      <Card>
        <div className="mb-5 flex flex-col items-center gap-2 text-center">
          <div className="flex h-11 w-11 items-center justify-center rounded-2xl border border-[#C7D2FE] bg-gradient-to-br from-[#E0E7FF] to-white text-[#0B1B5B] shadow-xs">
            <ShieldCheck className="h-5 w-5" aria-hidden="true" />
          </div>
          <div>
            <h2 className="text-lg font-extrabold tracking-tight text-[#0B1B5B]">
              {t.admin.recentActivity}
            </h2>
            <p className="mt-0.5 text-xs text-[#64748B]">{t.admin.securityNote}</p>
          </div>
        </div>

        {recentLogs.length === 0 ? (
          <EmptyState
            icon={<ShieldCheck className="h-5 w-5" />}
            title={t.admin.noActivityTitle}
            description={t.admin.noActivityBody}
          />
        ) : (
          <>
            {/* Desktop Table */}
            <div className="hidden sm:block overflow-x-auto rounded-xl border border-[#E2E8F0]">
              <table className="w-full text-left text-xs">
                <thead className="border-b border-[#E2E8F0] bg-[#F8FAFC] text-[#475569]">
                  <tr>
                    <th className="px-4 py-3 font-bold">{t.common.actions}</th>
                    <th className="px-4 py-3 font-bold">{t.common.status}</th>
                    <th className="px-4 py-3 font-bold text-right">{t.common.date}</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#E2E8F0]">
                  {recentLogs.map((log) => (
                    <tr key={log.id} className="hover:bg-[#F8FAFC]/80">
                      <td className="px-4 py-3 font-semibold text-[#0F172A]">
                        {log.action.replaceAll("_", " ")}
                      </td>
                      <td className="px-4 py-3 text-[#475569]">
                        <Badge variant="indigo">{log.entity_type}</Badge>
                        <span className="ml-2">{log.actor_name || t.brand.shortName}</span>
                      </td>
                      <td className="px-4 py-3 text-right text-[#64748B] whitespace-nowrap">
                        {formatDate(log.created_at, locale)}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>

            {/* Mobile Stacked Cards */}
            <div className="space-y-2.5 sm:hidden">
              {recentLogs.map((log) => (
                <div
                  key={log.id}
                  className="rounded-xl border border-[#E2E8F0] bg-[#F8FAFC] p-3 text-center space-y-1.5"
                >
                  <p className="text-xs font-bold text-[#0F172A]">
                    {log.action.replaceAll("_", " ")}
                  </p>
                  <div className="flex items-center justify-center gap-2 text-[11px] text-[#475569]">
                    <Badge variant="indigo">{log.entity_type}</Badge>
                    <span>{log.actor_name || t.brand.shortName}</span>
                  </div>
                  <p className="text-[11px] text-[#64748B]">
                    {formatDate(log.created_at, locale)}
                  </p>
                </div>
              ))}
            </div>
          </>
        )}
      </Card>
    </div>
  );
}
