"use client";

import React from "react";
import { cn } from "@/lib/utils";

/**
 * Reusable Royal Indigo & Gold hero banner tailored for each SVC portal role.
 * Lightweight CSS mesh & geometric arcs (zero heavy WebGL on operational pages).
 */
export function PortalHero({
  eyebrow,
  title,
  subtitle,
  avatar,
  meta,
  actions,
  accent = "student",
  className,
}: {
  eyebrow?: React.ReactNode;
  title: React.ReactNode;
  subtitle?: React.ReactNode;
  avatar?: React.ReactNode;
  meta?: React.ReactNode;
  actions?: React.ReactNode;
  accent?: "student" | "parent" | "teacher" | "admin" | "owner";
  className?: string;
}) {
  const accentGlow = {
    student: "from-[#8B5CF6]/25 via-transparent to-[#F4B400]/18",
    parent: "from-[#34D399]/22 via-transparent to-[#F4B400]/18",
    teacher: "from-[#38BDF8]/22 via-transparent to-[#F4B400]/18",
    admin: "from-[#F4B400]/22 via-transparent to-[#8B5CF6]/20",
    owner: "from-[#F4B400]/30 via-transparent to-[#FDE047]/15",
  };

  return (
    <section
      className={cn(
        "relative overflow-hidden rounded-2xl bg-svc-gradient-deep p-5 sm:p-6 lg:p-7 text-white shadow-[0_18px_42px_-16px_rgba(11,27,91,0.45)] border border-[#F4B400]/25 animate-svc-enter",
        className
      )}
    >
      {/* Subtle geometric accent layers */}
      <div
        className={cn(
          "pointer-events-none absolute inset-0 bg-gradient-to-br opacity-90",
          accentGlow[accent]
        )}
        aria-hidden="true"
      />
      <div
        className="pointer-events-none absolute -right-20 -top-20 h-64 w-64 rounded-full border border-[#F4B400]/15 bg-[#F4B400]/5 blur-2xl"
        aria-hidden="true"
      />
      <div
        className="pointer-events-none absolute inset-0 svc-dot-pattern opacity-30"
        aria-hidden="true"
      />

      <div className="relative z-10 flex flex-col gap-5 lg:flex-row lg:items-center lg:justify-between">
        <div className="flex items-start gap-4 min-w-0">
          {avatar && <div className="shrink-0">{avatar}</div>}
          <div className="min-w-0">
            {eyebrow && (
              <div className="mb-1.5 inline-flex items-center gap-1.5 rounded-full border border-[#F4B400]/35 bg-white/10 px-2.5 py-0.5 text-[11px] font-semibold text-[#FDE68A] backdrop-blur-xs">
                {eyebrow}
              </div>
            )}
            <h1 className="text-xl font-extrabold tracking-tight text-white sm:text-2xl lg:text-[26px] leading-tight">
              {title}
            </h1>
            {subtitle && (
              <p className="mt-1.5 max-w-2xl text-xs sm:text-sm text-[#E0E7FF]/85 leading-relaxed">
                {subtitle}
              </p>
            )}
          </div>
        </div>
        {actions && <div className="flex flex-wrap items-center gap-2.5 shrink-0">{actions}</div>}
      </div>

      {meta && (
        <div className="relative z-10 mt-5 pt-4 border-t border-white/12 flex flex-wrap items-center gap-2.5 sm:gap-3">
          {meta}
        </div>
      )}
    </section>
  );
}
