"use client";

import gsap from "gsap";
import { useGSAP } from "@gsap/react";
import { useEffect, useRef, useState } from "react";
import { getLenis } from "@/lib/lenis";
import { getScrollTrigger } from "@/lib/scroll-trigger";
import {
  PROCESS_EYEBROW,
  PROCESS_HEADING,
  PROCESS_STAGES,
  PROCESS_SUPPORT,
} from "./service-process.data";
import type { ProcessScene } from "./process-scene";

/**
 * Kinetic process gallery.
 *
 * One progress value (0 to 4) drives everything: the camera pan across five 3D
 * sculptures, the stage text, the tab underline and the progress bar. Its
 * source depends on the device:
 * - Desktop (>=1024px wide and >=680px tall, motion allowed): the section pins
 *   and vertical scroll maps to horizontal travel, so every stage is seen in
 *   order and the page continues afterwards.
 * - Otherwise (touch, small, reduced motion): no pin. Tabs and the arrow keys
 *   move between stages; reduced motion jumps instantly.
 * Dragging a sculpture rotates it with inertia in every mode. Three.js is
 * loaded lazily; if WebGL is unavailable the text, tabs and arrows still work.
 */

const LAST = PROCESS_STAGES.length - 1;
const pad2 = (n: number) => String(n).padStart(2, "0");

