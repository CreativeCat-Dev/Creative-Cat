"use client";

import gsap from "gsap";
import { useEffect, useRef, useSyncExternalStore } from "react";
import {
  getOrbitMotionPaused,
  registerOrbitMotion,
  subscribeOrbitMotion,
} from "@/lib/orbit-motion";
import {
  ORBIT_RINGS,
  ORBIT_VIEWBOX,
  orbitFloat,
  orbitFrame,
} from "./service-orbit.geometry";

/**
 * DEL-SVC-A1 — the Creative Spectrum orbital sculpture.
 *
 * The server renders the complete static sculpture: every ring is a real `<path>`
 * at the t = 0 pose, the sphere is real SVG and the materials are CSS variables.
 * That is what no-JavaScript and reduced-motion visitors keep, and it is what
 * paints before hydration.
 *
 * When motion is allowed, one owned GSAP ticker callback rewrites only the `d`
 * attribute of the 26 ring paths (13 rings, each split into a rear and a front
 * half) and moves one wrapper by a few pixels. Nothing re-renders in React, no
 * second RAF loop is created and the global ticker is never paused.
 *
 * Suspension follows the Studio sculpture's contract: the phase stops advancing
 * while the hero is offscreen, the tab is hidden, the visitor pauses the motion
 * in the menu, or reduced motion is requested. Because the phase is accumulated
 * rather than derived from wall time, resuming continues exactly where it
 * stopped instead of jumping to a new pose.
 */

const REDUCED_QUERY = "(prefers-reduced-motion: reduce)";
const FINE_POINTER_QUERY = "(hover: hover) and (pointer: fine)";

/** Pointer tilt is capped well below a full turn: the object must stay itself. */
const MAX_YAW = 8 * (Math.PI / 180);
const MAX_PITCH = 6 * (Math.PI / 180);
/** Exponential damping constant for the pointer, in seconds. */
const POINTER_TAU = 0.35;
const METRICS_INTERVAL_MS = 400;

const STATIC_FRAME = orbitFrame(0, 0, 0);

function subscribeMedia(query: string, callback: () => void) {
  const media = window.matchMedia(query);
  media.addEventListener("change", callback);
  return () => media.removeEventListener("change", callback);
}

const subscribeReducedMotion = (callback: () => void) =>
  subscribeMedia(REDUCED_QUERY, callback);

function getReducedSnapshot() {
  return window.matchMedia(REDUCED_QUERY).matches;
}

function getReducedServerSnapshot() {
  return false;
}

function RingPaths({ layer }: { layer: "rear" | "front" }) {
  return (
    <g data-orbit-group={layer}>
      {ORBIT_RINGS.map((ring, index) => {
        const frame = STATIC_FRAME[index];
        return (
          <path
            key={ring.id}
            data-orbit-ring
            data-ring-index={index}
            data-orbit-material={ring.material}
            d={layer === "rear" ? frame.rear : frame.front}
            strokeWidth={ring.width}
            strokeOpacity={ring.opacity}
            strokeDasharray={ring.dash ?? undefined}
          />
        );
      })}
    </g>
  );
}

