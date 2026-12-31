"use client";

import React, { useEffect, useRef, useState } from "react";
import { cn, formatNumber } from "@/lib/utils";
import type { Locale } from "@/lib/types";

export interface MotionCapability {
  reduced: boolean;
  saveData: boolean;
  lowPower: boolean;
}

/**
 * Tracks user reduced-motion preference safely across SSR and client.
 */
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
 * Reports safe, non-blocking motion capability signals for graceful degradation
 * on reduced-motion, data-saver, or constrained Android devices.
 */
export function useMotionCapability(): MotionCapability {
  const reduced = usePrefersReducedMotion();
  const [env, setEnv] = useState({ saveData: false, lowPower: false });

  useEffect(() => {
    if (typeof navigator === "undefined") return;
    const nav = navigator as Navigator & {
      connection?: { saveData?: boolean };
      deviceMemory?: number;
    };
    const saveData = Boolean(nav.connection?.saveData);
    const lowMem = typeof nav.deviceMemory === "number" && nav.deviceMemory <= 2;
    const lowCores =
      typeof navigator.hardwareConcurrency === "number" &&
      navigator.hardwareConcurrency <= 4;
    setEnv({ saveData, lowPower: saveData || lowMem || lowCores });
  }, []);

  return { reduced, saveData: env.saveData, lowPower: env.lowPower };
}

/**
 * Lightweight IntersectionObserver hook.
 * Always cleans up on unmount and defaults to `true` if IntersectionObserver
 * is unsupported so content is never trapped invisible.
 */
export function useInView<T extends HTMLElement = HTMLDivElement>(
  options?: {
    threshold?: number;
    rootMargin?: string;
    once?: boolean;
  }
): { ref: React.RefObject<T | null>; inView: boolean } {
  const { threshold = 0.08, rootMargin = "0px 0px -24px 0px", once = true } = options ?? {};
  const ref = useRef<T | null>(null);
  const [inView, setInView] = useState(false);

  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    if (typeof IntersectionObserver === "undefined") {
      setInView(true);
      return;
    }

    const observer = new IntersectionObserver(
      (entries) => {
        const entry = entries[0];
        if (!entry) return;
        if (entry.isIntersecting) {
          setInView(true);
          if (once) observer.disconnect();
        } else if (!once) {
          setInView(false);
        }
      },
      { threshold, rootMargin }
    );

    observer.observe(el);
    return () => observer.disconnect();
  }, [threshold, rootMargin, once]);

  return { ref, inView };
}

/**
 * Animated number counter using lazy-loaded Anime.js.
 * Gracefully snaps to final value when reduced-motion or save-data is active,
 * pauses/cleans up cleanly on unmount, and keeps DOM/layout stable via tabular-nums.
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
  const { reduced, saveData } = useMotionCapability();
  const [display, setDisplay] = useState<number>(value);
  const prevRef = useRef<number>(value);

  useEffect(() => {
    if (reduced || saveData || value === 0 || (typeof document !== "undefined" && document.hidden)) {
      setDisplay(value);
      prevRef.current = value;
      return;
    }

    let cancelled = false;
    let instance: { pause?: () => void } | null = null;
    const startVal = prevRef.current === value ? 0 : prevRef.current;
    const proxy = { val: startVal };

    import("animejs")
      .then((mod) => {
        if (cancelled) return;
        const anime = mod.default;
        instance = anime({
          targets: proxy,
          val: value,
          round: 1,
          duration: 580,
          easing: "easeOutExpo",
          update: () => {
            if (!cancelled) setDisplay(Math.round(proxy.val));
          },
          complete: () => {
            if (!cancelled) {
              setDisplay(value);
              prevRef.current = value;
            }
          },
        });
      })
      .catch(() => {
        if (!cancelled) {
          setDisplay(value);
          prevRef.current = value;
        }
      });

    return () => {
      cancelled = true;
      instance?.pause?.();
    };
  }, [value, reduced, saveData]);

  const text = formatter ? formatter(display) : formatNumber(display, locale);
  return <span className={cn("svc-num", className)}>{text}</span>;
}

export const CountUp = AnimatedNumber;

/**
 * Viewport-aware staggered container using lazy-loaded Anime.js.
 * Preserves existing `[data-svc-stagger]` selector contract across dashboards.
 * Skips JS animation on reduced-motion / data-saver and cleans up cleanly on unmount.
 */
