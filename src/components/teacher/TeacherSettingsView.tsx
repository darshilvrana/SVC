"use client";

import React, { useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  Globe,
  Laptop,
  LogOut,
  ShieldCheck,
  User,
  ArrowRight,
  Bell,
} from "lucide-react";
import { useI18n } from "@/components/providers/I18nProvider";
import { useToast } from "@/components/ui/ToastProvider";
import { LanguageSelector } from "@/components/brand/LanguageSelector";
import { PasswordChangeForm } from "@/components/auth/PasswordChangeForm";
import { Button, Card, PageHeader } from "@/components/ui/primitives";

export function TeacherSettingsView({
  fullName,
  username,
  activeSessionsCount: initialSessionCount,
}: {
  fullName: string;
  username: string;
  activeSessionsCount: number;
}) {
  const { t } = useI18n();
  const router = useRouter();
  const { notify } = useToast();

  const [sessionCount, setSessionCount] = useState(initialSessionCount);
  const [revokingSessions, setRevokingSessions] = useState(false);
  const [loggingOut, setLoggingOut] = useState(false);

  async function handleRevokeOtherSessions() {
    if (revokingSessions) return;
    setRevokingSessions(true);
    try {
      const res = await fetch("/api/auth/revoke-sessions", { method: "POST" });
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

  async function handleLogout() {
    if (loggingOut) return;
    setLoggingOut(true);
    try {
      const pushState = (
        window as Window & {
          __svcPushState?: { fcmToken: string | null; deviceId: string | null };
        }
      ).__svcPushState;
      if (pushState?.fcmToken || pushState?.deviceId) {
        await fetch("/api/auth/logout", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            fcmToken: pushState.fcmToken,
            deviceId: pushState.deviceId,
          }),
        });
        if (window.__svcPushState) window.__svcPushState.fcmToken = null;
      } else {
        await fetch("/api/auth/logout", { method: "POST" });
      }
      router.replace("/login");
      router.refresh();
    } catch {
      notify(t.auth.errors.networkError, "error");
      setLoggingOut(false);
    }
  }

  return (
    <div className="mx-auto max-w-4xl space-y-6">
      <PageHeader
        title={t.student.settingsTitle}
        subtitle={t.student.settingsSubtitle}
        action={
          <Link
            href="/teacher/profile"
            className="inline-flex min-h-[40px] items-center gap-2 rounded-full border border-[#E2E8F0] bg-white px-4 py-1.5 text-xs font-bold text-[#0B1B5B] shadow-xs transition-all hover:border-[#0B1B5B]/30 hover:bg-[#F8FAFC] svc-focus"
          >
            <User className="h-3.5 w-3.5 text-[#0B1B5B]" aria-hidden="true" />
            <span>{t.stage2.teacherPortal.myProfile}</span>
            <ArrowRight className="h-3.5 w-3.5 text-[#64748B]" aria-hidden="true" />
          </Link>
        }
      />

      {/* Preferences & Active Devices */}
      <div className="grid grid-cols-1 gap-5 md:grid-cols-2">
        <Card accent="indigo" className="flex flex-col items-center justify-between gap-4 text-center">
          <div className="flex flex-col items-center gap-2">
            <div className="flex items-center gap-2">
              <span className="svc-num flex h-6 w-6 items-center justify-center rounded-lg bg-[#0B1B5B] text-[10.5px] font-black text-[#F4B400]">
                01
              </span>
              <div className="flex h-10 w-10 items-center justify-center rounded-2xl border border-[#C7D2FE] bg-gradient-to-br from-[#E0E7FF] to-white text-[#0B1B5B] shadow-xs">
                <Globe className="h-5 w-5" aria-hidden="true" />
              </div>
            </div>
            <h2 className="text-lg font-extrabold tracking-tight text-[#0B1B5B]">
              {t.languages.label}
            </h2>
            <p className="max-w-xs text-xs text-[#64748B]">
              Choose your preferred portal display language.
            </p>
            <p className="text-[11px] font-medium text-[#475569]">
              English • ગુજરાતી • हिन्दी
            </p>
          </div>
          <LanguageSelector variant="pill" />
        </Card>

        <Card accent="purple" className="flex flex-col items-center justify-between gap-4 text-center">
          <div className="flex flex-col items-center gap-2">
            <div className="flex items-center gap-2">
              <span className="svc-num flex h-6 w-6 items-center justify-center rounded-lg bg-[#6D28D9] text-[10.5px] font-black text-white">
                02
              </span>
              <div className="flex h-10 w-10 items-center justify-center rounded-2xl border border-[#DDD6FE] bg-gradient-to-br from-[#EDE9FE] to-white text-[#6D28D9] shadow-xs">
                <Laptop className="h-5 w-5" aria-hidden="true" />
              </div>
            </div>
            <h2 className="text-lg font-extrabold tracking-tight text-[#0B1B5B]">
              Active Sessions
            </h2>
            <p className="max-w-xs text-xs text-[#64748B]">
              Signed in on{" "}
              <strong className="text-[#0B1B5B] tabular-nums">{sessionCount}</strong>{" "}
              {sessionCount === 1 ? "device" : "devices"} as{" "}
              <strong className="text-[#0B1B5B]">@{username}</strong>.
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

      {/* Password Security */}
      <div className="space-y-2.5">
        <div className="flex items-center justify-center gap-2 text-[11px] font-bold uppercase tracking-[0.12em] text-[#64748B]">
          <span className="svc-num flex h-5 w-5 items-center justify-center rounded-md bg-[#0B1B5B] text-[10px] font-black text-[#F4B400]">
            03
          </span>
          <ShieldCheck className="h-3.5 w-3.5 text-[#0B1B5B]" aria-hidden="true" />
          <span>Privacy & Security</span>
        </div>
        <PasswordChangeForm />
      </div>

      {/* Account Preferences Shortcut */}
      <Card className="flex flex-col items-center justify-between gap-4 text-center sm:flex-row sm:text-left">
        <div className="flex flex-col items-center gap-2 sm:flex-row sm:gap-3.5">
          <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-2xl border border-[#FDE68A] bg-gradient-to-br from-[#FEF3C7] to-white text-[#B45309] shadow-xs">
            <Bell className="h-5 w-5" aria-hidden="true" />
          </div>
          <div>
            <h2 className="text-base font-extrabold text-[#0B1B5B]">
              Notifications & Alerts
            </h2>
            <p className="text-xs text-[#64748B]">
              View academic updates, assignment submissions, and institute notices for {fullName}.
            </p>
          </div>
        </div>
        <Link
          href="/notifications"
          className="inline-flex min-h-[40px] shrink-0 items-center gap-1.5 rounded-full border border-[#E2E8F0] bg-[#F8FAFC] px-4 text-xs font-bold text-[#0B1B5B] transition-all hover:border-[#0B1B5B]/30 hover:bg-[#E0E7FF]/50 svc-focus"
        >
          <span>{t.phase5c.notificationsNav}</span>
          <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
        </Link>
      </Card>

      {/* Sign Out Card */}
      <Card className="border-[#FECACA] bg-gradient-to-r from-[#FEF2F2]/70 to-white">
        <div className="flex flex-col items-center justify-between gap-4 text-center sm:flex-row sm:text-left">
          <div>
            <h2 className="text-base font-extrabold text-[#991B1B]">{t.common.logout}</h2>
            <p className="text-xs text-[#64748B]">{t.common.confirmLogout}</p>
          </div>
          <Button
            variant="danger"
            loading={loggingOut}
            onClick={handleLogout}
            className="w-full sm:w-auto"
          >
            <LogOut className="h-4 w-4" aria-hidden="true" />
            <span>{loggingOut ? t.common.loggingOut : t.common.logout}</span>
          </Button>
        </div>
      </Card>
    </div>
  );
}
