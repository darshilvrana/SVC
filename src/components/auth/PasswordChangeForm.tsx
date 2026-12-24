"use client";

import React, { useState } from "react";
import { Lock } from "lucide-react";
import { useI18n } from "@/components/providers/I18nProvider";
import { useToast } from "@/components/ui/ToastProvider";
import { Button, Card, Input } from "@/components/ui/primitives";

export function PasswordChangeForm() {
  const { t } = useI18n();
  const { notify } = useToast();

  const [currentPassword, setCurrentPassword] = useState("");
  const [newPassword, setNewPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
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
    <Card>
      <div className="mb-4 flex items-center gap-3">
        <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-[#E0E7FF] text-[#0B1B5B]">
          <Lock className="h-5 w-5" aria-hidden="true" />
        </div>
        <div>
          <h2 className="text-base font-bold text-[#0B1B5B]">
            {t.student.changePasswordTitle}
          </h2>
          <p className="text-xs text-[#64748B]">{t.student.changePasswordSubtitle}</p>
        </div>
      </div>

      {errorMessage && (
        <div
          role="alert"
          className="mb-4 rounded-xl border border-[#FECACA] bg-[#FEF2F2] px-4 py-3 text-xs font-medium text-[#991B1B]"
        >
          {errorMessage}
        </div>
      )}

      <form onSubmit={handleSubmit} className="space-y-4 max-w-md">
        <div>
          <label className="mb-1 block text-xs font-semibold text-[#0F172A]">
            {t.student.currentPassword}
          </label>
          <Input
            type="password"
            autoComplete="current-password"
            value={currentPassword}
            onChange={(e) => setCurrentPassword(e.target.value)}
          />
        </div>
        <div>
          <label className="mb-1 block text-xs font-semibold text-[#0F172A]">
            {t.student.newPassword}
          </label>
          <Input
            type="password"
            autoComplete="new-password"
            value={newPassword}
            onChange={(e) => setNewPassword(e.target.value)}
          />
        </div>
        <div>
          <label className="mb-1 block text-xs font-semibold text-[#0F172A]">
            {t.student.confirmPassword}
          </label>
          <Input
            type="password"
            autoComplete="new-password"
            value={confirmPassword}
            onChange={(e) => setConfirmPassword(e.target.value)}
          />
        </div>
        <Button type="submit" variant="primary" loading={submitting}>
          {submitting ? t.common.saving : t.student.updatePassword}
        </Button>
      </form>
    </Card>
  );
}
