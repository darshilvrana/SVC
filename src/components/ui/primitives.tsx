"use client";

import React from "react";
import Link from "next/link";
import { cn } from "@/lib/utils";
import { ArrowLeft, ChevronRight, Info } from "lucide-react";

/* ---------------- Button ---------------- */
export interface ButtonProps extends React.ButtonHTMLAttributes<HTMLButtonElement> {
  variant?: "primary" | "gold" | "secondary" | "outline" | "ghost" | "danger" | "link";
  size?: "sm" | "md" | "lg" | "icon";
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
      "bg-[#0B1B5B] text-white hover:bg-[#132A7A] shadow-[0_2px_8px_-2px_rgba(11,27,91,0.32)] active:scale-[0.985]",
    gold: "bg-[#F4B400] text-[#0B1B5B] font-bold hover:bg-[#E0A500] shadow-[0_6px_16px_-6px_rgba(244,180,0,0.48)] active:scale-[0.985]",
    secondary:
      "bg-[#E0E7FF] text-[#0B1B5B] hover:bg-[#C7D2FE] active:scale-[0.985]",
    outline:
      "border border-[#CBD5E1] bg-white text-[#0F172A] hover:bg-[#F8FAFC] hover:border-[#0B1B5B]/40 active:scale-[0.985]",
    ghost: "text-[#334155] hover:bg-[#E0E7FF]/55 hover:text-[#0B1B5B]",
    danger: "bg-[#DC2626] text-white hover:bg-[#B91C1C] shadow-[0_2px_8px_-2px_rgba(220,38,38,0.32)] active:scale-[0.985]",
    link: "text-[#0B1B5B] underline-offset-4 hover:underline hover:text-[#162E88] px-1 min-h-[36px]",
  };

  const sizes = {
    sm: "min-h-[38px] px-3 py-1.5 text-xs rounded-lg gap-1.5",
    md: "min-h-[44px] px-4 py-2 text-sm rounded-xl gap-2",
    lg: "min-h-[48px] px-6 py-2.5 text-sm sm:text-base rounded-xl gap-2",
    icon: "h-11 w-11 shrink-0 rounded-xl p-0",
  };

  return (
    <button
      disabled={disabled || loading}
      aria-busy={loading || undefined}
      className={cn(
        "relative inline-flex items-center justify-center font-semibold transition-[background-color,border-color,color,box-shadow,transform] duration-[var(--svc-dur-fast)] cursor-pointer disabled:opacity-55 disabled:cursor-not-allowed disabled:active:scale-100 svc-focus",
        variants[variant],
        variant !== "link" && sizes[size],
        className
      )}
      {...props}
    >
      {loading && (
        <span
          className="h-4 w-4 shrink-0 animate-spin rounded-full border-2 border-current border-t-transparent"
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
  variant = "default",
  children,
  ...props
}: React.HTMLAttributes<HTMLDivElement> & {
  hoverable?: boolean;
  accent?: "indigo" | "gold" | "purple" | "subtle";
  variant?: "default" | "elevated" | "interactive" | "highlight" | "compact";
}) {
  const accentStyles = {
    indigo: "border-t-2 border-t-[#0B1B5B]",
    gold: "border-t-2 border-t-[#F4B400]",
    purple: "border-t-2 border-t-[#8B5CF6]",
    subtle: "bg-[#F8FAFC]/85 border-[#E2E8F0]",
  };

  const variantStyles = {
    default: "p-5",
    elevated: "p-5 shadow-[var(--svc-shadow-md)] border-[#CBD5E1]/70",
    interactive: "p-5 svc-card-hover cursor-pointer",
    highlight: "p-5 border-[#F4B400]/50 bg-gradient-to-br from-[#FFFBEB] via-white to-[#FEF3C7]/40",
    compact: "p-3.5 sm:p-4",
  };

  return (
    <div
      className={cn(
        "svc-card",
        variantStyles[variant],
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
  size = "md",
  className,
}: {
  children: React.ReactNode;
  variant?: "indigo" | "primary" | "gold" | "purple" | "success" | "warning" | "danger" | "info" | "neutral";
  size?: "sm" | "md";
  className?: string;
}) {
  const styles = {
    indigo: "bg-[#E0E7FF] text-[#0B1B5B] border-[#C7D2FE]",
    primary: "bg-[#0B1B5B] text-white border-[#0B1B5B]",
    gold: "bg-[#FEF3C7] text-[#92400E] border-[#FDE68A]",
    purple: "bg-[#EDE9FE] text-[#5B21B6] border-[#DDD6FE]",
    success: "bg-[#ECFDF5] text-[#065F46] border-[#A7F3D0]",
    warning: "bg-[#FFFBEB] text-[#92400E] border-[#FDE68A]",
    danger: "bg-[#FEF2F2] text-[#991B1B] border-[#FECACA]",
    info: "bg-[#EFF6FF] text-[#1D4ED8] border-[#BFDBFE]",
    neutral: "bg-[#F1F5F9] text-[#475569] border-[#E2E8F0]",
  };

  const sizeStyles = {
    sm: "px-2 py-0.5 text-[10px]",
    md: "px-2.5 py-0.5 text-[11px]",
  };

  return (
    <span
      className={cn(
        "inline-flex items-center gap-1 rounded-full border font-semibold whitespace-nowrap leading-tight",
        sizeStyles[size],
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
    aria-invalid={error || undefined}
    className={cn(
      "min-h-[44px] w-full rounded-xl border bg-white px-3.5 py-2 text-sm text-[#0F172A] placeholder:text-[#94A3B8] transition-[border-color,box-shadow] duration-[var(--svc-dur-fast)] outline-none",
      error
        ? "border-[#DC2626] focus:border-[#DC2626] focus:ring-2 focus:ring-[#DC2626]/20"
        : "border-[#CBD5E1] hover:border-[#0B1B5B]/35 focus:border-[#0B1B5B] focus:ring-2 focus:ring-[#E0E7FF]",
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
  label,
}: {
  value: number;
  tone?: "gold" | "indigo" | "purple" | "success";
  className?: string;
  label?: string;
}) {
  const clamped = Math.max(0, Math.min(100, Number.isFinite(value) ? value : 0));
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
      aria-label={label}
      aria-valuenow={clamped}
      aria-valuemin={0}
      aria-valuemax={100}
    >
      <div
        className={cn("h-full rounded-full transition-all duration-500 ease-out", fills[tone])}
        style={{ width: `${clamped}%` }}
      />
    </div>
  );
}

/* ---------------- Page Header ---------------- */
export interface BreadcrumbItem {
  label: string;
  href?: string;
}

export function PageHeader({
  title,
  subtitle,
  eyebrow,
  badge,
  icon,
  breadcrumbs,
  action,
}: {
  title: string;
  subtitle?: string;
  eyebrow?: string;
  badge?: React.ReactNode;
  icon?: React.ReactNode;
  breadcrumbs?: BreadcrumbItem[];
  action?: React.ReactNode;
}) {
  return (
    <header className="mb-6 flex flex-col items-center gap-3 pb-4 text-center border-b border-[#E2E8F0]/85 animate-svc-fade">
      {breadcrumbs && breadcrumbs.length > 0 && (
        <nav aria-label="Breadcrumb" className="flex flex-wrap items-center justify-center gap-1 text-[11px] font-medium text-[#64748B]">
          {breadcrumbs.map((crumb, idx) => (
            <React.Fragment key={`${crumb.label}-${idx}`}>
              {idx > 0 && <ChevronRight className="h-3 w-3 text-[#94A3B8]" aria-hidden="true" />}
              {crumb.href ? (
                <Link href={crumb.href} className="hover:text-[#0B1B5B] hover:underline svc-focus rounded">
                  {crumb.label}
                </Link>
              ) : (
                <span className="font-semibold text-[#0B1B5B]">{crumb.label}</span>
              )}
            </React.Fragment>
          ))}
        </nav>
      )}
      <div className="min-w-0 w-full">
        {badge ? (
          <div className="mb-2 flex justify-center">{badge}</div>
        ) : eyebrow ? (
          <p className="mb-1 svc-micro text-[#B45309]">{eyebrow}</p>
        ) : null}
        <h1 className="svc-h2 flex flex-wrap items-center justify-center gap-2.5 text-[#0B1B5B]">
          {icon && (
            <span className="inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-[#E0E7FF] text-[#0B1B5B]">
              {icon}
            </span>
          )}
          <span className="break-words">{title}</span>
        </h1>
        {subtitle && (
          <p className="mx-auto mt-1.5 max-w-2xl text-xs sm:text-sm text-[#64748B] leading-relaxed text-pretty">
            {subtitle}
          </p>
        )}
      </div>
      {action && (
        <div className="shrink-0 flex flex-wrap items-center justify-center gap-2">
          {action}
        </div>
      )}
    </header>
  );
}

/* ---------------- Empty State ---------------- */
export function EmptyState({
  icon,
  title,
  description,
  action,
  secondaryAction,
  className,
}: {
  icon: React.ReactNode;
  title: string;
  description: string;
  action?: React.ReactNode;
  secondaryAction?: React.ReactNode;
  className?: string;
}) {
  return (
    <div
      className={cn(
        "relative overflow-hidden flex flex-col items-center justify-center rounded-2xl border border-[#E2E8F0] bg-gradient-to-b from-white via-[#F8FAFC] to-[#F1F5F9]/75 px-5 py-10 sm:px-6 sm:py-12 text-center shadow-[var(--svc-shadow-xs)]",
        className
      )}
    >
      <div
        className="svc-glow-indigo pointer-events-none absolute -top-12 h-36 w-36 rounded-full opacity-55"
        aria-hidden="true"
      />
      <div className="relative mb-4 flex h-14 w-14 items-center justify-center rounded-2xl border border-[#C7D2FE] bg-gradient-to-br from-[#E0E7FF] to-white text-[#0B1B5B] shadow-xs">
        {icon}
      </div>
      <h3 className="relative svc-h3 text-[#0B1B5B]">{title}</h3>
      <p className="relative mt-1.5 max-w-md text-xs text-[#64748B] sm:text-sm leading-relaxed text-pretty">
        {description}
      </p>
      {(action || secondaryAction) && (
        <div className="relative mt-5 flex flex-wrap items-center justify-center gap-2.5">
          {action}
          {secondaryAction}
        </div>
      )}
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
  trend,
  loading = false,
  className,
}: {
  label: string;
  value: React.ReactNode;
  sublabel?: string;
  icon: React.ReactNode;
  accent?: "indigo" | "gold" | "purple" | "success" | "warning";
  trend?: { value: string; tone?: "up" | "down" | "neutral" };
  loading?: boolean;
  className?: string;
}) {
  if (loading) return <SkeletonCard className={className} />;

  const iconBg = {
    indigo: "bg-[#E0E7FF] text-[#0B1B5B]",
    gold: "bg-[#FEF3C7] text-[#B45309]",
    purple: "bg-[#EDE9FE] text-[#6D28D9]",
    success: "bg-[#ECFDF5] text-[#047857]",
    warning: "bg-[#FFFBEB] text-[#B45309]",
  };

  const trendTone = {
    up: "bg-[#ECFDF5] text-[#047857] border-[#A7F3D0]",
    down: "bg-[#FEF2F2] text-[#B91C1C] border-[#FECACA]",
    neutral: "bg-[#F1F5F9] text-[#475569] border-[#E2E8F0]",
  };

  return (
    <div
      data-svc-stagger
      className={cn(
        "svc-card svc-card-hover p-4 sm:p-5 flex items-start justify-between gap-3",
        className
      )}
    >
      <div className="min-w-0 flex-1">
        <p className="text-xs font-semibold text-[#64748B] truncate">{label}</p>
        <div className="mt-1.5 flex flex-wrap items-baseline gap-2">
          <div className="svc-num text-xl sm:text-2xl font-extrabold tracking-tight text-[#0F172A]">
            {value}
          </div>
          {trend && (
            <span
              className={cn(
                "inline-flex items-center rounded-full border px-2 py-0.5 text-[10px] font-bold leading-none",
                trendTone[trend.tone ?? "neutral"]
              )}
            >
              {trend.value}
            </span>
          )}
        </div>
        {sublabel && <p className="mt-1 text-xs text-[#64748B] leading-snug">{sublabel}</p>}
      </div>
      <div
        className={cn(
          "flex h-10 w-10 sm:h-11 sm:w-11 shrink-0 items-center justify-center rounded-xl",
          iconBg[accent]
        )}
      >
        {icon}
      </div>
    </div>
  );
}

/* ---------------- Skeleton Suite ---------------- */
export function Skeleton({ className }: { className?: string }) {
  return <div className={cn("svc-skeleton rounded-lg", className)} aria-hidden="true" />;
}

export function SkeletonText({
  lines = 3,
  className,
}: {
  lines?: number;
  className?: string;
}) {
  return (
    <div className={cn("space-y-2.5", className)} aria-hidden="true">
      {Array.from({ length: lines }).map((_, idx) => (
        <Skeleton
          key={idx}
          className={cn("h-3.5", idx === lines - 1 ? "w-2/3" : "w-full")}
        />
      ))}
    </div>
  );
}

export function SkeletonCard({ className }: { className?: string }) {
  return (
    <div className={cn("svc-card p-5 space-y-3", className)} aria-hidden="true">
      <div className="flex items-center justify-between gap-3">
        <Skeleton className="h-3.5 w-24" />
        <Skeleton className="h-10 w-10 rounded-xl" />
      </div>
      <Skeleton className="h-7 w-28" />
      <Skeleton className="h-3 w-36" />
    </div>
  );
}

export function SkeletonTable({
  rows = 4,
  cols = 4,
  className,
}: {
  rows?: number;
  cols?: number;
  className?: string;
}) {
  return (
    <div className={cn("svc-card overflow-hidden p-0", className)} aria-hidden="true">
      <div className="border-b border-[#E2E8F0] bg-[#F8FAFC] px-4 py-3 grid gap-3" style={{ gridTemplateColumns: `repeat(${cols}, minmax(0, 1fr))` }}>
        {Array.from({ length: cols }).map((_, idx) => (
          <Skeleton key={idx} className="h-3.5 w-20" />
        ))}
      </div>
      <div className="divide-y divide-[#E2E8F0]">
        {Array.from({ length: rows }).map((_, rIdx) => (
          <div key={rIdx} className="px-4 py-3.5 grid gap-3" style={{ gridTemplateColumns: `repeat(${cols}, minmax(0, 1fr))` }}>
            {Array.from({ length: cols }).map((_, cIdx) => (
              <Skeleton key={cIdx} className={cn("h-4", cIdx === 0 ? "w-4/5" : "w-3/5")} />
            ))}
          </div>
        ))}
      </div>
    </div>
  );
}

export function SkeletonList({
  items = 3,
  className,
}: {
  items?: number;
  className?: string;
}) {
  return (
    <div className={cn("space-y-3", className)} aria-hidden="true">
      {Array.from({ length: items }).map((_, idx) => (
        <div key={idx} className="svc-card flex items-center gap-3.5 p-4">
          <Skeleton className="h-10 w-10 shrink-0 rounded-xl" />
          <div className="flex-1 space-y-2">
            <Skeleton className="h-3.5 w-1/2" />
            <Skeleton className="h-3 w-4/5" />
          </div>
        </div>
      ))}
    </div>
  );
}

/* ---------------- Responsive Table Shell ---------------- */
export function TableShell({
  children,
  mobileCards,
  className,
}: {
  children: React.ReactNode;
  mobileCards?: React.ReactNode;
  className?: string;
}) {
  if (mobileCards) {
    return (
      <>
        <div className="space-y-3 md:hidden">{mobileCards}</div>
        <div className={cn("hidden md:block svc-card overflow-hidden p-0", className)}>
          <div className="svc-scrollbar-light overflow-x-auto">{children}</div>
        </div>
      </>
    );
  }
  return (
    <div className={cn("svc-card overflow-hidden p-0", className)}>
      <div className="svc-scrollbar-light overflow-x-auto">{children}</div>
    </div>
  );
}

/* ---------------- Segmented Tabs ---------------- */
export interface TabItem<T extends string = string> {
  key: T;
  label: string;
  icon?: React.ReactNode;
  count?: number;
}

export function Tabs<T extends string>({
  items,
  value,
  onChange,
  ariaLabel = "Tabs",
  className,
}: {
  items: TabItem<T>[];
  value: T;
  onChange: (next: T) => void;
  ariaLabel?: string;
  className?: string;
}) {
  const handleKeyDown = (e: React.KeyboardEvent<HTMLDivElement>) => {
    const idx = items.findIndex((item) => item.key === value);
    if (idx < 0) return;
    if (e.key === "ArrowRight") {
      e.preventDefault();
      onChange(items[(idx + 1) % items.length].key);
    } else if (e.key === "ArrowLeft") {
      e.preventDefault();
      onChange(items[(idx - 1 + items.length) % items.length].key);
    }
  };

  const mobileCols =
    items.length === 2 ? "grid-cols-2" : items.length === 3 ? "grid-cols-3" : "grid-cols-2";

  return (
    <div
      role="tablist"
      aria-label={ariaLabel}
      onKeyDown={handleKeyDown}
      className={cn(
        "grid gap-1.5 rounded-2xl border border-[#E2E8F0] bg-[#F1F5F9]/90 p-1.5 sm:inline-flex sm:w-auto sm:flex-wrap sm:items-center",
        mobileCols,
        className
      )}
    >
      {items.map((item) => {
        const active = value === item.key;
        return (
          <button
            key={item.key}
            type="button"
            role="tab"
            aria-selected={active}
            tabIndex={active ? 0 : -1}
            onClick={() => onChange(item.key)}
            className={cn(
              "inline-flex min-h-[42px] w-full items-center justify-center gap-1.5 rounded-xl px-3 text-xs font-bold transition-[background-color,color,box-shadow] duration-[var(--svc-dur-fast)] cursor-pointer svc-focus sm:min-h-[38px] sm:w-auto sm:px-4",
              active
                ? "bg-[#0B1B5B] text-white shadow-[0_6px_16px_-8px_rgba(11,27,91,0.5)]"
                : "text-[#475569] hover:bg-white/85 hover:text-[#0B1B5B]"
            )}
          >
            {item.icon}
            <span className="truncate">{item.label}</span>
            {typeof item.count === "number" && item.count > 0 && (
              <span
                className={cn(
                  "svc-num shrink-0 rounded-full px-1.5 py-0.5 text-[10px] font-extrabold leading-none",
                  active ? "bg-[#F4B400] text-[#0B1B5B]" : "bg-[#E0E7FF] text-[#0B1B5B]"
                )}
              >
                {item.count}
              </span>
            )}
          </button>
        );
      })}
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
        "group inline-flex min-h-[42px] items-center gap-2.5 rounded-full border border-[#E2E8F0] bg-white py-1.5 pl-1.5 pr-4 text-xs font-semibold text-[#0B1B5B] shadow-[var(--svc-shadow-xs)] transition-[border-color,background-color,box-shadow,transform] duration-[var(--svc-dur-base)] hover:border-[#0B1B5B]/30 hover:bg-[#F8FAFC] hover:shadow-[var(--svc-shadow-md)] active:scale-[0.98] svc-focus",
        className
      )}
    >
      <span className="flex h-7 w-7 items-center justify-center rounded-full bg-[#E0E7FF] text-[#0B1B5B] transition-colors duration-[var(--svc-dur-base)] group-hover:bg-[#0B1B5B] group-hover:text-[#F4B400]">
        <ArrowLeft
          className="h-3.5 w-3.5 transition-transform duration-[var(--svc-dur-base)] group-hover:-translate-x-0.5"
          aria-hidden="true"
        />
      </span>
      <span>{label}</span>
    </Link>
  );
}
