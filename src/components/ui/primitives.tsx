"use client";

import React from "react";
import Link from "next/link";
import { cn } from "@/lib/utils";
import { ArrowLeft, Info } from "lucide-react";

/* ---------------- Button ---------------- */
export interface ButtonProps extends React.ButtonHTMLAttributes<HTMLButtonElement> {
  variant?: "primary" | "gold" | "secondary" | "outline" | "ghost" | "danger";
  size?: "sm" | "md" | "lg";
  loading?: boolean;
}

export function Button({
  className,
  variant = "primary",
  size = "md",
  loading = false,
  disabled,
  children,
  ...props
}: ButtonProps) {
  const variants = {
    primary:
      "bg-[#0B1B5B] text-white hover:bg-[#132A7A] shadow-sm active:scale-[0.99]",
    gold: "bg-[#F4B400] text-[#0B1B5B] font-bold hover:bg-[#E0A500] shadow-[0_4px_14px_-4px_rgba(244,180,0,0.45)] active:scale-[0.99]",
    secondary:
      "bg-[#E0E7FF] text-[#0B1B5B] hover:bg-[#C7D2FE] active:scale-[0.99]",
    outline:
      "border border-[#CBD5E1] bg-white text-[#0F172A] hover:bg-[#F8FAFC] hover:border-[#0B1B5B]/40",
    ghost: "text-[#334155] hover:bg-[#E0E7FF]/50 hover:text-[#0B1B5B]",
    danger: "bg-[#DC2626] text-white hover:bg-[#B91C1C] shadow-sm",
  };

  const sizes = {
    sm: "min-h-[36px] px-3 py-1.5 text-xs rounded-lg gap-1.5",
    md: "min-h-[44px] px-4 py-2 text-sm rounded-xl gap-2",
    lg: "min-h-[48px] px-6 py-2.5 text-sm sm:text-base rounded-xl gap-2",
  };

  return (
    <button
      disabled={disabled || loading}
      className={cn(
        "inline-flex items-center justify-center font-semibold transition-all duration-150 cursor-pointer disabled:opacity-55 disabled:cursor-not-allowed svc-focus",
        variants[variant],
        sizes[size],
        className
      )}
      {...props}
    >
      {loading && (
        <span
          className="h-4 w-4 animate-spin rounded-full border-2 border-current border-t-transparent"
          aria-hidden="true"
        />
      )}
      {children}
    </button>
  );
}

/* ---------------- Card ---------------- */
export function Card({
  className,
  hoverable = false,
  accent,
  children,
  ...props
}: React.HTMLAttributes<HTMLDivElement> & {
  hoverable?: boolean;
  accent?: "indigo" | "gold" | "purple" | "subtle";
}) {
  const accentStyles = {
    indigo: "border-t-2 border-t-[#0B1B5B]",
    gold: "border-t-2 border-t-[#F4B400]",
    purple: "border-t-2 border-t-[#8B5CF6]",
    subtle: "bg-[#F8FAFC]/80 border-[#E2E8F0]",
  };

  return (
    <div
      className={cn(
        "svc-card p-5",
        hoverable && "svc-card-hover",
        accent && accentStyles[accent],
        className
      )}
      {...props}
    >
      {children}
    </div>
  );
}

/* ---------------- Badge ---------------- */
export function Badge({
  children,
  variant = "indigo",
  className,
}: {
  children: React.ReactNode;
  variant?: "indigo" | "gold" | "purple" | "success" | "warning" | "danger" | "neutral";
  className?: string;
}) {
  const styles = {
    indigo: "bg-[#E0E7FF] text-[#0B1B5B] border-[#C7D2FE]",
    gold: "bg-[#FEF3C7] text-[#92400E] border-[#FDE68A]",
    purple: "bg-[#EDE9FE] text-[#5B21B6] border-[#DDD6FE]",
    success: "bg-[#ECFDF5] text-[#065F46] border-[#A7F3D0]",
    warning: "bg-[#FFFBEB] text-[#92400E] border-[#FDE68A]",
    danger: "bg-[#FEF2F2] text-[#991B1B] border-[#FECACA]",
    neutral: "bg-[#F1F5F9] text-[#475569] border-[#E2E8F0]",
  };

  return (
    <span
      className={cn(
        "inline-flex items-center gap-1 rounded-full border px-2.5 py-0.5 text-[11px] font-semibold whitespace-nowrap",
        styles[variant],
        className
      )}
    >
      {children}
    </span>
  );
}

/* ---------------- Input ---------------- */
export const Input = React.forwardRef<
  HTMLInputElement,
  React.InputHTMLAttributes<HTMLInputElement> & { error?: boolean }
