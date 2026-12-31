import Link from "next/link";
import { ArrowLeft, Compass, Home } from "lucide-react";
import { SvcLogo } from "@/components/brand/SvcLogo";

export default function NotFoundPage() {
  return (
    <main className="relative flex min-h-dvh items-center justify-center overflow-hidden bg-svc-gradient-deep px-4 py-10 text-white">
      <div
        className="pointer-events-none absolute inset-0 svc-dot-pattern opacity-20"
        aria-hidden="true"
      />
      <div
        className="svc-glow-gold pointer-events-none absolute -top-24 left-1/2 h-80 w-80 -translate-x-1/2 rounded-full"
        aria-hidden="true"
      />

      <section className="relative z-10 w-full max-w-md rounded-3xl border border-white/15 bg-white/8 p-6 text-center shadow-[0_24px_60px_-20px_rgba(0,0,0,0.45)] sm:p-8 animate-svc-enter">
        <div className="mb-5 flex justify-center">
          <SvcLogo variant="light" showTagline />
        </div>

        <div className="mx-auto mb-3 inline-flex items-center gap-2 rounded-full border border-[#F4B400]/45 bg-[#F4B400]/15 px-3.5 py-1 text-xs font-extrabold tracking-widest text-[#FDE68A]">
          <Compass className="h-3.5 w-3.5 text-[#F4B400]" aria-hidden="true" />
          <span>404</span>
        </div>

        <h1 className="svc-h1 text-white">Page Not Found</h1>
        <p className="mt-2 text-xs leading-relaxed text-[#E0E7FF]/85 sm:text-sm">
          The page you are looking for may have moved or does not exist. Use the options below to continue exploring SVC.
        </p>

        <div className="mt-6 grid grid-cols-1 gap-2.5 sm:grid-cols-2">
          <Link
            href="/"
            className="inline-flex min-h-[44px] items-center justify-center gap-2 rounded-xl bg-[#F4B400] px-4 text-sm font-bold text-[#0B1B5B] shadow-[0_8px_20px_-8px_rgba(244,180,0,0.55)] transition-colors hover:bg-[#E0A500] svc-focus"
          >
            <Home className="h-4 w-4" aria-hidden="true" />
            <span>SVC Home</span>
          </Link>
          <Link
            href="/login"
            className="inline-flex min-h-[44px] items-center justify-center gap-2 rounded-xl border border-white/25 bg-white/10 px-4 text-sm font-semibold text-white transition-colors hover:bg-white/20 svc-focus"
          >
            <ArrowLeft className="h-4 w-4" aria-hidden="true" />
            <span>Login Portal</span>
          </Link>
        </div>
      </section>
    </main>
  );
}
