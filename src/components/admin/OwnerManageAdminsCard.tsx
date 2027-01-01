"use client";

import React, { useState } from "react";
import { useRouter } from "next/navigation";
import {
  Shield,
  Pencil,
  KeyRound,
  X,
  Eye,
  EyeOff,
  AtSign,
  Phone,
  Mail,
} from "lucide-react";
import { useI18n } from "@/components/providers/I18nProvider";
import { useToast } from "@/components/ui/ToastProvider";
import { formatDate, sanitizePhoneDigits } from "@/lib/utils";
import { Badge, Button, Card, EmptyState, Input } from "@/components/ui/primitives";
import { Select } from "@/components/ui/Select";

export interface ManagedAdminItem {
  id: string;
  username: string;
  fullName: string;
  status: "ACTIVE" | "INACTIVE" | "ARCHIVED";
  phone: string | null;
  email: string | null;
  lastLoginAt: string | null;
}

export function OwnerManageAdminsCard({
  admins: initialAdmins,
}: {
  admins: ManagedAdminItem[];
}) {
  const { locale } = useI18n();
  const router = useRouter();
  const { notify } = useToast();

  const [admins, setAdmins] = useState(initialAdmins);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [resetId, setResetId] = useState<string | null>(null);

  const [fullName, setFullName] = useState("");
  const [username, setUsername] = useState("");
  const [phone, setPhone] = useState("");
  const [email, setEmail] = useState("");
  const [status, setStatus] = useState<"ACTIVE" | "INACTIVE">("ACTIVE");
  const [saving, setSaving] = useState(false);
  const [editError, setEditError] = useState<string | null>(null);

  const [newPassword, setNewPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [resetting, setResetting] = useState(false);
  const [resetError, setResetError] = useState<string | null>(null);

  function startEdit(admin: ManagedAdminItem) {
    setResetId(null);
    setEditError(null);
    setEditingId(admin.id);
    setFullName(admin.fullName);
    setUsername(admin.username);
    setPhone(admin.phone ?? "");
    setEmail(admin.email ?? "");
    setStatus(admin.status === "INACTIVE" ? "INACTIVE" : "ACTIVE");
  }

  function startReset(adminId: string) {
    setEditingId(null);
    setResetError(null);
    setNewPassword("");
    setShowPassword(false);
    setResetId(adminId);
  }

  async function handleSaveEdit(e: React.FormEvent, id: string) {
    e.preventDefault();
    setEditError(null);
    setSaving(true);
    try {
      const res = await fetch(`/api/owner/admins/${id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          fullName: fullName.trim(),
          username: username.trim().toLowerCase(),
          phone: phone.trim(),
          email: email.trim(),
          status,
        }),
      });
      const data = (await res.json().catch(() => ({}))) as {
        ok?: boolean;
        error?: string;
        admin?: {
          id: string;
          fullName: string;
          username: string;
          phone: string | null;
          email: string | null;
          status: "ACTIVE" | "INACTIVE";
        };
      };
      if (!res.ok || !data.ok || !data.admin) {
        setEditError(data.error ?? "Unable to update admin account.");
        return;
      }
      setAdmins((prev) =>
        prev.map((a) =>
          a.id === id
            ? {
                ...a,
                fullName: data.admin!.fullName,
                username: data.admin!.username,
                phone: data.admin!.phone,
                email: data.admin!.email,
                status: data.admin!.status,
              }
            : a
        )
      );
      setEditingId(null);
      notify("Admin account updated successfully.", "success");
      router.refresh();
    } catch {
      setEditError("Unable to connect to the server. Please try again.");
    } finally {
      setSaving(false);
    }
  }

  async function handleResetPassword(e: React.FormEvent, id: string) {
    e.preventDefault();
    setResetError(null);
    if (newPassword.length < 10) {
      setResetError("New password must be at least 10 characters.");
      return;
    }
    setResetting(true);
    try {
      const res = await fetch(`/api/owner/admins/${id}/reset-password`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ newPassword }),
      });
      const data = (await res.json().catch(() => ({}))) as { ok?: boolean; error?: string };
      if (!res.ok || !data.ok) {
        setResetError(data.error ?? "Unable to reset admin password.");
        return;
      }
      setNewPassword("");
      setResetId(null);
      notify("Admin password reset and old sessions revoked.", "success");
    } catch {
      setResetError("Unable to connect to the server. Please try again.");
    } finally {
      setResetting(false);
    }
  }

  return (
    <Card accent="gold">
      <div className="mb-5 flex flex-col items-center gap-2 text-center">
        <div className="flex h-11 w-11 items-center justify-center rounded-2xl border border-[#FDE68A] bg-gradient-to-br from-[#FEF3C7] to-white text-[#B45309] shadow-xs">
          <Shield className="h-5 w-5" aria-hidden="true" />
        </div>
        <div>
          <h2 className="text-lg font-extrabold tracking-tight text-[#0B1B5B]">
            Manage Admin Accounts
          </h2>
          <p className="mt-0.5 max-w-lg text-xs text-[#64748B]">
            Owner-only control to edit Admin usernames, names, contact info, status, or reset forgotten passwords.
          </p>
        </div>
        <span
          className="h-0.5 w-10 rounded-full bg-gradient-to-r from-[#0B1B5B] via-[#F4B400] to-[#8B5CF6]"
          aria-hidden="true"
        />
      </div>

      {admins.length === 0 ? (
        <EmptyState
          icon={<Shield className="h-5 w-5" />}
          title="No Admin Accounts Found"
          description="No ADMIN accounts are currently registered in the system."
        />
      ) : (
        <div className="space-y-3">
          {admins.map((admin) => {
            const isEditing = editingId === admin.id;
            const isResetting = resetId === admin.id;
            return (
              <div
                key={admin.id}
                className="rounded-2xl border border-[#E2E8F0] bg-[#F8FAFC]/80 p-4 transition-colors"
              >
                <div className="flex flex-col items-center justify-between gap-3 text-center sm:flex-row sm:text-left">
                  <div className="min-w-0 space-y-1">
                    <div className="flex flex-wrap items-center justify-center gap-2 sm:justify-start">
                      <p className="text-sm font-extrabold text-[#0B1B5B]">
                        {admin.fullName}
                      </p>
                      <Badge variant={admin.status === "ACTIVE" ? "success" : "danger"}>
                        {admin.status}
                      </Badge>
                    </div>
                    <p className="font-mono text-xs font-semibold text-[#475569]">
                      @{admin.username}
                    </p>
                    <p className="text-[11px] text-[#64748B]">
                      {admin.lastLoginAt
                        ? `Last Login: ${formatDate(admin.lastLoginAt, locale)}`
                        : "Never Signed In"}
                    </p>
                  </div>

                  <div className="flex flex-wrap items-center justify-center gap-2 shrink-0">
                    <Button
                      type="button"
                      size="sm"
                      variant={isEditing ? "secondary" : "outline"}
                      onClick={() => (isEditing ? setEditingId(null) : startEdit(admin))}
                    >
                      {isEditing ? (
                        <>
                          <X className="h-3.5 w-3.5" aria-hidden="true" />
                          <span>Close</span>
                        </>
                      ) : (
                        <>
                          <Pencil className="h-3.5 w-3.5" aria-hidden="true" />
                          <span>Edit</span>
                        </>
                      )}
                    </Button>
                    <Button
                      type="button"
                      size="sm"
                      variant={isResetting ? "secondary" : "gold"}
                      onClick={() => (isResetting ? setResetId(null) : startReset(admin.id))}
                    >
                      {isResetting ? (
                        <>
                          <X className="h-3.5 w-3.5" aria-hidden="true" />
                          <span>Close</span>
                        </>
                      ) : (
                        <>
                          <KeyRound className="h-3.5 w-3.5" aria-hidden="true" />
                          <span>Reset Password</span>
                        </>
                      )}
                    </Button>
                  </div>
                </div>

                {isEditing && (
                  <form
                    onSubmit={(e) => handleSaveEdit(e, admin.id)}
                    className="mt-4 space-y-4 border-t border-[#E2E8F0] pt-4"
                  >
                    {editError && (
                      <div
                        role="alert"
                        className="rounded-xl border border-[#FECACA] bg-[#FEF2F2] px-3.5 py-2.5 text-center text-xs font-medium text-[#991B1B]"
                      >
                        {editError}
                      </div>
                    )}
                    <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                      <div>
                        <label className="mb-1 block text-xs font-semibold text-[#0F172A]">
                          Full Name
                        </label>
                        <Input
                          value={fullName}
                          onChange={(e) => setFullName(e.target.value)}
                          maxLength={120}
                        />
                      </div>
                      <div>
                        <label className="mb-1 block text-xs font-semibold text-[#0F172A]">
                          Username
                        </label>
                        <div className="relative">
                          <AtSign className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-[#64748B]" />
                          <Input
                            value={username}
                            onChange={(e) => setUsername(e.target.value)}
                            autoCapitalize="none"
                            spellCheck={false}
                            maxLength={40}
                            className="pl-9"
                          />
                        </div>
                      </div>
                      <div>
                        <label className="mb-1 block text-xs font-semibold text-[#0F172A]">
                          Phone Number (Optional)
                        </label>
                        <div className="relative">
                          <Phone className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-[#64748B]" />
                          <Input
                            type="tel"
                            inputMode="numeric"
                            pattern="[0-9]*"
                            placeholder="10-digit mobile number"
                            value={phone}
                            onChange={(e) => setPhone(sanitizePhoneDigits(e.target.value))}
                            maxLength={10}
                            className="pl-9"
                          />
                        </div>
                      </div>
                      <div>
                        <label className="mb-1 block text-xs font-semibold text-[#0F172A]">
                          Email Address (Optional)
                        </label>
                        <div className="relative">
                          <Mail className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-[#64748B]" />
                          <Input
                            type="email"
                            value={email}
                            onChange={(e) => setEmail(e.target.value)}
                            maxLength={120}
                            className="pl-9"
                          />
                        </div>
                      </div>
                      <div className="sm:col-span-2">
                        <label className="mb-1 block text-xs font-semibold text-[#0F172A]">
                          Account Status
                        </label>
                        <Select
                          value={status}
                          onChange={(e) => setStatus(e.target.value as "ACTIVE" | "INACTIVE")}
                          options={[
                            { value: "ACTIVE", label: "Active (Can Sign In)" },
                            { value: "INACTIVE", label: "Inactive (Blocked & Signed Out)" },
                          ]}
                        />
                      </div>
                    </div>
                    <div className="flex justify-center">
                      <Button type="submit" variant="primary" loading={saving} className="w-full sm:w-auto sm:min-w-[180px]">
                        {saving ? "Saving..." : "Save Admin Changes"}
                      </Button>
                    </div>
                  </form>
                )}

                {isResetting && (
                  <form
                    onSubmit={(e) => handleResetPassword(e, admin.id)}
                    className="mt-4 space-y-3 border-t border-[#E2E8F0] pt-4"
                  >
                    {resetError && (
                      <div
                        role="alert"
                        className="rounded-xl border border-[#FECACA] bg-[#FEF2F2] px-3.5 py-2.5 text-center text-xs font-medium text-[#991B1B]"
                      >
                        {resetError}
                      </div>
                    )}
                    <p className="text-center text-xs text-[#64748B]">
                      Set a new password (min 10 characters) for{" "}
                      <strong className="text-[#0B1B5B]">@{admin.username}</strong>. All existing sessions for this account will be signed out immediately.
                    </p>
                    <div className="relative mx-auto max-w-sm">
                      <Input
                        type={showPassword ? "text" : "password"}
                        value={newPassword}
                        onChange={(e) => setNewPassword(e.target.value)}
                        autoComplete="new-password"
                        placeholder="Enter new strong password"
                        className="pr-11 bg-white"
                      />
                      <button
                        type="button"
                        onClick={() => setShowPassword((p) => !p)}
                        aria-label={showPassword ? "Hide password" : "Show password"}
                        className="absolute right-1.5 top-1/2 -translate-y-1/2 flex h-8 w-8 items-center justify-center rounded-lg text-[#64748B] hover:bg-[#E0E7FF]/60 hover:text-[#0B1B5B] svc-focus"
                      >
                        {showPassword ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                      </button>
                    </div>
                    <div className="flex justify-center">
                      <Button type="submit" variant="gold" loading={resetting} className="w-full sm:w-auto sm:min-w-[200px]">
                        {resetting ? "Resetting..." : "Reset Admin Password"}
                      </Button>
                    </div>
                  </form>
                )}
              </div>
            );
          })}
        </div>
      )}
    </Card>
  );
}