>(({ className, error, ...props }, ref) => (
  <input
    ref={ref}
    className={cn(
      "min-h-[44px] w-full rounded-xl border bg-white px-3.5 py-2 text-sm text-[#0F172A] placeholder:text-[#94A3B8] transition-colors outline-none",
      error
        ? "border-[#DC2626] focus:border-[#DC2626] focus:ring-2 focus:ring-[#DC2626]/20"
        : "border-[#CBD5E1] focus:border-[#0B1B5B] focus:ring-2 focus:ring-[#E0E7FF]",
      className
    )}
    {...props}
  />
));
Input.displayName = "Input";

/* ---------------- Progress Bar ---------------- */
export function ProgressBar({
  value,
  tone = "gold",
  className,
}: {
  value: number;
  tone?: "gold" | "indigo" | "purple" | "success";
  className?: string;
}) {
  const clamped = Math.max(0, Math.min(100, value));
  const fills = {
    gold: "bg-gradient-to-r from-[#F4B400] to-[#FBBF24]",
    indigo: "bg-gradient-to-r from-[#0B1B5B] to-[#3B82F6]",
    purple: "bg-gradient-to-r from-[#8B5CF6] to-[#6366F1]",
    success: "bg-gradient-to-r from-[#059669] to-[#10B981]",
  };

  return (
    <div
      className={cn("h-2.5 w-full overflow-hidden rounded-full bg-[#E2E8F0]", className)}
      role="progressbar"
      aria-valuenow={clamped}
      aria-valuemin={0}
      aria-valuemax={100}
    >
      <div
        className={cn("h-full rounded-full transition-all duration-700 ease-out", fills[tone])}
        style={{ width: `${clamped}%` }}
      />
    </div>
  );
}

/* ---------------- Page Header ---------------- */
export function PageHeader({
  title,
  subtitle,
  eyebrow,
  badge,
  action,
}: {
  title: string;
  subtitle?: string;
  eyebrow?: string;
  badge?: React.ReactNode;
  action?: React.ReactNode;
}) {
  return (
    <div className="mb-6 flex flex-col items-center gap-3 pb-4 text-center border-b border-[#E2E8F0]/80 sm:flex-row sm:items-end sm:justify-between sm:text-left animate-svc-fade">
      <div className="min-w-0 w-full sm:w-auto">
        {badge ? (
          <div className="mb-2 flex justify-center sm:justify-start">{badge}</div>
        ) : eyebrow ? (
          <p className="mb-1 text-[11px] font-bold uppercase tracking-[0.09em] text-[#D99B00]">
            {eyebrow}
          </p>
        ) : null}
        <h1 className="flex items-center justify-center gap-2.5 text-xl font-extrabold tracking-tight text-[#0B1B5B] sm:justify-start sm:text-2xl">
          <span
            className="hidden sm:inline-block h-6 w-1 rounded-full bg-gradient-to-b from-[#F4B400] to-[#0B1B5B]"
            aria-hidden="true"
          />
          <span className="truncate">{title}</span>
        </h1>
        {subtitle && (
          <p className="mx-auto mt-1.5 text-sm text-[#64748B] max-w-2xl leading-relaxed sm:mx-0">
            {subtitle}
          </p>
        )}
      </div>
      {action && (
        <div className="shrink-0 flex flex-wrap items-center justify-center gap-2 sm:justify-end">
          {action}
        </div>
      )}
    </div>
  );
}

/* ---------------- Empty State ---------------- */
export function EmptyState({
  icon,
  title,
  description,
  action,
  className,
}: {
  icon: React.ReactNode;
  title: string;
  description: string;
  action?: React.ReactNode;
  className?: string;
}) {
  return (
    <div
      className={cn(
        "relative overflow-hidden flex flex-col items-center justify-center rounded-2xl border border-[#E2E8F0] bg-gradient-to-b from-white via-[#F8FAFC] to-[#F1F5F9]/70 px-6 py-12 text-center shadow-[0_2px_10px_-4px_rgba(11,27,91,0.06)]",
        className
      )}
    >
      <div
        className="pointer-events-none absolute -top-10 h-28 w-28 rounded-full bg-[#E0E7FF]/70 blur-2xl"
        aria-hidden="true"
      />
      <div className="relative mb-4 flex h-14 w-14 items-center justify-center rounded-2xl border border-[#C7D2FE] bg-gradient-to-br from-[#E0E7FF] to-white text-[#0B1B5B] shadow-sm">
        {icon}
      </div>
      <h3 className="relative text-base font-bold text-[#0B1B5B]">{title}</h3>
      <p className="relative mt-1.5 max-w-md text-xs text-[#64748B] sm:text-sm leading-relaxed">
        {description}
      </p>
      {action && <div className="relative mt-5">{action}</div>}
    </div>
  );
}

