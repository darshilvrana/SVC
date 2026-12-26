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
        "relative overflow-hidden rounded-3xl bg-svc-gradient-deep p-5 sm:p-7 lg:p-8 text-white shadow-[0_22px_50px_-18px_rgba(11,27,91,0.52)] border border-[#F4B400]/28 animate-svc-enter",
        className
      )}
    >
      {/* Top Gold Hairline */}
      <span
        className="pointer-events-none absolute inset-x-0 top-0 h-[2px] bg-gradient-to-r from-transparent via-[#F4B400]/80 to-transparent"
        aria-hidden="true"
      />
      {/* Subtle geometric accent layers */}
      <div
        className={cn(
          "pointer-events-none absolute inset-0 bg-gradient-to-br opacity-90",
          accentGlow[accent]
        )}
        aria-hidden="true"
      />
      <div
        className="pointer-events-none absolute left-1/2 -top-24 h-64 w-64 -translate-x-1/2 rounded-full bg-[#F4B400]/12 blur-3xl"
        aria-hidden="true"
      />
      <div
        className="pointer-events-none absolute -right-16 -bottom-20 h-56 w-56 rounded-full bg-[#6366F1]/18 blur-3xl"
        aria-hidden="true"
      />
      <div
        className="pointer-events-none absolute inset-0 svc-dot-pattern opacity-25"
        aria-hidden="true"
      />

      <div className="relative z-10 flex flex-col items-center gap-5 text-center">
        <div className="flex flex-col items-center gap-3.5 min-w-0 max-w-2xl">
          {avatar && <div className="shrink-0">{avatar}</div>}
          <div className="min-w-0">
            {eyebrow && (
              <div className="mb-2 inline-flex items-center gap-1.5 rounded-full border border-[#F4B400]/45 bg-[#F4B400]/14 px-3 py-1 text-[11px] font-bold tracking-wide text-[#FDE68A] backdrop-blur-xs shadow-[0_0_20px_-6px_rgba(244,180,0,0.45)]">
                {eyebrow}
              </div>
            )}
            <h1 className="text-2xl font-extrabold tracking-tight capitalize text-white sm:text-3xl leading-tight">
              {title}
            </h1>
            {subtitle && (
              <p className="mx-auto mt-1.5 max-w-xl text-xs sm:text-sm text-[#E0E7FF]/85 leading-relaxed">
                {subtitle}
              </p>
            )}
          </div>
        </div>
        {actions && (
          <div className="flex flex-wrap items-center justify-center gap-2.5 sm:gap-3 shrink-0">
            {actions}
          </div>
        )}
      </div>

      {meta && (
        <div className="relative z-10 mt-6 pt-5">
          <div
            className="pointer-events-none absolute inset-x-4 top-0 h-px bg-gradient-to-r from-transparent via-white/20 to-transparent"
            aria-hidden="true"
          />
          <div className="flex flex-wrap items-center justify-center gap-2.5 sm:gap-3">
            {meta}
          </div>
        </div>
      )}
    </section>
  );
}
