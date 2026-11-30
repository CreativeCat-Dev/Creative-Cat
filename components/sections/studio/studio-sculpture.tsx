"use client";

import gsap from "gsap";
import {
  useCallback,
  useEffect,
  useImperativeHandle,
  useRef,
  type ReactNode,
  type Ref,
} from "react";
import {
  createWebGLSculpture,
  type SculptureTheme,
  type WebGLSculpture,
} from "./studio-sculpture.shader";
import "./studio-sculpture.css";

/**
 * DEL-STUDIO-B — production sculpture driver.
 *
 * The owner selected the WebGL material. Only that renderer is imported and
 * instantiated here; the authoritative Canvas baseline
 * (`studio-sculpture.canvas.ts`) remains in the repository as a reference but is
 * not part of the production bundle.
 *
 * Ownership:
 *
 * - one owned GSAP ticker callback for the active renderer;
 * - one WebGL program, one buffer and one draw call per frame;
 * - no React state per frame;
 * - rendering stops while paused, reduced motion is requested, the stage is
 *   offscreen or the document is hidden.
 *
 * The static fallback stays visible until a live WebGL frame succeeds. On
 * context loss the fallback returns; restoration rebuilds the program and the
 * fallback remains until the rebuilt program draws again.
 */

export type StudioStatus = {
  renderer: "webgl" | "fallback";
  webgl: "ready" | "fallback" | "lost" | "error" | "unmounted";
  message?: string;
  frames: number;
  time: number;
  drawCalls: number;
  webglCanvas?: { width: number; height: number; dpr: number };
};

export type StudioMetrics = {
  samples: number;
  medianMs: number;
  p95Ms: number;
  dropped: number;
  delayed: number;
  cpuMs: number;
  fps: number;
  gpuTiming: "unsupported";
};

export type StudioSculptureHandle = {
  status: () => StudioStatus;
  metrics: () => StudioMetrics;
  loseContext: () => boolean;
  restoreContext: () => boolean;
  reset: () => void;
};

type StudioSculptureProps = {
  theme?: SculptureTheme;
  speed?: number;
  strength?: number;
  paused?: boolean;
  reducedMotion?: boolean;
  dprCap?: number;
  interactive?: boolean;
  forceFallback?: boolean;
  fallback?: ReactNode;
  className?: string;
  onStatus?: (status: StudioStatus) => void;
  onMetrics?: (metrics: StudioMetrics) => void;
  ref?: Ref<StudioSculptureHandle>;
};

type Pointer = { x: number; y: number };

const ZERO_POINTER: Pointer = { x: 0, y: 0 };
const POINTER_TAU = 0.23;
const MAX_SAMPLES = 240;
const METRICS_INTERVAL = 320;

function paneOf(canvas: HTMLCanvasElement | null): HTMLElement | null {
  return canvas?.closest<HTMLElement>('[data-sculpture-pane="webgl"]') ?? null;
}

