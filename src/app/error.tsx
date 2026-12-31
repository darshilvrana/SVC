"use client";

import React, { useEffect } from "react";
import Link from "next/link";
import { AlertTriangle, Home, RotateCcw } from "lucide-react";
import { SvcLogo } from "@/components/brand/SvcLogo";

export default function GlobalErrorBoundary({
  error,
  reset,
}: {
  error: Error & { digest?: string };
  reset: () => void;
}) {
  useEffect(() => {
    // Log only a safe non-secret digest reference in client console
    if (error?.digest) {
      console.error("SVC view error digest:", error.digest);
    }
  }, [error]);

  return (
    <main className="relative flex min-h-dvh items-center justify-center overflow-hidden bg-[#F8FAFC] px-4 py-10">
      <div
        className="svc-glow-indigo pointer-events-none absolute -top-24 -left-24 h-72 w-72 rounded-full"
        aria-hidden="true"
      />
      <div
        className="svc-glow-gold pointer-events-none absolute -bottom-24 -right-24 h-72 w-72 rounded-full"
        aria-hidden="true"
      />

      <section
        role="alert"
        aria-live="assertive"
        className="relative z-10 w-full max-w-md rounded-3xl border border-[#E2E8F0] bg-white p-6 text-center shadow-[0_18px_42px_-16px_rgba(11,27,91,0.18)] sm:p-8 animate-svc-enter"
      >
        <div className="mb-5 flex justify-center">
          <SvcLogo variant="dark" showTagline />
        </div>

        <div className="mx-auto mb-4 flex h-14 w-14 items-center justify-center rounded-2xl border border-[#FECACA] bg-[#FEF2F2] text-[#DC2626]">
          <AlertTriangle className="h-7 w-7" aria-hidden="true" />
        </div>

        <h1 className="svc-h2 text-[#0B1B5B]">Something Went Wrong</h1>
        <p className="mt-2 text-xs leading-relaxed text-[#64748B] sm:text-sm">
          We ran into an unexpected display error. Your data is safe. Please try again or return to the SVC home page.
        </p>

        {error?.digest && (
          <p className="mt-3 inline-flex items-center rounded-full border border-[#E2E8F0] bg-[#F8FAFC] px-3 py-1 font-mono text-[10.5px] font-semibold text-[#64748B]">
            Ref: {error.digest}
          </p>
        )}

        <div className="mt-6 grid grid-cols-1 gap-2.5 sm:grid-cols-2">
          <button
            type="button"
            onClick={() => reset()}
            className="inline-flex min-h-[44px] items-center justify-center gap-2 rounded-xl bg-[#F4B400] px-4 text-sm font-bold text-[#0B1B5B] shadow-[0_8px_20px_-8px_rgba(244,180,0,0.55)] transition-colors hover:bg-[#E0A500] cursor-pointer svc-focus"
          >
            <RotateCcw className="h-4 w-4" aria-hidden="true" />
            <span>Try Again</span>
          </button>
          <Link
            href="/"
            className="inline-flex min-h-[44px] items-center justify-center gap-2 rounded-xl border border-[#CBD5E1] bg-white px-4 text-sm font-semibold text-[#0B1B5B] transition-colors hover:bg-[#EEF2FF]/60 svc-focus"
          >
            <Home className="h-4 w-4" aria-hidden="true" />
            <span>SVC Home</span>
          </Link>
        </div>
      </section>
    </main>
  );
}
