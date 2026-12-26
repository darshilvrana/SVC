"use client";

import React from "react";
import { useRouter } from "next/navigation";
import { ArrowLeft } from "lucide-react";

/**
 * Role-aware Back pill for printable standalone routes (receipts, report cards).
 * Uses router.back() when browser history exists so users return to the exact
 * page they came from, with a safe fallbackHref for direct opens/bookmarks.
 */
export function BackHistoryPill({
  fallbackHref,
  label = "Back",
}: {
  fallbackHref: string;
  label?: string;
}) {
  const router = useRouter();

  function handleBack() {
    if (typeof window !== "undefined" && window.history.length > 1) {
      router.back();
    } else {
      router.push(fallbackHref);
    }
  }

  return (
    <button
      type="button"
      onClick={handleBack}
      className="group inline-flex min-h-[40px] items-center gap-2 rounded-full border border-[#E2E8F0] bg-white pl-1.5 pr-4 py-1 text-xs font-bold text-[#0B1B5B] shadow-[0_2px_8px_-2px_rgba(11,27,91,0.08)] transition-all duration-200 cursor-pointer hover:border-[#0B1B5B]/35 hover:shadow-[0_6px_16px_-4px_rgba(11,27,91,0.14)] svc-focus print:hidden"
    >
      <span className="flex h-7 w-7 items-center justify-center rounded-full bg-[#E0E7FF] text-[#0B1B5B] transition-colors group-hover:bg-[#0B1B5B] group-hover:text-[#F4B400]">
        <ArrowLeft
          className="h-3.5 w-3.5 transition-transform duration-200 group-hover:-translate-x-0.5"
          aria-hidden="true"
        />
      </span>
      <span>{label}</span>
    </button>
  );
}