export function StudioSculpture({
  theme = "light",
  speed = 0.9,
  strength = 0.4,
  paused = false,
  reducedMotion = false,
  dprCap = 1.5,
  interactive = true,
  forceFallback = false,
  fallback,
  className,
  onStatus,
  onMetrics,
  ref,
}: StudioSculptureProps) {
  const rootRef = useRef<HTMLDivElement | null>(null);
  const glRef = useRef<HTMLCanvasElement | null>(null);
  const webglSculpture = useRef<WebGLSculpture | null>(null);

  const timeRef = useRef(0);
  const lastRef = useRef(0);
  const framesRef = useRef(0);
  const runningRef = useRef(false);
  const visibleRef = useRef(true);

  const statusRef = useRef<StudioStatus>({
    renderer: "fallback",
    webgl: forceFallback ? "fallback" : "unmounted",
    frames: 0,
    time: 0,
    drawCalls: 0,
  });
  const metricsRef = useRef<StudioMetrics>({
    samples: 0,
    medianMs: 0,
    p95Ms: 0,
    dropped: 0,
    delayed: 0,
    cpuMs: 0,
    fps: 0,
    gpuTiming: "unsupported",
  });

  const targetRef = useRef<Pointer>({ ...ZERO_POINTER });
  const smoothRef = useRef<Pointer>({ ...ZERO_POINTER });

  const propsRef = useRef({
    speed,
    strength,
    paused,
    reducedMotion,
    interactive,
    forceFallback,
  });

  const onStatusRef = useRef(onStatus);
  const onMetricsRef = useRef(onMetrics);
  const samplesRef = useRef<Array<{ interval: number; cpu: number }>>([]);
  const lastEmitRef = useRef(0);

  useEffect(() => {
    propsRef.current = {
      speed,
      strength,
      paused,
      reducedMotion,
      interactive,
      forceFallback,
    };
  }, [speed, strength, paused, reducedMotion, interactive, forceFallback]);

  useEffect(() => {
    onStatusRef.current = onStatus;
  }, [onStatus]);

  useEffect(() => {
    onMetricsRef.current = onMetrics;
  }, [onMetrics]);

  const emitStatus = useCallback(() => {
    const root = rootRef.current;
    const stats = webglSculpture.current?.stats();
    const status: StudioStatus = {
      ...statusRef.current,
      frames: framesRef.current,
      time: timeRef.current,
      drawCalls: webglSculpture.current ? 1 : 0,
      webglCanvas: stats,
    };
    statusRef.current = status;
    if (root) {
      root.dataset.frames = String(status.frames);
      root.dataset.time = status.time.toFixed(2);
      root.dataset.renderer = status.renderer;
      root.dataset.running = runningRef.current ? "true" : "false";
      root.dataset.pointer = `${smoothRef.current.x.toFixed(3)},${smoothRef.current.y.toFixed(3)}`;
    }
    onStatusRef.current?.(status);
  }, []);

  const emitMetrics = useCallback(() => {
    const samples = samplesRef.current;
    if (samples.length === 0) return;
    const intervals = samples.map((sample) => sample.interval).sort((a, b) => a - b);
    const median = intervals[Math.floor(intervals.length * 0.5)] ?? 0;
    const p95 = intervals[Math.floor(intervals.length * 0.95)] ?? 0;
    const average =
      samples.reduce((total, sample) => total + sample.interval, 0) /
      samples.length;
    const cpu =
      samples.reduce((total, sample) => total + sample.cpu, 0) / samples.length;
    const metrics: StudioMetrics = {
      samples: samples.length,
      medianMs: +median.toFixed(2),
      p95Ms: +p95.toFixed(2),
      dropped: samples.filter((sample) => sample.interval > 20).length,
      delayed: samples.filter((sample) => sample.interval > 33.4).length,
      cpuMs: +cpu.toFixed(2),
      fps: average > 0 ? +(1000 / average).toFixed(1) : 0,
      gpuTiming: "unsupported",
    };
    metricsRef.current = metrics;
    onMetricsRef.current?.(metrics);
  }, []);

  function resetClock(): void {
    lastRef.current = 0;
  }

  /**
   * Reveal the live canvas only after a successful draw. Before that the static
   * fallback under the canvas is the visible surface.
   */
  const reveal = useCallback((drawn: boolean) => {
    const canvas = glRef.current;
    if (!canvas) return;
    const pane = paneOf(canvas);
    if (pane) pane.dataset.paneStatus = drawn ? "live" : "fallback";
    canvas.style.opacity = drawn ? "1" : "0";
    if (drawn && statusRef.current.renderer !== "webgl") {
      statusRef.current = {
        ...statusRef.current,
        renderer: "webgl",
        webgl: "ready",
      };
    }
  }, []);

  const drawOnce = useCallback(() => {
    const drawn =
      webglSculpture.current?.draw(
        timeRef.current,
        smoothRef.current.x,
        smoothRef.current.y,
      ) ?? false;
    reveal(drawn);
    emitStatus();
    return drawn;
  }, [emitStatus, reveal]);

  // Create and dispose the renderer. Theme, speed, strength and dpr changes go
  // through the setters below, so a preference change never rebuilds the program.
  useEffect(() => {
    const root = rootRef.current;
    const canvas = glRef.current;
    if (!root || !canvas) return;

    if (forceFallback) {
      statusRef.current = {
        ...statusRef.current,
        renderer: "fallback",
        webgl: "fallback",
      };
      root.dataset.renderer = "fallback";
      runningRef.current = false;
      const pane = paneOf(glRef.current);
      if (pane) pane.dataset.paneStatus = "fallback";
      if (glRef.current) glRef.current.style.opacity = "0";
      emitStatus();
      return;
    }

    const renderer = createWebGLSculpture({
      canvas,
      theme,
      strength,
      dprCap,
      onContextLost: () => {
        statusRef.current = {
          ...statusRef.current,
          renderer: "fallback",
          webgl: "lost",
        };
        const pane = paneOf(glRef.current);
        if (pane) pane.dataset.paneStatus = "fallback";
        if (glRef.current) glRef.current.style.opacity = "0";
        emitStatus();
      },
      onContextRestored: () => {
        // The program has been rebuilt, but the fallback stays visible until the
        // rebuilt program draws a frame.
        statusRef.current = {
          ...statusRef.current,
          renderer: "fallback",
          webgl: "ready",
        };
        const pane = paneOf(glRef.current);
        if (pane) pane.dataset.paneStatus = "fallback";
        if (glRef.current) glRef.current.style.opacity = "0";
        resetClock();
        drawOnce();
      },
      onProgramError: (message) => {
        statusRef.current = {
          ...statusRef.current,
          renderer: "fallback",
          webgl: "error",
          message,
        };
        const pane = paneOf(glRef.current);
        if (pane) pane.dataset.paneStatus = "fallback";
        if (glRef.current) glRef.current.style.opacity = "0";
        emitStatus();
      },
    });

    webglSculpture.current = renderer;

    if (renderer) {
      statusRef.current = {
        ...statusRef.current,
        renderer: "fallback",
        webgl: "ready",
        frames: 0,
        time: timeRef.current,
        drawCalls: 1,
        message: undefined,
      };
    } else if (statusRef.current.webgl !== "error") {
      statusRef.current = {
        ...statusRef.current,
        renderer: "fallback",
        webgl: "fallback",
        frames: 0,
        time: timeRef.current,
        drawCalls: 0,
      };
    }
    root.dataset.renderer = statusRef.current.renderer;
    framesRef.current = 0;

    const pane = paneOf(glRef.current);
    if (pane) pane.dataset.paneStatus = "pending";

    // One static frame for the first paint. If it fails, the fallback stays.
    drawOnce();

    return () => {
      webglSculpture.current?.dispose();
      webglSculpture.current = null;
      samplesRef.current = [];
      framesRef.current = 0;
      runningRef.current = false;
    };
    // The renderer is rebuilt only when the fallback choice changes. Theme,
    // strength and dpr are applied through the setters in the next effect.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [forceFallback]);

  // Live property updates without recreating the context.
  useEffect(() => {
    webglSculpture.current?.setTheme(theme);
    webglSculpture.current?.setStrength(strength);
    webglSculpture.current?.setDprCap(dprCap);
    const root = rootRef.current;
    if (root) root.dataset.theme = theme;

    // A paused or reduced scene still has to reflect a theme or material change.
    if (paused || reducedMotion) {
      drawOnce();
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [theme, strength, dprCap, paused, reducedMotion]);

  // Pointer attraction: fine pointers only. No preventDefault, so native touch
  // and wheel scrolling are never intercepted.
  useEffect(() => {
    if (!interactive) return;
    if (typeof window === "undefined") return;
    const fine = window.matchMedia("(hover: hover) and (pointer: fine)");
    if (!fine.matches) return;

    const canvas = glRef.current;
    if (!canvas) return;

    const move = (event: PointerEvent) => {
      if (event.pointerType === "touch") return;
      const box = canvas.getBoundingClientRect();
      if (box.width <= 0 || box.height <= 0) return;
      const x = ((event.clientX - box.left - box.width / 2) / box.width) * 2;
      const y = ((event.clientY - box.top - box.height / 2) / box.height) * 2;
      targetRef.current = {
        x: Math.max(-1, Math.min(1, x)),
        y: Math.max(-1, Math.min(1, y)),
      };
    };
    const leave = () => {
      targetRef.current = { ...ZERO_POINTER };
    };

    canvas.addEventListener("pointermove", move, { passive: true });
    canvas.addEventListener("pointerleave", leave);
    canvas.addEventListener("pointercancel", leave);
    return () => {
      canvas.removeEventListener("pointermove", move);
      canvas.removeEventListener("pointerleave", leave);
      canvas.removeEventListener("pointercancel", leave);
    };
  }, [interactive]);

  // Offscreen and document-hidden suspension.
  useEffect(() => {
    const root = rootRef.current;
    if (!root) return;

    const observer = new IntersectionObserver(
      (entries) => {
        const entry = entries[0];
        visibleRef.current = Boolean(entry?.isIntersecting);
        if (visibleRef.current) resetClock();
        if (rootRef.current) {
          rootRef.current.dataset.visible = visibleRef.current ? "true" : "false";
        }
      },
      { rootMargin: "160px" },
    );
    observer.observe(root);

    const onVisibility = () => {
      if (!document.hidden) resetClock();
      if (rootRef.current) {
        rootRef.current.dataset.hidden = document.hidden ? "true" : "false";
      }
    };
    document.addEventListener("visibilitychange", onVisibility);

    return () => {
      observer.disconnect();
      document.removeEventListener("visibilitychange", onVisibility);
    };
  }, []);

  // One owned ticker for the single production renderer.
  useEffect(() => {
    const tick = () => {
      const now = performance.now();
      const previous = lastRef.current;
      const interval = previous > 0 ? Math.min(now - previous, 50) : 16.7;
      lastRef.current = now;

      const active = propsRef.current;
      const root = rootRef.current;
      const canRun =
        !active.paused &&
        !active.reducedMotion &&
        !active.forceFallback &&
        visibleRef.current &&
        !document.hidden;

      runningRef.current = canRun;
      if (root) root.dataset.running = canRun ? "true" : "false";

      if (!canRun) {
        if (root) root.dataset.lastInterval = interval.toFixed(2);
        return;
      }

      const dt = Math.min(interval / 1000, 0.05);
      timeRef.current += dt * active.speed;

      const alpha = 1 - Math.exp(-dt / POINTER_TAU);
      const smooth = smoothRef.current;
      const target = targetRef.current;
      smooth.x += (target.x - smooth.x) * alpha;
      smooth.y += (target.y - smooth.y) * alpha;

      const cpuStart = performance.now();
      const drawn =
        webglSculpture.current?.draw(
          timeRef.current,
          smooth.x,
          smooth.y,
        ) ?? false;
      const cpu = performance.now() - cpuStart;

      if (drawn) {
        framesRef.current += 1;
        const canvas = glRef.current;
        if (canvas) {
          canvas.style.opacity = "1";
          const pane = paneOf(canvas);
          if (pane && pane.dataset.paneStatus !== "live") {
            pane.dataset.paneStatus = "live";
          }
        }
        if (statusRef.current.renderer !== "webgl") {
          statusRef.current = {
            ...statusRef.current,
            renderer: "webgl",
            webgl: "ready",
          };
        }
      }

      samplesRef.current.push({ interval, cpu });
      if (samplesRef.current.length > MAX_SAMPLES) {
        samplesRef.current.shift();
      }

      if (now - lastEmitRef.current >= METRICS_INTERVAL) {
        lastEmitRef.current = now;
        emitMetrics();
        emitStatus();
      }
    };

    gsap.ticker.add(tick);
    return () => {
      gsap.ticker.remove(tick);
    };
  }, [emitMetrics, emitStatus]);

  useImperativeHandle(
    ref,
    () => ({
      status: () => statusRef.current,
      metrics: () => metricsRef.current,
      loseContext: () => webglSculpture.current?.loseContext() ?? false,
      restoreContext: () => webglSculpture.current?.restoreContext() ?? false,
      reset: () => {
        timeRef.current = 0;
        smoothRef.current = { ...ZERO_POINTER };
        targetRef.current = { ...ZERO_POINTER };
        samplesRef.current = [];
        framesRef.current = 0;
        resetClock();
      },
    }),
    [],
  );

  return (
    <div
      ref={rootRef}
      data-studio-sculpture
      data-theme={theme}
      data-renderer={forceFallback ? "fallback" : "fallback"}
      data-running="false"
      className={className}
    >
      <div
        data-sculpture-pane="webgl"
        data-pane-status="pending"
      >
        {fallback}
        <canvas ref={glRef} aria-hidden />
      </div>
    </div>
  );
}
