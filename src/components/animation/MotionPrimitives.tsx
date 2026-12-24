"use client";

import React, { useEffect, useRef, useState } from "react";
import { formatNumber } from "@/lib/utils";
import type { Locale } from "@/lib/types";

export function usePrefersReducedMotion(): boolean {
  const [reduced, setReduced] = useState(false);

  useEffect(() => {
    if (typeof window === "undefined" || !window.matchMedia) return;
    const mq = window.matchMedia("(prefers-reduced-motion: reduce)");
    setReduced(mq.matches);
    const handler = (e: MediaQueryListEvent) => setReduced(e.matches);
    mq.addEventListener("change", handler);
    return () => mq.removeEventListener("change", handler);
  }, []);

  return reduced;
}

/**
 * Animated number counter using lazy-loaded Anime.js.
 * Gracefully snaps to final value when reduced-motion is preferred.
 */
export function AnimatedNumber({
  value,
  locale = "en",
  formatter,
  className,
}: {
  value: number;
  locale?: Locale;
  formatter?: (val: number) => string;
  className?: string;
}) {
  const reduced = usePrefersReducedMotion();
  const [display, setDisplay] = useState<number>(value);
  const prevRef = useRef<number>(0);

  useEffect(() => {
    if (reduced || value === 0) {
      setDisplay(value);
      prevRef.current = value;
      return;
    }

    let cancelled = false;
    let instance: { pause?: () => void } | null = null;
    const proxy = { val: prevRef.current };

    import("animejs")
      .then((mod) => {
        if (cancelled) return;
        const anime = mod.default;
        instance = anime({
          targets: proxy,
          val: value,
          round: 1,
          duration: 650,
          easing: "easeOutExpo",
          update: () => {
            if (!cancelled) setDisplay(Math.round(proxy.val));
          },
        });
        prevRef.current = value;
      })
      .catch(() => {
        if (!cancelled) setDisplay(value);
      });

    return () => {
      cancelled = true;
      instance?.pause?.();
    };
  }, [value, reduced]);

  const text = formatter ? formatter(display) : formatNumber(display, locale);
  return <span className={className}>{text}</span>;
}

/**
 * Lightweight staggered container using Anime.js (falls back immediately if reduced motion).
 */
export function StaggerReveal({
  children,
  className,
}: {
  children: React.ReactNode;
  className?: string;
}) {
  const ref = useRef<HTMLDivElement>(null);
  const reduced = usePrefersReducedMotion();

  useEffect(() => {
    const el = ref.current;
    if (!el || reduced) return;

    const items = el.querySelectorAll<HTMLElement>("[data-svc-stagger]");
    if (items.length === 0) return;

    let cancelled = false;
    let anim: { pause?: () => void } | null = null;

    import("animejs")
      .then((mod) => {
        if (cancelled) return;
        const anime = mod.default;
        anim = anime({
          targets: items,
          opacity: [0, 1],
          translateY: [12, 0],
          delay: anime.stagger(45),
          duration: 420,
          easing: "easeOutCubic",
        });
      })
      .catch(() => {
        items.forEach((node) => {
          node.style.opacity = "1";
          node.style.transform = "none";
        });
      });

    return () => {
      cancelled = true;
      anim?.pause?.();
    };
  }, [reduced]);

  return (
    <div ref={ref} className={className}>
      {children}
    </div>
  );
}