export function ServiceOrbit() {
  const paneRef = useRef<HTMLDivElement>(null);
  const floatRef = useRef<HTMLDivElement>(null);

  const reducedMotion = useSyncExternalStore(
    subscribeReducedMotion,
    getReducedSnapshot,
    getReducedServerSnapshot,
  );
  const paused = useSyncExternalStore(
    subscribeOrbitMotion,
    getOrbitMotionPaused,
    () => false,
  );

  /** Animation phase in seconds. Accumulated, never reset, so resume is seamless. */
  const phase = useRef(0);
  const lastTick = useRef(0);
  const frames = useRef(0);
  const visible = useRef(true);
  const cpuSum = useRef(0);
  const cpuSamples = useRef(0);
  const lastEmit = useRef(0);
  const pointerTarget = useRef({ x: 0, y: 0 });
  const pointerSmooth = useRef({ x: 0, y: 0 });

  useEffect(() => registerOrbitMotion(), []);

  // Offscreen and hidden-tab suspension. A ref, so the ticker closure never
  // needs to be rebuilt when visibility changes.
  useEffect(() => {
    const pane = paneRef.current;
    if (!pane) return;

    const observer = new IntersectionObserver(
      (entries) => {
        visible.current = Boolean(entries[0]?.isIntersecting);
        if (visible.current) lastTick.current = 0;
      },
      { rootMargin: "160px" },
    );
    observer.observe(pane);

    const onVisibility = () => {
      if (!document.hidden) lastTick.current = 0;
    };
    document.addEventListener("visibilitychange", onVisibility);

    return () => {
      observer.disconnect();
      document.removeEventListener("visibilitychange", onVisibility);
    };
  }, []);

  // Pointer tilt, fine pointers only. No preventDefault, so wheel and touch
  // scrolling are never intercepted, and touch devices keep autonomous motion.
  useEffect(() => {
    if (reducedMotion) return;
    if (typeof window === "undefined") return;
    if (!window.matchMedia(FINE_POINTER_QUERY).matches) return;

    const pane = paneRef.current;
    if (!pane) return;

    const move = (event: PointerEvent) => {
      if (event.pointerType === "touch") return;
      const box = pane.getBoundingClientRect();
      if (box.width <= 0 || box.height <= 0) return;
      const x = ((event.clientX - box.left) / box.width) * 2 - 1;
      const y = ((event.clientY - box.top) / box.height) * 2 - 1;
      pointerTarget.current = {
        x: Math.max(-1, Math.min(1, x)),
        y: Math.max(-1, Math.min(1, y)),
      };
    };
    const leave = () => {
      pointerTarget.current = { x: 0, y: 0 };
    };

    pane.addEventListener("pointermove", move, { passive: true });
    pane.addEventListener("pointerleave", leave);
    pane.addEventListener("pointercancel", leave);

    return () => {
      pane.removeEventListener("pointermove", move);
      pane.removeEventListener("pointerleave", leave);
      pane.removeEventListener("pointercancel", leave);
      pointerTarget.current = { x: 0, y: 0 };
    };
  }, [reducedMotion]);

  // One owned ticker for geometry and float.
  useEffect(() => {
    const pane = paneRef.current;
    const floatRoot = floatRef.current;
    if (!pane || !floatRoot) return;

    const frontPaths = Array.from(
      pane.querySelectorAll<SVGPathElement>('[data-orbit-group="front"] [data-orbit-ring]'),
    );
    const rearPaths = Array.from(
      pane.querySelectorAll<SVGPathElement>('[data-orbit-group="rear"] [data-orbit-ring]'),
    );
    if (frontPaths.length !== ORBIT_RINGS.length) return;
    if (rearPaths.length !== ORBIT_RINGS.length) return;

    lastTick.current = 0;

    const tick = () => {
      const now = performance.now();
      const previous = lastTick.current;
      const delta = previous > 0 ? Math.min((now - previous) / 1000, 0.05) : 0;
      lastTick.current = now;

      const canRun =
        !paused && !reducedMotion && visible.current && !document.hidden;

      if (!canRun) {
        pane.dataset.orbitRunning = "false";
        return;
      }

      const cpuStart = performance.now();

      phase.current += delta;

      const alpha = 1 - Math.exp(-delta / POINTER_TAU);
      const smooth = pointerSmooth.current;
      const target = pointerTarget.current;
      smooth.x += (target.x - smooth.x) * alpha;
      smooth.y += (target.y - smooth.y) * alpha;

      const frame = orbitFrame(
        phase.current,
        smooth.x * MAX_YAW,
        smooth.y * MAX_PITCH,
      );

      for (let index = 0; index < ORBIT_RINGS.length; index += 1) {
        const ring = frame[index];
        frontPaths[index].setAttribute("d", ring.front);
        rearPaths[index].setAttribute("d", ring.rear);
      }

      floatRoot.style.transform = `translate3d(0, ${orbitFloat(phase.current).toFixed(2)}px, 0)`;

      frames.current += 1;
      cpuSum.current += performance.now() - cpuStart;
      cpuSamples.current += 1;

      if (now - lastEmit.current >= METRICS_INTERVAL_MS) {
        lastEmit.current = now;
        pane.dataset.orbitRunning = "true";
        pane.dataset.orbitFrames = String(frames.current);
        pane.dataset.orbitPhase = phase.current.toFixed(2);
        pane.dataset.orbitCpu = (cpuSum.current / cpuSamples.current).toFixed(3);
        pane.dataset.orbitTilt = `${(smooth.x * MAX_YAW).toFixed(4)},${(smooth.y * MAX_PITCH).toFixed(4)}`;
        cpuSum.current = 0;
        cpuSamples.current = 0;
      }
    };

    // Announce the initial state so a test never has to infer it.
    pane.dataset.orbitRunning = paused || reducedMotion ? "false" : "true";
    pane.dataset.orbitFrames = String(frames.current);
    pane.dataset.orbitPhase = phase.current.toFixed(2);

    gsap.ticker.add(tick);
    return () => {
      gsap.ticker.remove(tick);
      lastTick.current = 0;
    };
  }, [paused, reducedMotion]);

  return (
    <div data-svc-orbit-pane ref={paneRef}>
      <div data-svc-orbit-float ref={floatRef}>
        {/*
          Two mirrored ring sets around one sphere is what produces real depth:
          the rear half is painted before the sphere, the front half after it.
        */}
        <svg
          data-svc-orbit
          viewBox={`0 0 ${ORBIT_VIEWBOX} ${ORBIT_VIEWBOX}`}
          role="img"
          aria-label="An orbital sculpture of pearl, coral and wine rings turning around a luminous sphere."
        >
          <defs>
            <radialGradient id="svc-orbit-halo" cx="50%" cy="50%" r="50%">
              <stop offset="0%" style={{ stopColor: "var(--svc-sphere-halo)" }} />
              <stop offset="58%" style={{ stopColor: "var(--svc-sphere-halo)" }} stopOpacity="0.45" />
              <stop offset="100%" style={{ stopColor: "var(--svc-sphere-halo)" }} stopOpacity="0" />
            </radialGradient>

            <radialGradient id="svc-orbit-body" cx="40%" cy="34%" r="50%">
              <stop offset="0%" style={{ stopColor: "var(--svc-sphere-core)" }} />
              <stop offset="34%" style={{ stopColor: "var(--svc-sphere-mid)" }} />
              <stop offset="72%" style={{ stopColor: "var(--svc-sphere-edge)" }} />
              <stop offset="100%" style={{ stopColor: "var(--svc-sphere-rim-fill)" }} />
            </radialGradient>

            <linearGradient id="svc-orbit-rim" x1="0.1" y1="0" x2="0.9" y2="1">
              <stop offset="0%" style={{ stopColor: "var(--svc-sphere-hi)" }} stopOpacity="0.9" />
              <stop offset="42%" style={{ stopColor: "var(--svc-sphere-hi)" }} stopOpacity="0.08" />
              <stop offset="100%" style={{ stopColor: "var(--svc-sphere-hi)" }} stopOpacity="0" />
            </linearGradient>

            <radialGradient id="svc-orbit-ground" cx="50%" cy="50%" r="50%">
              <stop offset="0%" style={{ stopColor: "var(--svc-sphere-shadow)" }} />
              <stop offset="100%" style={{ stopColor: "var(--svc-sphere-shadow)" }} stopOpacity="0" />
            </radialGradient>
          </defs>

          <ellipse
            className="orbit-ground"
            cx={ORBIT_VIEWBOX / 2}
            cy="806"
            rx="212"
            ry="38"
            fill="url(#svc-orbit-ground)"
          />

          <RingPaths layer="rear" />

          <g data-orbit-sphere aria-hidden>
            <circle className="orbit-halo" cx={ORBIT_VIEWBOX / 2} cy={ORBIT_VIEWBOX / 2} r="228" fill="url(#svc-orbit-halo)" />
            <circle className="orbit-body" cx={ORBIT_VIEWBOX / 2} cy={ORBIT_VIEWBOX / 2} r="145" fill="url(#svc-orbit-body)" />
            <circle
              className="orbit-rim"
              cx={ORBIT_VIEWBOX / 2}
              cy={ORBIT_VIEWBOX / 2}
              r="144.5"
              fill="url(#svc-orbit-rim)"
            />
            <circle className="orbit-edge" cx={ORBIT_VIEWBOX / 2} cy={ORBIT_VIEWBOX / 2} r="145" />
            <ellipse
              className="orbit-specular"
              cx="574"
              cy="547"
              rx="36"
              ry="23"
              transform="rotate(-28 574 547)"
            />
          </g>

          <RingPaths layer="front" />
        </svg>
      </div>
    </div>
  );
}
