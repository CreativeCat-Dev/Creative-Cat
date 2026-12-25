"use client";

import { useEffect, useRef } from "react";
import type { ContactScene } from "./contact-scene";

/** Lazy WebGL sculpture. If WebGL fails the canvas simply stays empty. */
export function ContactArt() {
  const ref = useRef<HTMLCanvasElement>(null);

  useEffect(() => {
    const canvas = ref.current;
    if (!canvas) return;
    let scene: ContactScene | null = null;
    let cancelled = false;
    let ro: ResizeObserver | null = null;
    let io: IntersectionObserver | null = null;
    const reduced = window.matchMedia("(prefers-reduced-motion: reduce)").matches;

    import("./contact-scene")
      .then(({ createContactScene }) => {
        if (cancelled) return;
        scene = createContactScene({ canvas, reducedMotion: reduced });
        ro = new ResizeObserver(() => scene?.resize());
        ro.observe(canvas);
        io = new IntersectionObserver(([entry]) => scene?.setRunning(entry.isIntersecting));
        io.observe(canvas);
      })
      .catch(() => {});

    return () => {
      cancelled = true;
      ro?.disconnect();
      io?.disconnect();
      scene?.dispose();
    };
  }, []);

  return <canvas ref={ref} data-contact-canvas aria-hidden="true" />;
}