export function StaggerReveal({
  children,
  className,
}: {
  children: React.ReactNode;
  className?: string;
}) {
  const { ref, inView } = useInView<HTMLDivElement>({ once: true, threshold: 0.05 });
  const { reduced, saveData } = useMotionCapability();

  useEffect(() => {
    const el = ref.current;
    if (!el || !inView || reduced || saveData) return;

    const items = el.querySelectorAll<HTMLElement>("[data-svc-stagger]");
    if (items.length === 0) return;

    let cancelled = false;
    let animeRef: { remove?: (targets: NodeListOf<HTMLElement>) => void } | null = null;
    let anim: { pause?: () => void } | null = null;

    import("animejs")
      .then((mod) => {
        if (cancelled) return;
        const anime = mod.default;
        animeRef = anime;
        anim = anime({
          targets: items,
          opacity: [0, 1],
          translateY: [10, 0],
          delay: anime.stagger(38),
          duration: 360,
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
      animeRef?.remove?.(items);
    };
  }, [inView, reduced, saveData, ref]);

  return (
    <div ref={ref} className={className}>
      {children}
    </div>
  );
}

/* =====================================================================
   CSS-ONLY, ZERO-ANIME.JS-OVERHEAD REUSABLE PRIMITIVES
   (transform + opacity only; safe on low-end Android WebViews)
   ===================================================================== */

export function FadeIn({
  children,
  delay = 0,
  duration = 260,
  disabled = false,
  className,
}: {
  children: React.ReactNode;
  delay?: number;
  duration?: number;
  disabled?: boolean;
  className?: string;
}) {
  if (disabled) return <div className={className}>{children}</div>;
  return (
    <div
      className={cn("animate-svc-fade", className)}
      style={{
        animationDelay: `${delay}ms`,
        animationDuration: `${duration}ms`,
      }}
    >
      {children}
    </div>
  );
}

export function FadeUp({
  children,
  delay = 0,
  duration = 320,
  disabled = false,
  className,
}: {
  children: React.ReactNode;
  delay?: number;
  duration?: number;
  disabled?: boolean;
  className?: string;
}) {
  if (disabled) return <div className={className}>{children}</div>;
  return (
    <div
      className={cn("animate-svc-enter", className)}
      style={{
        animationDelay: `${delay}ms`,
        animationDuration: `${duration}ms`,
      }}
    >
      {children}
    </div>
  );
}

export function FadeScale({
  children,
  delay = 0,
  duration = 240,
  disabled = false,
  className,
}: {
  children: React.ReactNode;
  delay?: number;
  duration?: number;
  disabled?: boolean;
  className?: string;
}) {
  if (disabled) return <div className={className}>{children}</div>;
  return (
    <div
      className={cn("animate-svc-scale", className)}
      style={{
        animationDelay: `${delay}ms`,
        animationDuration: `${duration}ms`,
      }}
    >
      {children}
    </div>
  );
}

/**
 * Viewport-aware reveal wrapper powered by IntersectionObserver + CSS transform/opacity.
 * Content remains readable immediately when reduced motion or data-saver is active.
 */
export function RevealOnScroll({
  children,
  once = true,
  delay = 0,
  disabled = false,
  className,
}: {
  children: React.ReactNode;
  once?: boolean;
  delay?: number;
  disabled?: boolean;
  className?: string;
}) {
  const { reduced, saveData } = useMotionCapability();
  const { ref, inView } = useInView<HTMLDivElement>({ once, threshold: 0.08 });

  if (disabled || reduced || saveData) {
    return <div className={className}>{children}</div>;
  }

  return (
    <div
      ref={ref}
      className={cn(
        inView ? "svc-reveal-visible" : "svc-reveal-hidden",
        className
      )}
      style={{ transitionDelay: inView ? `${delay}ms` : "0ms" }}
    >
      {children}
    </div>
  );
}

/**
 * Lightweight CSS-only stagger container & item (no Anime.js download required).
 */
export function StaggerContainer({
  children,
  className,
}: {
  children: React.ReactNode;
  className?: string;
}) {
  return <div className={className}>{children}</div>;
}

export function StaggerItem({
  children,
  index = 0,
  className,
}: {
  children: React.ReactNode;
  index?: number;
  className?: string;
}) {
  const delay = Math.min(index, 10) * 35;
  return (
    <div
      className={cn("animate-svc-enter", className)}
      style={{ animationDelay: `${delay}ms` }}
    >
      {children}
    </div>
  );
}
