"use client";

import React, { useMemo, useState } from "react";
import Link from "next/link";
import {
  Plus,
  Users,
  Eye,
  EyeOff,
  Copy,
  Check,
  Search,
  KeyRound,
  UserPlus,
  ArrowRight,
  Phone,
  Mail,
} from "lucide-react";
import { Select } from "@/components/ui/Select";
import { useI18n } from "@/components/providers/I18nProvider";
import { useToast } from "@/components/ui/ToastProvider";
import { getInitials, sanitizePhoneDigits } from "@/lib/utils";
import { SortableHeader, cycleSortState, type SortState } from "@/components/ui/SortableHeader";
import { sortRows } from "@/lib/table-sort";
import { Badge, Button, Card, EmptyState, Input, PageHeader } from "@/components/ui/primitives";
import { Modal } from "@/components/ui/Modal";

interface ParentRow {
  id: string;
  username: string;
  fullName: string;
  status: string;
  phone: string | null;
  email: string | null;
  relationLabel: string | null;
  linkedCount: number;
}

export function AdminParentsView({ initialItems }: { initialItems: ParentRow[] }) {
  const { t } = useI18n();
  const { notify } = useToast();
  const [items, setItems] = useState<ParentRow[]>(initialItems);
  const [search, setSearch] = useState("");
  type ParentSortKey = "fullName" | "relationLabel" | "linkedCount" | "status";
  const DEFAULT_PARENT_SORT: SortState<ParentSortKey> = { key: "fullName", dir: "asc" };
  const [sort, setSort] = useState<SortState<ParentSortKey>>(DEFAULT_PARENT_SORT);
  const [open, setOpen] = useState(false);
  const [saving, setSaving] = useState(false);
  const [showPassword, setShowPassword] = useState(false);
  const [creds, setCreds] = useState<{
    id: string;
    fullName: string;
    username: string;
    temporaryPassword: string;
  } | null>(null);
  const [copied, setCopied] = useState(false);
  const [form, setForm] = useState({
    fullName: "",
    username: "",
    password: "",
    phone: "",
    email: "",
    relationLabel: "Father",
    occupation: "",
  });

  const filteredItems = useMemo(() => {
    const q = search.trim().toLowerCase();
    const list = !q
      ? items
      : items.filter(
          (p) =>
            p.fullName.toLowerCase().includes(q) ||
            p.username.toLowerCase().includes(q) ||
            (p.phone ?? "").toLowerCase().includes(q) ||
            (p.relationLabel ?? "").toLowerCase().includes(q)
        );
    return sortRows(list, sort, {
      fullName: { type: "text", get: (r) => r.fullName },
      relationLabel: { type: "text", get: (r) => r.relationLabel },
      linkedCount: { type: "number", get: (r) => r.linkedCount },
      status: { type: "text", get: (r) => r.status },
    });
  }, [items, search, sort]);

  const handleSort = (key: ParentSortKey) =>
    setSort((prev) => cycleSortState(prev, key, DEFAULT_PARENT_SORT));

  async function refresh() {
    const res = await fetch("/api/admin/parents");
    if (res.ok) {
      const data = await res.json();
      setItems(data.items ?? []);
    }
  }

  async function handleCreate(e: React.FormEvent) {
    e.preventDefault();
    if (form.password.trim() && form.password.trim().length < 8) {
      notify("Password must be at least 8 characters (or leave blank to auto-generate).", "error");
      return;
    }

    setSaving(true);
    try {
      const res = await fetch("/api/admin/parents", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          fullName: form.fullName,
          username: form.username,
          password: form.password,
          phone: form.phone,
          email: form.email,
          relationLabel: form.relationLabel,
          occupation: form.occupation,
        }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        notify(
          data.error === "usernameAlreadyExists"
            ? "That username is already taken. Try another or leave blank."
            : data.error || t.p2.actionFailed,
          "error"
        );
        return;
      }
      setCreds({
        id: data.parent?.id ?? "",
        fullName: data.parent?.fullName ?? form.fullName,
        username: data.credentials.username,
        temporaryPassword: data.credentials.temporaryPassword,
      });
      setForm({
        fullName: "",
        username: "",
        password: "",
        phone: "",
        email: "",
        relationLabel: "Father",
        occupation: "",
      });
      setShowPassword(false);
      notify(t.p2.createdSuccess, "success");
      await refresh();
    } catch {
      notify(t.p2.actionFailed, "error");
    } finally {
      setSaving(false);
    }
  }

  const activeCount = items.filter((p) => p.status === "ACTIVE").length;
  const linkedTotal = items.reduce((acc, p) => acc + p.linkedCount, 0);

  return (
    <div className="space-y-6">
      <PageHeader
        title={t.stage3.parents.title}
        subtitle={t.stage3.parents.subtitle}
        badge={
          <Badge variant="indigo">
            {items.length} Total • {activeCount} Active
          </Badge>
        }
        action={
          <Button
            variant="gold"
            onClick={() => {
              setCreds(null);
              setShowPassword(false);
              setOpen(true);
            }}
          >
            <Plus className="h-4 w-4" aria-hidden="true" />
            <span>{t.stage3.parents.addParent}</span>
          </Button>
        }
      />

      {/* Quick Stats */}
      <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
        <Card accent="indigo" className="p-4 flex items-center justify-between gap-3">
          <div>
            <p className="text-[11px] font-semibold uppercase tracking-wide text-[#64748B]">
              Total Parents
            </p>
            <p className="mt-1 text-2xl font-extrabold text-[#0B1B5B] tabular-nums">
              {items.length}
            </p>
          </div>
          <span className="flex h-10 w-10 items-center justify-center rounded-xl bg-[#E0E7FF] text-[#0B1B5B]">
            <Users className="h-5 w-5" aria-hidden="true" />
          </span>
        </Card>
        <Card className="p-4 border-t-2 border-t-[#059669] flex items-center justify-between gap-3">
          <div>
            <p className="text-[11px] font-semibold uppercase tracking-wide text-[#065F46]">
              Active Accounts
            </p>
            <p className="mt-1 text-2xl font-extrabold text-[#047857] tabular-nums">
              {activeCount}
            </p>
          </div>
          <span className="flex h-10 w-10 items-center justify-center rounded-xl bg-[#D1FAE5] text-[#047857]">
            <KeyRound className="h-5 w-5" aria-hidden="true" />
          </span>
        </Card>
        <Card accent="gold" className="p-4 flex items-center justify-between gap-3">
          <div>
            <p className="text-[11px] font-semibold uppercase tracking-wide text-[#92400E]">
              Linked Students
            </p>
            <p className="mt-1 text-2xl font-extrabold text-[#B45309] tabular-nums">
              {linkedTotal}
            </p>
          </div>
          <span className="flex h-10 w-10 items-center justify-center rounded-xl bg-[#FEF3C7] text-[#B45309]">
            <UserPlus className="h-5 w-5" aria-hidden="true" />
          </span>
        </Card>
      </div>

      {/* Directory Table */}
      <Card className="p-0 overflow-hidden">
        {items.length > 0 && (
          <div className="border-b border-[#E2E8F0] p-4">
            <div className="relative max-w-sm">
              <Search
                className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-[#64748B]"
                aria-hidden="true"
              />
              <Input
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="Search by name, username, phone..."
                className="pl-9"
              />
            </div>
          </div>
        )}

        {filteredItems.length === 0 ? (
          <div className="p-6">
            <EmptyState
              icon={<Users className="h-6 w-6" />}
              title={t.stage3.parents.title}
              description={t.stage3.parents.noParents}
            />
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left text-sm">
              <thead className="border-b border-[#E2E8F0] bg-[#F8FAFC] text-[11px] font-bold uppercase tracking-wider text-[#475569]">
                <tr>
                  <SortableHeader label={t.common.name} sortKey="fullName" sort={sort} onSort={handleSort} className="px-4 py-3" />
                  <th scope="col" className="px-4 py-3 hidden md:table-cell">Contact</th>
                  <SortableHeader label={t.stage3.parents.relationLabel} sortKey="relationLabel" sort={sort} onSort={handleSort} className="px-4 py-3 hidden sm:table-cell" />
                  <SortableHeader label={t.stage3.parents.linkedChildren} sortKey="linkedCount" sort={sort} onSort={handleSort} className="px-4 py-3" />
                  <SortableHeader label={t.common.status} sortKey="status" sort={sort} onSort={handleSort} className="px-4 py-3" />
                  <th scope="col" className="px-4 py-3 text-right">{t.common.actions}</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#E2E8F0]">
                {filteredItems.map((p) => (
                  <tr key={p.id} className="hover:bg-[#F8FAFC] transition-colors">
                    <td className="px-4 py-3">
                      <div className="flex items-center gap-3">
                        <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-gradient-to-br from-[#0B1B5B] to-[#1E3A8A] text-xs font-bold text-[#F4B400]">
                          {getInitials(p.fullName)}
                        </span>
                        <div className="min-w-0">
                          <p className="truncate font-bold text-[#0F172A]">{p.fullName}</p>
                          <p className="font-mono text-[11px] text-[#64748B]">{p.username}</p>
                        </div>
                      </div>
                    </td>
                    <td className="px-4 py-3 hidden md:table-cell text-xs text-[#475569]">
                      <div className="space-y-0.5">
                        {p.phone && (
                          <p className="inline-flex items-center gap-1.5">
                            <Phone className="h-3 w-3 text-[#64748B]" aria-hidden="true" />
                            <span>{p.phone}</span>
                          </p>
                        )}
                        {p.email && (
                          <p className="flex items-center gap-1.5">
                            <Mail className="h-3 w-3 text-[#64748B]" aria-hidden="true" />
                            <span className="truncate max-w-[180px]">{p.email}</span>
                          </p>
                        )}
                        {!p.phone && !p.email && <span className="text-[#94A3B8]">—</span>}
                      </div>
                    </td>
                    <td className="px-4 py-3 hidden sm:table-cell text-xs text-[#334155]">
                      {p.relationLabel ? (
                        <Badge variant="gold">{p.relationLabel}</Badge>
                      ) : (
                        <span className="text-[#94A3B8]">—</span>
                      )}
                    </td>
                    <td className="px-4 py-3">
                      <Badge variant="indigo">{p.linkedCount}</Badge>
                    </td>
                    <td className="px-4 py-3">
                      <Badge variant={p.status === "ACTIVE" ? "success" : "neutral"}>
                        {p.status}
                      </Badge>
                    </td>
                    <td className="px-4 py-3 text-right whitespace-nowrap">
                      <Link
                        href={`/admin/parents/${p.id}`}
                        className="inline-flex min-h-[36px] items-center gap-1.5 rounded-xl border border-[#CBD5E1] bg-white px-3 text-xs font-bold text-[#0B1B5B] hover:border-[#0B1B5B]/40 hover:bg-[#E0E7FF]/45 transition-colors"
                      >
                        <Eye className="h-3.5 w-3.5" aria-hidden="true" />
                        <span>{t.common.view}</span>
                      </Link>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </Card>

      {/* Add Parent / One-Time Credentials Modal */}
      <Modal
        open={open}
        onClose={() => setOpen(false)}
        title={creds ? t.stage3.parents.createdTitle : t.stage3.parents.addParent}
        subtitle={
          creds
            ? t.stage3.parents.createdSubtitle
            : "Leave username or password blank to auto-generate secure credentials."
        }
        size="md"
      >
        {creds ? (
          <div className="space-y-4">
            <div className="rounded-2xl border border-[#F4B400]/50 bg-gradient-to-br from-[#FFFBEB] to-white p-4 space-y-2 text-sm">
              <div className="flex items-center justify-between gap-2">
                <span className="text-xs font-semibold text-[#92400E]">Parent</span>
                <span className="font-bold text-[#0B1B5B]">{creds.fullName}</span>
              </div>
              <div className="flex items-center justify-between gap-2">
                <span className="text-xs font-semibold text-[#92400E]">Username</span>
                <span className="font-mono font-bold text-[#0B1B5B]">{creds.username}</span>
              </div>
              <div className="flex items-center justify-between gap-2">
                <span className="text-xs font-semibold text-[#92400E]">Password</span>
                <span className="font-mono font-bold text-[#0B1B5B]">
                  {creds.temporaryPassword}
                </span>
              </div>
            </div>
            <div className="flex flex-wrap items-center justify-between gap-2">
              {creds.id && (
                <Link
                  href={`/admin/parents/${creds.id}`}
                  onClick={() => setOpen(false)}
                  className="inline-flex min-h-[40px] items-center gap-1.5 rounded-xl border border-[#0B1B5B]/25 bg-[#E0E7FF]/45 px-3.5 text-xs font-bold text-[#0B1B5B] hover:bg-[#E0E7FF]"
                >
                  <span>Link Child Now</span>
                  <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
                </Link>
              )}
              <div className="flex items-center gap-2 ml-auto">
                <Button
                  variant="outline"
                  onClick={async () => {
                    await navigator.clipboard.writeText(
                      `Parent: ${creds.fullName}\nUsername: ${creds.username}\nPassword: ${creds.temporaryPassword}`
                    );
                    setCopied(true);
                    window.setTimeout(() => setCopied(false), 1800);
                  }}
                >
                  {copied ? <Check className="h-4 w-4" /> : <Copy className="h-4 w-4" />}
                  <span>{copied ? t.common.copied : t.common.copy}</span>
                </Button>
                <Button variant="gold" onClick={() => setOpen(false)}>
                  {t.common.done}
                </Button>
              </div>
            </div>
          </div>
        ) : (
          <form onSubmit={handleCreate} className="space-y-4">
            <div className="grid grid-cols-1 gap-3.5 sm:grid-cols-2">
              <div className="sm:col-span-2">
                <label className="mb-1.5 block text-xs font-semibold text-[#334155]">
                  {t.common.name} *
                </label>
                <Input
                  required
                  placeholder="Enter parent or guardian full name"
                  value={form.fullName}
                  onChange={(e) => setForm({ ...form, fullName: e.target.value })}
                />
              </div>

              <div>
                <label className="mb-1.5 block text-xs font-semibold text-[#334155]">
                  Username
                </label>
                <Input
                  autoCapitalize="none"
                  spellCheck={false}
                  placeholder="Auto-generated if blank"
                  value={form.username}
                  onChange={(e) => setForm({ ...form, username: e.target.value })}
                />
              </div>

              <div>
                <label className="mb-1.5 block text-xs font-semibold text-[#334155]">
                  Temporary Password
                </label>
                <div className="relative">
                  <Input
                    type={showPassword ? "text" : "password"}
                    autoComplete="new-password"
                    placeholder="Auto-generated if blank"
                    value={form.password}
                    onChange={(e) => setForm({ ...form, password: e.target.value })}
                    className="pr-10"
                  />
                  <button
                    type="button"
                    onClick={() => setShowPassword((prev) => !prev)}
                    aria-label={showPassword ? "Hide password" : "Show password"}
                    className="absolute right-2 top-1/2 -translate-y-1/2 flex h-8 w-8 items-center justify-center rounded-lg text-[#64748B] hover:bg-[#E0E7FF]/60 hover:text-[#0B1B5B] svc-focus"
                  >
                    {showPassword ? (
                      <EyeOff className="h-4 w-4" aria-hidden="true" />
                    ) : (
                      <Eye className="h-4 w-4" aria-hidden="true" />
                    )}
                  </button>
                </div>
                <p className="mt-1 text-[10.5px] text-[#64748B]">
                  Min 8 characters, or leave empty to auto-generate.
                </p>
              </div>

              <div>
                <label className="mb-1.5 block text-xs font-semibold text-[#334155]">
                  {t.stage3.parents.relationLabel}
                </label>
                <Select
                    value={form.relationLabel}
                    onChange={(e) => setForm({ ...form, relationLabel: e.target.value })}
                    className="h-[44px] w-full appearance-none rounded-xl border border-[#CBD5E1] bg-white pl-3.5 pr-9 text-sm font-medium text-[#0F172A] transition-colors hover:border-[#0B1B5B]/40 svc-focus"
                  >
                    <option value="Father">Father</option>
                    <option value="Mother">Mother</option>
                    <option value="Guardian">Guardian</option>
                    <option value="Other">Other</option>
                  </Select>
              </div>

              <div>
                <label className="mb-1.5 block text-xs font-semibold text-[#334155]">
                  Phone
                </label>
                <Input
                  type="tel"
                  inputMode="numeric"
                  pattern="[0-9]*"
                  maxLength={10}
                  placeholder="10-digit mobile number"
                  value={form.phone}
                  onChange={(e) => setForm({ ...form, phone: sanitizePhoneDigits(e.target.value) })}
                />
              </div>

              <div>
                <label className="mb-1.5 block text-xs font-semibold text-[#334155]">
                  Email
                </label>
                <Input
                  type="email"
                  placeholder="Optional"
                  value={form.email}
                  onChange={(e) => setForm({ ...form, email: e.target.value })}
                />
              </div>

              <div>
                <label className="mb-1.5 block text-xs font-semibold text-[#334155]">
                  {t.stage3.parents.occupation}
                </label>
                <Input
                  placeholder="Optional"
                  value={form.occupation}
                  onChange={(e) => setForm({ ...form, occupation: e.target.value })}
                />
              </div>
            </div>

            <div className="flex justify-end gap-2 border-t border-[#E2E8F0] pt-3">
              <Button variant="outline" type="button" onClick={() => setOpen(false)}>
                {t.common.cancel}
              </Button>
              <Button variant="gold" type="submit" loading={saving}>
                {t.stage3.parents.addParent}
              </Button>
            </div>
          </form>
        )}
      </Modal>
    </div>
  );
}
