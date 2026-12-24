"use client";

import React, { useEffect, useRef, useState } from "react";
import { usePrefersReducedMotion } from "@/components/animation/MotionPrimitives";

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

/**
 * Adaptive Three.js constellation visual used ONLY on the Login screen.
 * - Respects prefers-reduced-motion.
 * - Pauses rendering when tab is hidden.
 * - Reduces particle count on low-end / mobile devices.
 * - Lazy-loads Three.js so it never bloats dashboard bundles.
 * - Gracefully falls back to pure CSS/SVG royal indigo & gold backdrop.
 */
export function LoginVisual() {
  const containerRef = useRef<HTMLDivElement>(null);
  const reducedMotion = usePrefersReducedMotion();
  const [webglReady, setWebglReady] = useState(false);

  useEffect(() => {
    if (reducedMotion) return;
    const container = containerRef.current;
    if (!container) return;

    const isLowPower =
      window.innerWidth < 768 ||
      (typeof navigator !== "undefined" &&
        navigator.hardwareConcurrency &&
        navigator.hardwareConcurrency <= 4);

    // Avoid WebGL overhead on very narrow mobile screens to keep budget Android buttery smooth
    if (window.innerWidth < 640 || !isWebGLAvailable()) return;

    let cancelled = false;
    let rafId = 0;
    let cleanupFn: (() => void) | null = null;

    import("three")
      .then((THREE) => {
        if (cancelled || !container) return;

        const width = container.clientWidth || 600;
        const height = container.clientHeight || 800;

        const scene = new THREE.Scene();
        const camera = new THREE.PerspectiveCamera(50, width / height, 0.1, 100);
        camera.position.z = 14;

        const renderer = new THREE.WebGLRenderer({
          alpha: true,
          antialias: !isLowPower,
          powerPreference: "low-power",
        });
        renderer.setSize(width, height);
        renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 1.5));
        container.appendChild(renderer.domElement);

        // Adaptive gold & lavender knowledge particles
        const particleCount = isLowPower ? 36 : 72;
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
          size: 0.14,
          transparent: true,
          opacity: 0.65,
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

        setWebglReady(true);

        let isVisible = !document.hidden;
        const handleVisibility = () => {
          isVisible = !document.hidden;
        };
        document.addEventListener("visibilitychange", handleVisibility);

        const handleResize = () => {
          if (!container) return;
          const w = container.clientWidth || 600;
          const h = container.clientHeight || 800;
          camera.aspect = w / h;
          camera.updateProjectionMatrix();
          renderer.setSize(w, h);
        };
        window.addEventListener("resize", handleResize);

        const animate = () => {
          if (cancelled) return;
          rafId = requestAnimationFrame(animate);
          if (!isVisible) return;
          points.rotation.y += 0.0008;
          points.rotation.x += 0.0003;
          ico.rotation.y -= 0.0012;
          ico.rotation.z += 0.0006;
          renderer.render(scene, camera);
        };
        animate();

        cleanupFn = () => {
          document.removeEventListener("visibilitychange", handleVisibility);
          window.removeEventListener("resize", handleResize);
          cancelAnimationFrame(rafId);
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
        // Silent CSS fallback
      });

    return () => {
      cancelled = true;
      cleanupFn?.();
    };
  }, [reducedMotion]);

  return (
    <div className="pointer-events-none absolute inset-0 overflow-hidden" aria-hidden="true">
      {/* Pure CSS fallback rings & ambient glows */}
      <div className="svc-dot-pattern absolute inset-0 opacity-60" />
      <div className="animate-svc-pulse-soft absolute -top-24 -right-24 h-80 w-80 rounded-full bg-[#8B5CF6]/20 blur-3xl" />
      <div className="animate-svc-float absolute -bottom-24 -left-20 h-72 w-72 rounded-full bg-[#F4B400]/15 blur-3xl" />
      <div
        ref={containerRef}
        className={`absolute inset-0 transition-opacity duration-700 ${
          webglReady ? "opacity-100" : "opacity-0"
        }`}
      />
    </div>
  );
}
