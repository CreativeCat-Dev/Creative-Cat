"use client";

import { useEffect, useRef } from "react";
import {
  createCanvasSculpture,
} from "@/components/sections/studio/studio-sculpture.canvas";

/**
 * Deterministic Canvas still for the static fallback. No animation and no
 * controls: one draw at t=0 with the owner's 0.9× / 40% settings, transparent
 * outside the sculpture. The capture script screenshots the canvas with the
 * page background omitted.
 */
export function SculptureCapture() {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const params = new URLSearchParams(window.location.search);
    const theme = params.get("theme") === "dark" ? "dark" : "light";
    const renderer = createCanvasSculpture({
      canvas,
      theme,
      strength: 0.4,
      transparent: true,
      dprCap: 2,
    });
    if (!renderer) return;

    let frame = 0;
    let second = 0;
    const draw = () => {
      if (renderer.draw(0, 0, 0)) {
        document.documentElement.dataset.captureReady = "true";
      }
    };
    frame = window.requestAnimationFrame(() => {
      second = window.requestAnimationFrame(draw);
    });
    const onResize = () => draw();
    window.addEventListener("resize", onResize);

    return () => {
      window.cancelAnimationFrame(frame);
      window.cancelAnimationFrame(second);
      window.removeEventListener("resize", onResize);
      renderer.dispose();
      delete document.documentElement.dataset.captureReady;
    };
  }, []);

  return (
    <div
      data-capture
      style={{
        width: 620,
        height: 620,
        background: "transparent",
        margin: 0,
        padding: 0,
      }}
    >
      <style>{`html, body { background: transparent !important; }`}</style>
      <canvas
        ref={canvasRef}
        aria-hidden
        style={{ display: "block", width: "100%", height: "100%" }}
      />
    </div>
  );
}