/* ---------------- Phase Readiness Banner ---------------- */
export function PhaseBanner({
  badge,
  note,
  className,
}: {
  badge: string;
  note: string;
  className?: string;
}) {
  return (
    <div
      className={cn(
        "mb-6 flex items-start gap-3 rounded-xl border border-[#FDE68A] bg-[#FFFBEB] px-4 py-3 text-xs text-[#78350F] sm:text-sm",
        className
      )}
    >
      <Info className="mt-0.5 h-4 w-4 shrink-0 text-[#D97706]" aria-hidden="true" />
      <div>
        <span className="font-bold text-[#92400E]">{badge}:</span> {note}
      </div>
    </div>
  );
}

/* ---------------- Stat Card ---------------- */
export function StatCard({
  label,
  value,
  sublabel,
  icon,
  accent = "indigo",
  className,
}: {
  label: string;
  value: React.ReactNode;
  sublabel?: string;
  icon: React.ReactNode;
  accent?: "indigo" | "gold" | "purple" | "success" | "warning";
  className?: string;
}) {
  const iconBg = {
    indigo: "bg-[#E0E7FF] text-[#0B1B5B]",
    gold: "bg-[#FEF3C7] text-[#B45309]",
    purple: "bg-[#EDE9FE] text-[#6D28D9]",
    success: "bg-[#ECFDF5] text-[#047857]",
    warning: "bg-[#FFFBEB] text-[#B45309]",
  };

  return (
    <div
      data-svc-stagger
      className={cn("svc-card svc-card-hover p-5 flex items-start justify-between gap-3", className)}
    >
      <div className="min-w-0">
        <p className="text-xs font-medium text-[#64748B] truncate">{label}</p>
        <div className="mt-1.5 text-2xl font-bold tracking-tight text-[#0F172A]">
          {value}
        </div>
        {sublabel && <p className="mt-1 text-xs text-[#64748B]">{sublabel}</p>}
      </div>
      <div
        className={cn(
          "flex h-11 w-11 shrink-0 items-center justify-center rounded-xl",
          iconBg[accent]
        )}
      >
        {icon}
      </div>
    </div>
  );
}

/* ---------------- Skeleton ---------------- */
export function Skeleton({ className }: { className?: string }) {
  return <div className={cn("svc-skeleton rounded-lg", className)} aria-hidden="true" />;
}

export function SkeletonCard({ className }: { className?: string }) {
  return (
    <div className={cn("svc-card p-5 space-y-3", className)} aria-hidden="true">
      <div className="flex items-center justify-between gap-3">
        <Skeleton className="h-3.5 w-24" />
        <Skeleton className="h-9 w-9 rounded-xl" />
      </div>
      <Skeleton className="h-7 w-28" />
      <Skeleton className="h-3 w-36" />
    </div>
  );
}

/* ---------------- Responsive Table Shell ---------------- */
export function TableShell({
  children,
  className,
}: {
  children: React.ReactNode;
  className?: string;
}) {
  return (
    <div
      className={cn(
        "svc-card overflow-hidden p-0",
        className
      )}
    >
      <div className="svc-scrollbar-light overflow-x-auto">
        {children}
      </div>
    </div>
  );
}

/* ---------------- Back Pill Button (Unified Site-Wide) ---------------- */
export function BackPill({
  href,
  label,
  className,
}: {
  href: string;
  label: string;
  className?: string;
}) {
  return (
    <Link
      href={href}
      className={cn(
        "group inline-flex min-h-[42px] items-center gap-2.5 rounded-full border border-[#E2E8F0] bg-white py-1.5 pl-1.5 pr-4 text-xs font-semibold text-[#0B1B5B] shadow-[0_2px_10px_-2px_rgba(11,27,91,0.08)] transition-all duration-200 hover:border-[#0B1B5B]/30 hover:bg-[#F8FAFC] hover:shadow-[0_6px_16px_-4px_rgba(11,27,91,0.14)] active:scale-[0.98] svc-focus",
        className
      )}
    >
      <span className="flex h-7 w-7 items-center justify-center rounded-full bg-[#E0E7FF] text-[#0B1B5B] transition-all duration-200 group-hover:bg-[#0B1B5B] group-hover:text-[#F4B400]">
        <ArrowLeft
          className="h-3.5 w-3.5 transition-transform duration-200 group-hover:-translate-x-0.5"
          aria-hidden="true"
        />
      </span>
      <span>{label}</span>
    </Link>
  );
}
