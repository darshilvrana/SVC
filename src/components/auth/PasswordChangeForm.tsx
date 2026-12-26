"use client";

import React, { useState } from "react";
import { Eye, EyeOff, Lock } from "lucide-react";
import { useI18n } from "@/components/providers/I18nProvider";
import { useToast } from "@/components/ui/ToastProvider";
import { Button, Card, Input } from "@/components/ui/primitives";

export function PasswordChangeForm() {
  const { t } = useI18n();
  const { notify } = useToast();

  const [currentPassword, setCurrentPassword] = useState("");
  const [newPassword, setNewPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [showCurrent, setShowCurrent] = useState(false);
  const [showNew, setShowNew] = useState(false);
  const [showConfirm, setShowConfirm] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [errorKey, setErrorKey] = useState<string | null>(null);

  const errorMessage = errorKey
    ? ((t.auth.errors as Record<string, string>)[errorKey] ?? t.common.error)
    : null;

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setErrorKey(null);

    if (!currentPassword) return setErrorKey("currentPasswordRequired");
    if (newPassword.length < 8) return setErrorKey("newPasswordTooShort");
    if (newPassword !== confirmPassword) return setErrorKey("passwordsDoNotMatch");

    setSubmitting(true);
    try {
      const res = await fetch("/api/auth/change-password", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ currentPassword, newPassword, confirmPassword }),
      });
      const data = (await res.json().catch(() => ({}))) as { ok?: boolean; error?: string };

      if (!res.ok || !data.ok) {
        setErrorKey(data.error ?? "validationError");
        setSubmitting(false);
        return;
      }

      setCurrentPassword("");
      setNewPassword("");
      setConfirmPassword("");
      notify(t.student.passwordUpdated, "success");
    } catch {
      setErrorKey("networkError");
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <Card accent="indigo">
      <div className="mb-5 flex flex-col items-center gap-2 text-center">
        <div className="flex h-11 w-11 items-center justify-center rounded-2xl border border-[#C7D2FE] bg-gradient-to-br from-[#E0E7FF] to-white text-[#0B1B5B] shadow-xs">
          <Lock className="h-5 w-5" aria-hidden="true" />
        </div>
        <div>
          <h2 className="text-lg font-extrabold tracking-tight text-[#0B1B5B]">
            {t.student.changePasswordTitle}
          </h2>
          <p className="mt-0.5 text-xs text-[#64748B]">{t.student.changePasswordSubtitle}</p>
        </div>
        <span
          className="h-0.5 w-10 rounded-full bg-gradient-to-r from-[#0B1B5B] via-[#F4B400] to-[#8B5CF6]"
          aria-hidden="true"
        />
      </div>

      {errorMessage && (
        <div
          role="alert"
          className="mx-auto mb-4 max-w-md rounded-xl border border-[#FECACA] bg-[#FEF2F2] px-4 py-3 text-center text-xs font-medium text-[#991B1B]"
        >
          {errorMessage}
        </div>
      )}

      <form onSubmit={handleSubmit} className="mx-auto max-w-md space-y-4">
        <div>
          <label className="mb-1.5 block text-xs font-semibold text-[#0F172A]">
            {t.student.currentPassword}
          </label>
          <div className="relative">
            <Input
              type={showCurrent ? "text" : "password"}
              autoComplete="current-password"
              value={currentPassword}
              onChange={(e) => setCurrentPassword(e.target.value)}
              className="pr-11"
            />
            <button
              type="button"
              onClick={() => setShowCurrent((p) => !p)}
              aria-label={showCurrent ? t.auth.hidePassword : t.auth.showPassword}
              className="absolute right-1.5 top-1/2 -translate-y-1/2 flex h-8 w-8 items-center justify-center rounded-lg text-[#64748B] hover:bg-[#E0E7FF]/60 hover:text-[#0B1B5B] svc-focus"
            >
              {showCurrent ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
            </button>
          </div>
        </div>

        <div>
          <label className="mb-1.5 block text-xs font-semibold text-[#0F172A]">
            {t.student.newPassword}
          </label>
          <div className="relative">
            <Input
              type={showNew ? "text" : "password"}
              autoComplete="new-password"
              value={newPassword}
              onChange={(e) => setNewPassword(e.target.value)}
              className="pr-11"
            />
            <button
              type="button"
              onClick={() => setShowNew((p) => !p)}
              aria-label={showNew ? t.auth.hidePassword : t.auth.showPassword}
              className="absolute right-1.5 top-1/2 -translate-y-1/2 flex h-8 w-8 items-center justify-center rounded-lg text-[#64748B] hover:bg-[#E0E7FF]/60 hover:text-[#0B1B5B] svc-focus"
            >
              {showNew ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
            </button>
          </div>
        </div>

        <div>
          <label className="mb-1.5 block text-xs font-semibold text-[#0F172A]">
            {t.student.confirmPassword}
          </label>
          <div className="relative">
            <Input
              type={showConfirm ? "text" : "password"}
              autoComplete="new-password"
              value={confirmPassword}
              onChange={(e) => setConfirmPassword(e.target.value)}
              className="pr-11"
            />
            <button
              type="button"
              onClick={() => setShowConfirm((p) => !p)}
              aria-label={showConfirm ? t.auth.hidePassword : t.auth.showPassword}
              className="absolute right-1.5 top-1/2 -translate-y-1/2 flex h-8 w-8 items-center justify-center rounded-lg text-[#64748B] hover:bg-[#E0E7FF]/60 hover:text-[#0B1B5B] svc-focus"
            >
              {showConfirm ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
            </button>
          </div>
        </div>

        <div className="pt-1 flex justify-center">
          <Button type="submit" variant="primary" loading={submitting} className="w-full sm:w-auto sm:min-w-[200px]">
            {submitting ? t.common.saving : t.student.updatePassword}
          </Button>
        </div>
      </form>
    </Card>
  );
}