export function ServiceProcessGallery() {
  const rootRef = useRef<HTMLDivElement>(null);
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const sceneRef = useRef<ProcessScene | null>(null);
  const proxy = useRef({ value: 0 });
  const pinned = useRef<{ start: number; end: number } | null>(null);
  const reduced = useRef(false);
  const [active, setActive] = useState(0);
  const [webgl, setWebgl] = useState(true);
  const activeRef = useRef(0);

  /** Apply a progress value to the scene and the CSS-driven indicators. */
  const apply = (value: number) => {
    const root = rootRef.current;
    sceneRef.current?.setProgress(value);
    root?.style.setProperty("--proc-p", String(value / LAST));
    const next = Math.min(LAST, Math.max(0, Math.round(value)));
    if (next !== activeRef.current) {
      activeRef.current = next;
      setActive(next);
    }
  };

  const goTo = (index: number) => {
    const target = Math.min(LAST, Math.max(0, index));
    const range = pinned.current;
    if (range) {
      const top = range.start + (target / LAST) * (range.end - range.start);
      const lenis = getLenis();
      if (lenis) lenis.scrollTo(top, { duration: 1.1 });
      else window.scrollTo({ top, behavior: "smooth" });
      return;
    }
    if (reduced.current) {
      proxy.current.value = target;
      apply(target);
      return;
    }
    gsap.to(proxy.current, {
      value: target,
      duration: 1,
      ease: "power3.inOut",
      overwrite: true,
      onUpdate: () => apply(proxy.current.value),
    });
  };

  /* ------------------------------------------------------- WebGL lifecycle */
  useEffect(() => {
    const canvas = canvasRef.current;
    const root = rootRef.current;
    if (!canvas || !root) return;
    let disposed = false;
    let observer: IntersectionObserver | null = null;
    let resizeObserver: ResizeObserver | null = null;
    let onVisibility: (() => void) | null = null;
    const motionQuery = window.matchMedia("(prefers-reduced-motion: reduce)");
    reduced.current = motionQuery.matches;

    import("./process-scene")
      .then(({ createProcessScene }) => {
        if (disposed) return;
        const scene = createProcessScene({
          canvas,
          reducedMotion: motionQuery.matches,
          // Wide layouts sit the sculpture right of the text column.
          offsetFor: (w) => (w >= 900 ? 0.3 : 0),
        });
        sceneRef.current = scene;
        scene.resize();
        scene.setProgress(proxy.current.value);

        let visible = false;
        const sync = () =>
          scene.setRunning(visible && !document.hidden && !motionQuery.matches);
        observer = new IntersectionObserver(
          ([entry]) => {
            visible = entry.isIntersecting;
            sync();
          },
          { rootMargin: "120px" },
        );
        observer.observe(root);
        onVisibility = sync;
        document.addEventListener("visibilitychange", sync);
        resizeObserver = new ResizeObserver(() => scene.resize());
        resizeObserver.observe(canvas);
      })
      .catch(() => setWebgl(false));

    return () => {
      disposed = true;
      observer?.disconnect();
      resizeObserver?.disconnect();
      if (onVisibility) document.removeEventListener("visibilitychange", onVisibility);
      sceneRef.current?.dispose();
      sceneRef.current = null;
    };
  }, []);

  /* ------------------------------------------------------------- scrolling */
  useGSAP(
    () => {
      const root = rootRef.current;
      if (!root) return;
      const ScrollTrigger = getScrollTrigger();
      const mm = gsap.matchMedia();

      mm.add(
        "(min-width: 1024px) and (min-height: 680px) and (prefers-reduced-motion: no-preference)",
        () => {
          const section = root.closest<HTMLElement>("[data-service-process]") ?? root;
          const st = ScrollTrigger.create({
            trigger: section,
            start: "top top",
            end: () => `+=${Math.round(window.innerHeight * LAST * 0.75)}`,
            pin: true,
            anticipatePin: 1,
            invalidateOnRefresh: true,
            onRefresh: (self) => {
              pinned.current = { start: self.start, end: self.end };
            },
            onUpdate: (self) => {
              gsap.to(proxy.current, {
                value: self.progress * LAST,
                duration: 0.7,
                ease: "power3.out",
                overwrite: true,
                onUpdate: () => apply(proxy.current.value),
              });
            },
          });
          pinned.current = { start: st.start, end: st.end };
          return () => {
            pinned.current = null;
            st.kill();
          };
        },
      );

      return () => mm.revert();
    },
    { scope: rootRef },
  );

  /* --------------------------------------------------- stage text entrance */
  useGSAP(
    () => {
      if (reduced.current) return;
      const panel = rootRef.current?.querySelector<HTMLElement>(
        '[data-proc-panel][data-active="true"]',
      );
      if (!panel) return;
      gsap.fromTo(
        panel.children,
        { y: 22, autoAlpha: 0 },
        { y: 0, autoAlpha: 1, duration: 0.7, stagger: 0.08, ease: "power3.out" },
      );
    },
    { dependencies: [active], scope: rootRef },
  );

  const onKeyDown = (e: React.KeyboardEvent) => {
    if (e.key === "ArrowRight") goTo(activeRef.current + 1);
    else if (e.key === "ArrowLeft") goTo(activeRef.current - 1);
    else return;
    e.preventDefault();
  };

  return (
    <div ref={rootRef} data-proc-gallery onKeyDown={onKeyDown}>
      <header data-proc-header>
        <div>
          <p data-proc-eyebrow>{PROCESS_EYEBROW}</p>
          <h2 id="service-process-title" data-proc-title>
            {PROCESS_HEADING}
          </h2>
        </div>
        <p data-proc-support>{PROCESS_SUPPORT}</p>
      </header>

      <div data-proc-tabs role="group" aria-label="Creative process stages">
        {PROCESS_STAGES.map((stage, index) => (
          <button
            key={stage.id}
            type="button"
            data-proc-tab
            aria-current={index === active ? "step" : undefined}
            data-active={index === active}
            onClick={() => goTo(index)}
          >
            <span data-proc-tab-index>{pad2(stage.order)}</span>
            <span>{stage.title}</span>
          </button>
        ))}
        <span data-proc-tabs-fill aria-hidden />
      </div>

      <div data-proc-stage>
        <canvas
          ref={canvasRef}
          data-proc-canvas
          aria-hidden
          hidden={!webgl}
        />
        <div data-proc-copy aria-live="polite">
          {PROCESS_STAGES.map((stage, index) => (
            <div
              key={stage.id}
              data-proc-panel
              data-active={index === active}
              aria-hidden={index !== active}
            >
              <p data-proc-stage-meta aria-hidden>
                {pad2(stage.order)} <span>/ {pad2(PROCESS_STAGES.length)}</span>
              </p>
              <h3 data-proc-stage-title>{stage.title}</h3>
              <p data-proc-stage-desc>{stage.description}</p>
            </div>
          ))}
        </div>
        <div data-proc-hint>
          <p data-proc-hint-count aria-hidden>
            {pad2(active + 1)} <span>/ {pad2(PROCESS_STAGES.length)}</span>
          </p>
          <p data-proc-hint-text>
            {webgl ? "Drag the sculpture, " : ""}swipe, scroll or use ← → to move between stages
          </p>
        </div>

      </div>
    </div>
  );
}
