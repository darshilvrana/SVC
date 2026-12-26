"use client";

import React from "react";
import Link from "next/link";
import {
  AtSign,
  CalendarDays,
  Crown,
  Laptop,
  Mail,
  Phone,
  Settings,
  Shield,
  ShieldCheck,
  User,
  ArrowRight,
  Building2,
} from "lucide-react";
import type { UserRole } from "@/lib/types";
import { useI18n } from "@/components/providers/I18nProvider";
import { formatDate, getInitials } from "@/lib/utils";
import { Badge, Card, PageHeader } from "@/components/ui/primitives";

interface AdminProfileUser {
  id: string;
  username: string;
  fullName: string;
  role: UserRole;
  status: "ACTIVE" | "INACTIVE" | "ARCHIVED";
  phone: string | null;
  email: string | null;
  lastLoginAt: string | null;
}

export function AdminProfileView({
  user,
  activeSessionsCount,
  managedAdminCount,
}: {
  user: AdminProfileUser;
  activeSessionsCount: number;
  managedAdminCount: number | null;
}) {
  const { t, locale } = useI18n();
  const isOwner = user.role === "OWNER";

  const detailRows = [
    { label: t.student.fullName, value: user.fullName, icon: User },
    { label: "Username", value: `@${user.username}`, icon: AtSign },
    { label: "Account Role", value: isOwner ? "Owner" : "Administrator", icon: isOwner ? Crown : ShieldCheck },
    { label: "Account Status", value: user.status === "ACTIVE" ? t.common.active : user.status, icon: Shield },
    { label: t.student.phone, value: user.phone || t.common.notSet, icon: Phone },
    { label: t.student.email, value: user.email || t.common.notSet, icon: Mail },
    {
      label: t.p2.students.lastLogin,
      value: user.lastLoginAt ? formatDate(user.lastLoginAt, locale) : t.p2.students.never,
      icon: CalendarDays,
    },
    { label: "Active Sessions", value: String(activeSessionsCount), icon: Laptop },
  ];

  return (
    <div className="mx-auto max-w-5xl space-y-6">
      <PageHeader
        title={t.nav.student.profile}
        subtitle={
          isOwner
            ? "Your executive Owner account identity and contact record at SVC."
            : "Your official Administrator account identity and contact record at SVC."
        }
        badge={
          <Badge variant={isOwner ? "gold" : "indigo"}>
            {isOwner ? (
              <>
                <Crown className="h-3 w-3" aria-hidden="true" />
                <span>Owner</span>
              </>
            ) : (
              <>
                <ShieldCheck className="h-3 w-3" aria-hidden="true" />
                <span>Administrator</span>
              </>
            )}
          </Badge>
        }
        action={
          <Link
            href="/admin/settings"
            className="inline-flex min-h-[40px] items-center gap-2 rounded-full border border-[#E2E8F0] bg-white px-4 py-1.5 text-xs font-bold text-[#0B1B5B] shadow-xs transition-all hover:border-[#0B1B5B]/30 hover:bg-[#F8FAFC] svc-focus"
          >
            <Settings className="h-3.5 w-3.5 text-[#0B1B5B]" aria-hidden="true" />
            <span>Edit In {t.nav.admin.settings}</span>
            <ArrowRight className="h-3.5 w-3.5 text-[#64748B]" aria-hidden="true" />
          </Link>
        }
      />

      <div className="grid grid-cols-1 gap-5 lg:grid-cols-12">
        {/* Identity Showcase Card */}
        <Card
          accent="gold"
          className="relative overflow-hidden p-6 lg:col-span-4 flex flex-col items-center justify-center text-center gap-4"
        >
          <div
            className="pointer-events-none absolute -top-12 h-32 w-32 rounded-full bg-[#F4B400]/16 blur-2xl"
            aria-hidden="true"
          />
          <div className="relative flex h-24 w-24 items-center justify-center rounded-3xl bg-svc-gradient text-3xl font-extrabold text-[#F4B400] shadow-lg ring-4 ring-[#F4B400]/22">
            {getInitials(user.fullName)}
          </div>
          <div className="relative space-y-1">
            <h2 className="text-xl font-extrabold tracking-tight capitalize text-[#0B1B5B]">
              {user.fullName}
            </h2>
            <p className="inline-flex items-center justify-center gap-1 rounded-full border border-[#E2E8F0] bg-[#F8FAFC] px-3 py-1 font-mono text-xs font-semibold text-[#475569]">
              @{user.username}
            </p>
          </div>
          <div className="relative flex flex-wrap items-center justify-center gap-2">
            <Badge variant={isOwner ? "gold" : "indigo"}>
              {isOwner ? "OWNER" : "ADMIN"}
            </Badge>
            <Badge variant={user.status === "ACTIVE" ? "success" : "danger"}>
              {user.status === "ACTIVE" ? t.common.active : user.status}
            </Badge>
          </div>
        </Card>

        {/* Personal & Account Information Card */}
        <Card accent="indigo" className="p-6 lg:col-span-8 space-y-5">
          <div className="flex flex-col items-center gap-1.5 text-center">
            <h2 className="text-base font-extrabold tracking-tight text-[#0B1B5B]">
              {t.student.personalInfo}
            </h2>
            <span
              className="h-0.5 w-10 rounded-full bg-gradient-to-r from-[#0B1B5B] via-[#F4B400] to-[#8B5CF6]"
              aria-hidden="true"
            />
          </div>

          <dl className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            {detailRows.map((row) => {
              const Icon = row.icon;
              return (
                <div
                  key={row.label}
                  className="rounded-xl border border-[#E2E8F0] bg-[#F8FAFC] p-3.5 text-center transition-colors hover:border-[#0B1B5B]/20 sm:text-left"
                >
                  <dt className="flex items-center justify-center gap-1.5 text-[11px] font-bold tracking-wide text-[#64748B] sm:justify-start">
                    <Icon className="h-3.5 w-3.5 text-[#0B1B5B]/70" aria-hidden="true" />
                    <span>{row.label}</span>
                  </dt>
                  <dd className="mt-1 text-sm font-bold text-[#0F172A] break-all">
                    {row.value}
                  </dd>
                </div>
              );
            })}
          </dl>

          <p className="rounded-xl border border-[#C7D2FE] bg-[#E0E7FF]/45 p-3.5 text-center text-xs font-medium text-[#0B1B5B]">
            To update your name, username, contact details, password, or active sessions, visit{" "}
            <Link href="/admin/settings" className="font-bold underline hover:text-[#1D4ED8]">
              {t.nav.admin.settings}
            </Link>
            .
          </p>
        </Card>

        {/* Institute Scope Card */}
        <Card className={isOwner ? "p-6 lg:col-span-6" : "p-6 lg:col-span-12"}>
          <div className="flex flex-col items-center gap-3 text-center">
            <div className="flex h-11 w-11 items-center justify-center rounded-2xl bg-[#0B1B5B] text-[#F4B400] shadow-xs">
              <Building2 className="h-5 w-5" aria-hidden="true" />
            </div>
            <div>
              <h2 className="text-base font-extrabold tracking-tight text-[#0B1B5B]">
                {t.admin.instituteInfo}
              </h2>
              <p className="mt-1 text-sm font-bold text-[#0F172A]">{t.brand.name}</p>
              <p className="text-xs text-[#64748B]">
                {t.brand.shortName} • {t.brand.tagline}
              </p>
            </div>
          </div>
        </Card>

        {/* Owner-Only Governance Summary (Never rendered for ADMIN) */}
        {isOwner && (
          <Card accent="gold" className="p-6 lg:col-span-6">
            <div className="flex flex-col items-center gap-3 text-center">
              <div className="flex h-11 w-11 items-center justify-center rounded-2xl border border-[#FDE68A] bg-gradient-to-br from-[#FEF3C7] to-white text-[#B45309] shadow-xs">
                <Crown className="h-5 w-5" aria-hidden="true" />
              </div>
              <div>
                <h2 className="text-base font-extrabold tracking-tight text-[#0B1B5B]">
                  Owner Governance
                </h2>
                <p className="mt-1 text-xs text-[#64748B]">
                  Managing{" "}
                  <strong className="text-[#0B1B5B] tabular-nums">
                    {managedAdminCount ?? 0}
                  </strong>{" "}
                  Administrator account{(managedAdminCount ?? 0) === 1 ? "" : "s"} with full institute oversight.
                </p>
              </div>
              <Link
                href="/admin/settings"
                className="inline-flex min-h-[38px] items-center gap-1.5 rounded-full border border-[#FDE68A] bg-[#FFFBEB] px-4 text-xs font-bold text-[#92400E] transition-colors hover:bg-[#FEF3C7] svc-focus"
              >
                <span>Manage Admin Accounts</span>
                <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
              </Link>
            </div>
          </Card>
        )}
      </div>
    </div>
  );
}
