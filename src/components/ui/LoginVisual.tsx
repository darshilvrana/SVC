"use client";

import React, { useEffect, useRef, useState } from "react";
import { useMotionCapability } from "@/components/animation/MotionPrimitives";

function isWebGLAvailable(): boolean {
  try {
    const canvas = document.createElement("canvas");
    return Boolean(
      window.WebGLRenderingContext &&
        (canvas.getContext("webgl") || canvas.getContext("experimental-webgl"))
    );
  } catch {
    return false;
  }
}

type RenderTier = "static" | "low" | "standard" | "high";

function resolveRenderTier(opts: {
  reduced: boolean;
  saveData: boolean;
  lowPower: boolean;
}): RenderTier {
  if (opts.reduced || opts.saveData) return "static";
  if (typeof window === "undefined") return "static";
  if (window.innerWidth < 640 || !isWebGLAvailable()) return "static";
  if (opts.lowPower) return "low";
  const cores =
    typeof navigator !== "undefined" && typeof navigator.hardwareConcurrency === "number"
      ? navigator.hardwareConcurrency
      : 4;
  if (window.innerWidth >= 1024 && cores >= 8) return "high";
  return "standard";
}

/**
 * Adaptive Three.js constellation visual used ONLY on the Public Hero / Login screens.
 *
 * Rendering Tiers:
 * - static (reduced-motion / save-data / <640px / no WebGL): GPU-free CSS + SVG fallback
 * - low (constrained mobile/tablet): 32 particles, no AA, DPR <= 1.25
 * - standard (desktop/tablet): 52 particles, AA, DPR <= 1.5
 * - high (desktop >=1024px, >=8 cores): 72 particles, AA, DPR <= 1.5
 *
 * Lifecycle Guarantees:
 * - Completely halts requestAnimationFrame when tab is hidden OR offscreen.
 * - Handles WebGL context loss/restore gracefully without broken blank canvas.
 * - Throttles resize with rAF and disposes all GPU resources cleanly on unmount.
 */
