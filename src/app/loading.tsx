import { SvcMark } from "@/components/brand/SvcLogo";

export default function Loading() {
  return (
    <div
      className="relative flex min-h-dvh flex-col items-center justify-center overflow-hidden bg-svc-gradient-deep p-6 text-white select-none"
      role="status"
      aria-live="polite"
      aria-label="Loading Shree Vidhya Coaching Classes"
    >
      {/* Subtle geometric dot matrix backdrop */}
      <div
        className="pointer-events-none absolute inset-0 svc-dot-pattern opacity-35"
        aria-hidden="true"
      />

      {/* Ambient radial gold & violet aurora glows (zero GPU blur for fast Android WebView rendering) */}
      <div
        className="pointer-events-none absolute -top-24 left-1/2 h-96 w-96 -translate-x-1/2 rounded-full"
        style={{
          background:
            "radial-gradient(circle, rgba(139, 92, 246, 0.24) 0%, rgba(139, 92, 246, 0.06) 45%, transparent 72%)",
        }}
        aria-hidden="true"
      />
      <div
        className="pointer-events-none absolute -bottom-24 left-1/2 h-80 w-80 -translate-x-1/2 rounded-full"
        style={{
          background:
            "radial-gradient(circle, rgba(244, 180, 0, 0.20) 0%, rgba(244, 180, 0, 0.05) 45%, transparent 72%)",
        }}
        aria-hidden="true"
      />

      {/* Center Emblem Assembly with Dual Counter-Rotating Orbital Rings */}
      <div className="relative flex h-44 w-44 items-center justify-center animate-svc-scale">
        {/* Expanding soft pulse halo */}
        <div
          className="pointer-events-none absolute h-28 w-28 rounded-full border border-[#F4B400]/30 animate-svc-ripple"
          aria-hidden="true"
        />

        {/* Outer slow clockwise orbital ring + gold satellite */}
        <svg
          className="pointer-events-none absolute inset-0 h-full w-full animate-svc-orbit-cw"
          viewBox="0 0 176 176"
          fill="none"
          aria-hidden="true"
        >
          <circle
            cx="88"
            cy="88"
            r="82"
            stroke="rgba(244, 180, 0, 0.22)"
            strokeWidth="1.25"
            strokeDasharray="6 10"
          />
          <circle
            cx="88"
            cy="88"
            r="82"
            stroke="url(#svc-loader-outer)"
            strokeWidth="2.5"
            strokeLinecap="round"
            strokeDasharray="110 406"
          />
          <circle cx="88" cy="6" r="4" fill="#FDE047" />
          <defs>
            <linearGradient id="svc-loader-outer" x1="0" y1="0" x2="176" y2="176">
              <stop offset="0%" stopColor="#FDE047" />
              <stop offset="60%" stopColor="#F4B400" />
              <stop offset="100%" stopColor="rgba(244,180,0,0)" />
            </linearGradient>
          </defs>
        </svg>

        {/* Inner counter-clockwise orbital ring */}
        <svg
          className="pointer-events-none absolute inset-4 h-[calc(100%-2rem)] w-[calc(100%-2rem)] animate-svc-orbit-ccw"
          viewBox="0 0 144 144"
          fill="none"
          aria-hidden="true"
        >
          <circle
            cx="72"
            cy="72"
            r="68"
            stroke="url(#svc-loader-inner)"
            strokeWidth="2"
            strokeLinecap="round"
            strokeDasharray="85 342"
          />
          <defs>
            <linearGradient id="svc-loader-inner" x1="144" y1="0" x2="0" y2="144">
              <stop offset="0%" stopColor="#A78BFA" />
              <stop offset="100%" stopColor="rgba(139,92,246,0)" />
            </linearGradient>
          </defs>
        </svg>

        {/* Crest housing the SVC mark (no backdrop-blur for smooth Android WebView startup) */}
        <div className="relative flex h-24 w-24 items-center justify-center rounded-3xl border border-[#F4B400]/45 bg-[#122670]/90 shadow-[0_20px_50px_-10px_rgba(0,0,0,0.55),0_0_32px_rgba(244,180,0,0.22)]">
          <SvcMark size={64} />
        </div>
      </div>

      {/* Brand Wordmark & Shimmer Tagline */}
      <div className="relative z-10 mt-6 flex flex-col items-center text-center animate-svc-enter">
        <h1 className="text-lg sm:text-xl font-extrabold tracking-tight svc-gold-shimmer-text">
          Shree Vidhya Coaching Classes
        </h1>
        <p className="mt-1.5 text-[11px] font-bold uppercase tracking-[0.26em] text-[#E0E7FF]/85">
          Learn <span className="text-[#F4B400] mx-1">&bull;</span> Grow{" "}
          <span className="text-[#F4B400] mx-1">&bull;</span> Excel
        </p>

        {/* Sleek indeterminate gold light-beam bar */}
        <div className="relative mt-6 h-1 w-48 sm:w-56 overflow-hidden rounded-full bg-white/12">
          <div className="absolute inset-y-0 w-24 rounded-full bg-gradient-to-r from-transparent via-[#FDE047] to-[#F4B400] shadow-[0_0_14px_rgba(244,180,0,0.8)] animate-svc-loader-beam" />
        </div>

        {/* Minimal status caption with staggered dots */}
        <div className="mt-4 flex items-center gap-1.5 text-[11px] font-medium text-[#CBD5E1]">
          <span>Preparing your experience</span>
          <span className="inline-flex items-center gap-1" aria-hidden="true">
            <span className="h-1 w-1 rounded-full bg-[#F4B400] animate-bounce [animation-delay:0ms]" />
            <span className="h-1 w-1 rounded-full bg-[#F4B400] animate-bounce [animation-delay:140ms]" />
            <span className="h-1 w-1 rounded-full bg-[#F4B400] animate-bounce [animation-delay:280ms]" />
          </span>
        </div>
      </div>
    </div>
  );
}
