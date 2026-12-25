"use client";

import React, { useId } from "react";

export function ProgressRing({
  value,
  size = 140,
  strokeWidth = 11,
  color = "#F4B400",
  colorEnd,
  trackColor = "rgba(11, 27, 91, 0.08)",
  label,
  sublabel,
  variant = "light",
}: {
  value: number;
  size?: number;
  strokeWidth?: number;
  color?: string;
  colorEnd?: string;
  trackColor?: string;
  label?: string;
  sublabel?: string;
  variant?: "light" | "dark";
}) {
  const uid = useId().replace(/:/g, "");
  const gradId = `svc-ring-${uid}`;
  const glowId = `svc-glow-${uid}`;

  const clamped = Math.max(0, Math.min(100, Number.isFinite(value) ? value : 0));
  const radius = (size - strokeWidth) / 2;
  const circumference = 2 * Math.PI * radius;
  const offset = circumference - (clamped / 100) * circumference;

  // Strict inner safe width so labels (including EN/GU/HI) never touch the stroke
  const innerDiameter = Math.max(48, size - strokeWidth * 2 - 14);
  const safeTextWidth = Math.floor(innerDiameter * 0.84);

  const endStop = colorEnd ?? (variant === "dark" ? "#FDE047" : "#F4B400");
  const track = variant === "dark" ? "rgba(255, 255, 255, 0.14)" : trackColor;

  return (
    <div
      className="relative inline-flex items-center justify-center select-none"
      style={{ width: size, height: size }}
    >
      {/* Subtle ambient outer halo */}
      <div
        className="pointer-events-none absolute inset-2 rounded-full blur-xl opacity-25 transition-opacity duration-500"
        style={{ background: `radial-gradient(circle, ${color} 0%, transparent 70%)` }}
        aria-hidden="true"
      />
      <svg
        width={size}
        height={size}
        className="-rotate-90 drop-shadow-[0_4px_12px_rgba(11,27,91,0.14)]"
        aria-hidden="true"
      >
        <defs>
          <linearGradient id={gradId} x1="0%" y1="0%" x2="100%" y2="100%">
            <stop offset="0%" stopColor={color} />
            <stop offset="100%" stopColor={endStop} />
          </linearGradient>
          <filter id={glowId} x="-20%" y="-20%" width="140%" height="140%">
            <feGaussianBlur stdDeviation="2" result="blur" />
            <feMerge>
              <feMergeNode in="blur" />
              <feMergeNode in="SourceGraphic" />
            </feMerge>
          </filter>
        </defs>

        {/* Subtle decorative inner hairline */}
        <circle
          cx={size / 2}
          cy={size / 2}
          r={Math.max(4, radius - strokeWidth * 0.85)}
          fill="none"
          stroke={variant === "dark" ? "rgba(255,255,255,0.08)" : "rgba(11,27,91,0.06)"}
          strokeWidth={1}
          strokeDasharray="3 5"
        />

        {/* Track */}
        <circle
          cx={size / 2}
          cy={size / 2}
          r={radius}
          fill="none"
          stroke={track}
          strokeWidth={strokeWidth}
        />

        {/* Animated Gradient Arc */}
        <circle
          cx={size / 2}
          cy={size / 2}
          r={radius}
          fill="none"
          stroke={`url(#${gradId})`}
          strokeWidth={strokeWidth}
          strokeLinecap="round"
          strokeDasharray={circumference}
          strokeDashoffset={offset}
          filter={clamped > 0 ? `url(#${glowId})` : undefined}
          style={{ transition: "stroke-dashoffset 0.9s cubic-bezier(0.22, 1, 0.36, 1)" }}
        />
      </svg>

      <div
        className="absolute flex flex-col items-center justify-center text-center"
        style={{ width: safeTextWidth }}
      >
        <span
          className={`tabular-nums font-extrabold tracking-tight leading-none ${
            size >= 140 ? "text-[1.75rem]" : size >= 118 ? "text-2xl" : "text-xl"
          } ${variant === "dark" ? "text-white" : "text-[#0B1B5B]"}`}
        >
          {clamped}%
        </span>
        {label && (
          <span
            className={`mt-1 text-[8.5px] sm:text-[9px] font-bold uppercase tracking-[0.06em] leading-[1.2] break-words ${
              variant === "dark" ? "text-[#FDE68A]" : "text-[#64748B]"
            }`}
          >
            {label}
          </span>
        )}
        {sublabel && (
          <span
            className={`mt-0.5 text-[9px] font-medium leading-tight ${
              variant === "dark" ? "text-[#CBD5E1]" : "text-[#94A3B8]"
            }`}
          >
            {sublabel}
          </span>
        )}
      </div>
    </div>
  );
}
