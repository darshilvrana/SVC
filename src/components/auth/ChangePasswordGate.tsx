"use client";

import React, { useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { ArrowLeft, Eye, EyeOff, KeyRound, LogOut, ShieldCheck } from "lucide-react";
import { SvcLogo } from "@/components/brand/SvcLogo";
import { Button, Input } from "@/components/ui/primitives";

export function ChangePasswordGate({
  fullName,
  username,
  studentCode,
  portalHome = "/student",
  isTempPassword = false,
}: {
  fullName: string;
  username: string;
  studentCode: string | null;
  portalHome?: string;
  isTempPassword?: boolean;
}) {
  const router = useRouter();
  const [currentPassword, setCurrentPassword] = useState("");
  const [newPassword, setNewPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [showCurrent, setShowCurrent] = useState(false);
  const [showNew, setShowNew] = useState(false);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setError(null);

    if (newPassword.length < 8) {
      setError("New password must be at least 8 characters long.");
      return;
    }
    if (newPassword !== confirmPassword) {
      setError("New password and confirmation do not match.");
      return;
    }
    if (newPassword === currentPassword) {
      setError("Please choose a new password different from your temporary password.");
      return;
    }

    setSaving(true);
    try {
      const res = await fetch("/api/auth/change-password", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ currentPassword, newPassword, confirmPassword }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok || !data.ok) {
        if (data.error === "currentPasswordIncorrect") {
          setError("Current temporary password is incorrect.");
        } else if (data.error === "newPasswordSameAsOld") {
          setError("New password must be different from your current temporary password.");
        } else {
          setError("Unable to update password. Please verify all fields and try again.");
        }
        return;
      }
      router.replace(data.redirectTo || "/student");
      router.refresh();
    } catch {
      setError("Network error. Please try again.");
    } finally {
      setSaving(false);
    }
  }

  async function handleLogout() {
    await fetch("/api/auth/logout", { method: "POST" }).catch(() => {});
    router.replace("/login");
    router.refresh();
  }

  return (
    <main className="relative flex min-h-dvh items-center justify-center overflow-hidden bg-svc-gradient-deep px-4 py-10">
      <div className="pointer-events-none absolute inset-0 svc-dot-pattern opacity-20" aria-hidden="true" />
      <section className="relative z-10 w-full max-w-md rounded-3xl border border-[#E2E8F0] bg-white p-6 shadow-[0_24px_60px_-20px_rgba(0,0,0,0.45)] sm:p-8">
        <div className="mb-5 flex justify-center">
          <SvcLogo variant="dark" showTagline />
        </div>

        <div className="mb-5 text-center">
          <span className="mx-auto mb-3 inline-flex h-12 w-12 items-center justify-center rounded-2xl bg-[#FEF3C7] text-[#B45309]">
            <KeyRound className="h-6 w-6" aria-hidden="true" />
          </span>
          <h1 className="text-xl font-extrabold text-[#0B1B5B]">Change Your Password</h1>
          <p className="mt-1.5 text-xs leading-relaxed text-[#64748B]">
            Signed in as <span className="font-semibold text-[#0F172A]">{fullName}</span>
            {studentCode ? ` (${studentCode})` : ` (${username})`}.{" "}
            {isTempPassword
              ? "You are currently using a temporary password. You may set a new password now or anytime from Settings → Change Password."
              : "Enter your current password and choose a new password (min. 8 characters)."}
          </p>
        </div>

        {error && (
          <div
            role="alert"
            className="mb-4 rounded-xl border border-[#FECACA] bg-[#FEF2F2] px-3.5 py-2.5 text-xs font-medium text-[#991B1B]"
          >
            {error}
          </div>
        )}

        <form onSubmit={handleSubmit} className="space-y-4">
          <div>
            <label htmlFor="cp-current" className="mb-1 block text-xs font-semibold text-[#0F172A]">
              Temporary Password
            </label>
            <div className="relative">
              <Input
                id="cp-current"
                type={showCurrent ? "text" : "password"}
                required
                autoComplete="current-password"
                value={currentPassword}
                onChange={(e) => setCurrentPassword(e.target.value)}
                placeholder="Enter your temporary password"
                className="pr-10"
              />
              <button
                type="button"
                onClick={() => setShowCurrent((v) => !v)}
                className="absolute right-2.5 top-1/2 -translate-y-1/2 p-1 text-[#64748B] hover:text-[#0B1B5B] cursor-pointer"
                aria-label={showCurrent ? "Hide password" : "Show password"}
              >
                {showCurrent ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
              </button>
            </div>
          </div>

          <div>
            <label htmlFor="cp-new" className="mb-1 block text-xs font-semibold text-[#0F172A]">
              New Password (min. 8 characters)
            </label>
            <div className="relative">
              <Input
                id="cp-new"
                type={showNew ? "text" : "password"}
                required
                minLength={8}
                autoComplete="new-password"
                value={newPassword}
                onChange={(e) => setNewPassword(e.target.value)}
                placeholder="Create a strong new password"
                className="pr-10"
              />
              <button
                type="button"
                onClick={() => setShowNew((v) => !v)}
                className="absolute right-2.5 top-1/2 -translate-y-1/2 p-1 text-[#64748B] hover:text-[#0B1B5B] cursor-pointer"
                aria-label={showNew ? "Hide password" : "Show password"}
              >
                {showNew ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
              </button>
            </div>
          </div>

          <div>
            <label htmlFor="cp-confirm" className="mb-1 block text-xs font-semibold text-[#0F172A]">
              Confirm New Password
            </label>
            <Input
              id="cp-confirm"
              type={showNew ? "text" : "password"}
              required
              minLength={8}
              autoComplete="new-password"
              value={confirmPassword}
              onChange={(e) => setConfirmPassword(e.target.value)}
              placeholder="Re-enter your new password"
            />
          </div>

          <Button type="submit" variant="gold" loading={saving} className="w-full">
            <ShieldCheck className="h-4 w-4" aria-hidden="true" />
            <span>Update Password &amp; Continue</span>
          </Button>
        </form>

        <div className="mt-5 flex items-center justify-between border-t border-[#E2E8F0] pt-4">
          <Link
            href={portalHome}
            className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#0B1B5B] hover:underline"
          >
            <ArrowLeft className="h-3.5 w-3.5" aria-hidden="true" />
            <span>Back to Dashboard</span>
          </Link>
          <button
            type="button"
            onClick={() => void handleLogout()}
            className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#64748B] hover:text-[#0B1B5B] cursor-pointer"
          >
            <LogOut className="h-3.5 w-3.5" aria-hidden="true" />
            <span>Sign Out</span>
          </button>
        </div>
      </section>
    </main>
  );
}