export function LoginVisual() {
  const rootRef = useRef<HTMLDivElement>(null);
  const containerRef = useRef<HTMLDivElement>(null);
  const { reduced, saveData, lowPower } = useMotionCapability();
  const [webglReady, setWebglReady] = useState(false);

  useEffect(() => {
    const tier = resolveRenderTier({ reduced, saveData, lowPower });
    if (tier === "static") {
      setWebglReady(false);
      return;
    }

    const root = rootRef.current;
    const container = containerRef.current;
    if (!root || !container) return;

    let cancelled = false;
    let rafId = 0;
    let resizeRafId = 0;
    let contextLost = false;
    let cleanupFn: (() => void) | null = null;

    const particleCount = tier === "high" ? 72 : tier === "standard" ? 52 : 32;
    const maxDpr = tier === "low" ? 1.25 : 1.5;

    import("three")
      .then((THREE) => {
        if (cancelled || !container || !root) return;

        const width = container.clientWidth || 600;
        const height = container.clientHeight || 800;

        const scene = new THREE.Scene();
        const camera = new THREE.PerspectiveCamera(50, width / height, 0.1, 100);
        camera.position.z = 14;

        let renderer: InstanceType<typeof THREE.WebGLRenderer>;
        try {
          renderer = new THREE.WebGLRenderer({
            alpha: true,
            antialias: tier !== "low",
            powerPreference: "low-power",
          });
        } catch {
          setWebglReady(false);
          return;
        }

        renderer.setSize(width, height);
        renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, maxDpr));
        container.appendChild(renderer.domElement);

        // Adaptive gold knowledge particles
        const positions = new Float32Array(particleCount * 3);
        for (let i = 0; i < particleCount; i++) {
          positions[i * 3] = (Math.random() - 0.5) * 18;
          positions[i * 3 + 1] = (Math.random() - 0.5) * 16;
          positions[i * 3 + 2] = (Math.random() - 0.5) * 8;
        }

        const geometry = new THREE.BufferGeometry();
        geometry.setAttribute("position", new THREE.BufferAttribute(positions, 3));

        const material = new THREE.PointsMaterial({
          color: 0xf4b400,
          size: tier === "low" ? 0.16 : 0.14,
          transparent: true,
          opacity: 0.62,
        });

        const points = new THREE.Points(geometry, material);
        scene.add(points);

        // Subtle wireframe icosahedron symbol of structured learning
        const icoGeo = new THREE.IcosahedronGeometry(3.4, 1);
        const icoMat = new THREE.MeshBasicMaterial({
          color: 0x8b5cf6,
          wireframe: true,
          transparent: true,
          opacity: 0.16,
        });
        const ico = new THREE.Mesh(icoGeo, icoMat);
        ico.position.set(1.2, 0.5, -2);
        scene.add(ico);

        let isTabVisible = !document.hidden;
        let isInViewport = true;

        const tick = () => {
          rafId = 0;
          if (cancelled || contextLost || !isTabVisible || !isInViewport) return;
          points.rotation.y += 0.0008;
          points.rotation.x += 0.0003;
          ico.rotation.y -= 0.0012;
          ico.rotation.z += 0.0006;
          renderer.render(scene, camera);
          rafId = requestAnimationFrame(tick);
        };

        const syncLoopState = () => {
          if (isTabVisible && isInViewport && !contextLost && !cancelled) {
            if (rafId === 0) rafId = requestAnimationFrame(tick);
          } else if (rafId !== 0) {
            cancelAnimationFrame(rafId);
            rafId = 0;
          }
        };

        const handleContextLost = (e: Event) => {
          e.preventDefault();
          contextLost = true;
          setWebglReady(false);
          syncLoopState();
        };
        const handleContextRestored = () => {
          contextLost = false;
          setWebglReady(true);
          syncLoopState();
        };
        renderer.domElement.addEventListener("webglcontextlost", handleContextLost, false);
        renderer.domElement.addEventListener("webglcontextrestored", handleContextRestored, false);

        const handleVisibility = () => {
          isTabVisible = !document.hidden;
          syncLoopState();
        };
        document.addEventListener("visibilitychange", handleVisibility);

        let observer: IntersectionObserver | null = null;
        if (typeof IntersectionObserver !== "undefined") {
          observer = new IntersectionObserver(
            (entries) => {
              const entry = entries[0];
              if (!entry) return;
              isInViewport = entry.isIntersecting;
              syncLoopState();
            },
            { threshold: 0.02 }
          );
          observer.observe(root);
        }

        const handleResize = () => {
          if (resizeRafId !== 0) return;
          resizeRafId = requestAnimationFrame(() => {
            resizeRafId = 0;
            if (cancelled || !container) return;
            const w = container.clientWidth || 600;
            const h = container.clientHeight || 800;
            camera.aspect = w / h;
            camera.updateProjectionMatrix();
            renderer.setSize(w, h);
          });
        };
        window.addEventListener("resize", handleResize, { passive: true });

        renderer.render(scene, camera);
        setWebglReady(true);
        syncLoopState();

        cleanupFn = () => {
          observer?.disconnect();
          document.removeEventListener("visibilitychange", handleVisibility);
          window.removeEventListener("resize", handleResize);
          renderer.domElement.removeEventListener("webglcontextlost", handleContextLost, false);
          renderer.domElement.removeEventListener("webglcontextrestored", handleContextRestored, false);
          if (resizeRafId !== 0) {
            cancelAnimationFrame(resizeRafId);
            resizeRafId = 0;
          }
          if (rafId !== 0) {
            cancelAnimationFrame(rafId);
            rafId = 0;
          }
          geometry.dispose();
          material.dispose();
          icoGeo.dispose();
          icoMat.dispose();
          renderer.dispose();
          if (renderer.domElement.parentElement === container) {
            container.removeChild(renderer.domElement);
          }
        };
      })
      .catch(() => {
        if (!cancelled) setWebglReady(false);
      });

    return () => {
      cancelled = true;
      cleanupFn?.();
    };
  }, [reduced, saveData, lowPower]);

  return (
    <div
      ref={rootRef}
      className="pointer-events-none absolute inset-0 overflow-hidden"
      aria-hidden="true"
    >
      {/* Pure CSS + lightweight SVG fallback (always intentional & brand-aligned) */}
      <div className="svc-dot-pattern absolute inset-0 opacity-55" />
      <div className="svc-glow-indigo absolute -top-24 -right-24 h-80 w-80 rounded-full" />
      <div className="svc-glow-gold absolute -bottom-24 -left-20 h-72 w-72 rounded-full opacity-75" />
      <svg
        viewBox="0 0 600 600"
        fill="none"
        className="absolute -right-28 top-1/2 h-[420px] w-[420px] -translate-y-1/2 opacity-[0.12] sm:h-[520px] sm:w-[520px]"
      >
        <circle cx="300" cy="300" r="240" stroke="#F4B400" strokeWidth="1" strokeDasharray="6 10" />
        <circle cx="300" cy="300" r="180" stroke="#C7D2FE" strokeWidth="0.9" />
        <circle cx="300" cy="300" r="118" stroke="#F4B400" strokeWidth="0.8" strokeOpacity="0.6" />
        <circle cx="145" cy="212" r="4" fill="#F4B400" />
        <circle cx="438" cy="186" r="3.5" fill="#FDE68A" />
        <circle cx="408" cy="430" r="4" fill="#8B5CF6" />
      </svg>

      {/* Progressive WebGL layer (fades in only when initialized safely) */}
      <div
        ref={containerRef}
        className={`absolute inset-0 transition-opacity duration-700 ${
          webglReady ? "opacity-100" : "opacity-0"
        }`}
      />
    </div>
  );
}
