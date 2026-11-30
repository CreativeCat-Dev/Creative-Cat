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
  createCanvasSculpture,
  type CanvasSculpture,
} from "./studio-sculpture.canvas";
import {
  createWebGLSculpture,
  type SculptureTheme,
  type WebGLSculpture,
} from "./studio-sculpture.shader";
import "./studio-sculpture.css";

/**
 * DEL-STUDIO-A — one sculpture driver, one owned ticker.
 *
 * The Canvas reference and the WebGL candidate share the same time, the same
 * requested float, the same time-based pointer smoothing and the same owned
 * GSAP ticker. In `both` mode the ticker draws both; in single mode it draws
 * only the active renderer. No React state participates in per-frame animation.
 *
 * Rendering stops when paused, reduced motion is requested, the stage is
 * offscreen or the document is hidden. `last` is reset on every resume, so no
 * accumulated time jump can occur.
 */

export type StudioRendererMode = "webgl" | "canvas" | "both";

export type StudioStatus = {
  mode: StudioRendererMode;
  renderer: "webgl" | "canvas" | "fallback";
  webgl: "ready" | "fallback" | "lost" | "error" | "unmounted";
  message?: string;
  frames: number;
  time: number;
  drawCalls: number;
  canvas?: { width: number; height: number; dpr: number };
  webglCanvas?: { width: number; height: number; dpr: number };
};

export type StudioMetrics = {
  mode: StudioRendererMode;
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
  mode?: StudioRendererMode;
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

export function StudioSculpture({
  mode = "webgl",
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
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const glRef = useRef<HTMLCanvasElement | null>(null);

  const canvasSculpture = useRef<CanvasSculpture | null>(null);
  const webglSculpture = useRef<WebGLSculpture | null>(null);

  const timeRef = useRef(0);
  const lastRef = useRef(0);
  const framesRef = useRef(0);
  const runningRef = useRef(false);
  const visibleRef = useRef(true);
  const statusRef = useRef<StudioStatus>({
    mode,
    renderer: forceFallback ? "fallback" : mode === "canvas" ? "canvas" : "webgl",
    webgl: forceFallback ? "fallback" : "ready",
    frames: 0,
    time: 0,
    drawCalls: 0,
  });
  const metricsRef = useRef<StudioMetrics>({
    mode,
    samples: 0,
    medianMs: 0,
    p95Ms: 0,
    dropped: 0,
    delayed: 0,
    cpuMs: 0,
    fps: 0,
    gpuTiming: "unsupported",
  });

  const targetRef = useRef<{ canvas: Pointer; webgl: Pointer }>({
    canvas: { ...ZERO_POINTER },
    webgl: { ...ZERO_POINTER },
  });
  const smoothRef = useRef<{ canvas: Pointer; webgl: Pointer }>({
    canvas: { ...ZERO_POINTER },
    webgl: { ...ZERO_POINTER },
  });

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

  const samplesRef = useRef<
    Array<{ interval: number; cpu: number; drawCalls: number }>
  >([]);
  const lastEmitRef = useRef(0);

  const emitStatus = useCallback(() => {
    const root = rootRef.current;
    const canvasStats = canvasSculpture.current?.stats();
    const webglStats = webglSculpture.current?.stats();
    const status: StudioStatus = {
      ...statusRef.current,
      mode,
      frames: framesRef.current,
      time: timeRef.current,
      drawCalls:
        (canvasSculpture.current ? 1 : 0) + (webglSculpture.current ? 1 : 0),
      canvas: canvasStats,
      webglCanvas: webglStats,
    };
    statusRef.current = status;
    if (root) {
      root.dataset.frames = String(status.frames);
      root.dataset.time = status.time.toFixed(2);
      root.dataset.renderer = status.renderer;
      root.dataset.running = runningRef.current ? "true" : "false";
      root.dataset.pointer = `${smoothRef.current.webgl.x.toFixed(3)},${smoothRef.current.webgl.y.toFixed(3)}`;
    }
    onStatusRef.current?.(status);
  }, [mode]);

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
      mode,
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
  }, [mode]);

  function resetClock(): void {
    lastRef.current = 0;
  }

  // Create and dispose the renderers. Theme, speed, strength and dpr updates go
  // through the setters below, so a slider never rebuilds a WebGL program.
  useEffect(() => {
    const root = rootRef.current;
    if (!root) return;

    if (forceFallback) {
      statusRef.current = {
        ...statusRef.current,
        mode,
        renderer: "fallback",
        webgl: "fallback",
      };
      root.dataset.renderer = "fallback";
      runningRef.current = false;
      const pane = glRef.current?.closest<HTMLElement>(
        '[data-sculpture-pane="webgl"]',
      );
      if (pane) pane.dataset.paneStatus = "fallback";
      if (glRef.current) glRef.current.style.opacity = "0";
      emitStatus();
      return;
    }

    if (mode !== "webgl" && canvasRef.current) {
      canvasSculpture.current = createCanvasSculpture({
        canvas: canvasRef.current,
        theme,
        strength,
        dprCap,
      });
    }

    if (mode !== "canvas" && glRef.current) {
      webglSculpture.current = createWebGLSculpture({
        canvas: glRef.current,
        theme,
        strength,
        dprCap,
        onContextLost: () => {
          statusRef.current = {
            ...statusRef.current,
            renderer: "fallback",
            webgl: "lost",
          };
          if (glRef.current) {
            glRef.current.style.opacity = "0";
            const pane = glRef.current.closest<HTMLElement>(
              '[data-sculpture-pane="webgl"]',
            );
            if (pane) pane.dataset.paneStatus = "fallback";
          }
          emitStatus();
        },
        onContextRestored: () => {
          statusRef.current = {
            ...statusRef.current,
            renderer: "webgl",
            webgl: "ready",
          };
          if (glRef.current) {
            glRef.current.style.opacity = "1";
            const pane = glRef.current.closest<HTMLElement>(
              '[data-sculpture-pane="webgl"]',
            );
            if (pane) pane.dataset.paneStatus = "live";
          }
          resetClock();
          emitStatus();
        },
        onProgramError: (message) => {
          statusRef.current = {
            ...statusRef.current,
            renderer: "fallback",
            webgl: "error",
            message,
          };
          if (glRef.current) {
            glRef.current.style.opacity = "0";
            const pane = glRef.current.closest<HTMLElement>(
              '[data-sculpture-pane="webgl"]',
            );
            if (pane) pane.dataset.paneStatus = "fallback";
          }
          emitStatus();
        },
      });
    }

    const canvasReady = Boolean(canvasSculpture.current);
    const webglReady = Boolean(webglSculpture.current);

    statusRef.current = {
      ...statusRef.current,
      mode,
      renderer:
        mode === "canvas" || (mode === "both" && canvasReady && !webglReady)
          ? "canvas"
          : webglReady
            ? "webgl"
            : "fallback",
      webgl:
        mode === "canvas" ? "unmounted" : webglReady ? "ready" : "fallback",
      frames: 0,
      time: timeRef.current,
      drawCalls: (canvasReady ? 1 : 0) + (webglReady ? 1 : 0),
    };
    root.dataset.renderer = statusRef.current.renderer;
    framesRef.current = 0;

    // One static frame for reduced motion, a paused start or a first paint.
    if (canvasRef.current) {
      const pane = canvasRef.current.closest<HTMLElement>(
        '[data-sculpture-pane="canvas"]',
      );
      if (pane) pane.dataset.paneStatus = canvasReady ? "live" : "fallback";
    }
    if (glRef.current) {
      const pane = glRef.current.closest<HTMLElement>(
        '[data-sculpture-pane="webgl"]',
      );
      if (pane) pane.dataset.paneStatus = webglReady ? "live" : "fallback";
    }

    const drawOnce = () => {
      const at = timeRef.current;
      if (canvasSculpture.current?.draw(at, 0, 0)) {
        // first frame is enough to reveal the Canvas baseline
      }
      if (webglSculpture.current?.draw(at, 0, 0)) {
        if (glRef.current) glRef.current.style.opacity = "1";
      }
    };
    drawOnce();
    emitStatus();

    return () => {
      canvasSculpture.current?.dispose();
      webglSculpture.current?.dispose();
      canvasSculpture.current = null;
      webglSculpture.current = null;
      samplesRef.current = [];
      framesRef.current = 0;
      runningRef.current = false;
    };
    // The renderer set is rebuilt only when the mode or fallback choice changes.
    // Theme / strength / dpr are applied through the setters in the next effect.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [mode, forceFallback]);

  // Live property updates without recreating contexts.
  useEffect(() => {
    canvasSculpture.current?.setTheme(theme);
    webglSculpture.current?.setTheme(theme);
    canvasSculpture.current?.setStrength(strength);
    webglSculpture.current?.setStrength(strength);
    canvasSculpture.current?.setDprCap(dprCap);
    webglSculpture.current?.setDprCap(dprCap);
    statusRef.current = { ...statusRef.current, mode };
    const root = rootRef.current;
    if (root) root.dataset.theme = theme;

    // A paused or reduced scene still has to reflect a theme or material change.
    if (paused || reducedMotion) {
      canvasSculpture.current?.draw(timeRef.current, 0, 0);
      if (webglSculpture.current?.draw(timeRef.current, 0, 0)) {
        if (glRef.current) glRef.current.style.opacity = "1";
      }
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

    const bindings: Array<{
      element: HTMLElement;
      key: "canvas" | "webgl";
      move: (event: PointerEvent) => void;
      leave: () => void;
    }> = [];

    const attach = (element: HTMLElement | null, key: "canvas" | "webgl") => {
      if (!element) return;
      const move = (event: PointerEvent) => {
        if (event.pointerType === "touch") return;
        const box = element.getBoundingClientRect();
        if (box.width <= 0 || box.height <= 0) return;
        const x = ((event.clientX - box.left - box.width / 2) / box.width) * 2;
        const y = ((event.clientY - box.top - box.height / 2) / box.height) * 2;
        targetRef.current[key] = {
          x: Math.max(-1, Math.min(1, x)),
          y: Math.max(-1, Math.min(1, y)),
        };
      };
      const leave = () => {
        targetRef.current[key] = { ...ZERO_POINTER };
      };
      element.addEventListener("pointermove", move, { passive: true });
      element.addEventListener("pointerleave", leave);
      element.addEventListener("pointercancel", leave);
      bindings.push({ element, key, move, leave });
    };

    attach(canvasRef.current, "canvas");
    attach(glRef.current, "webgl");

    return () => {
      bindings.forEach(({ element, move, leave }) => {
        element.removeEventListener("pointermove", move);
        element.removeEventListener("pointerleave", leave);
        element.removeEventListener("pointercancel", leave);
      });
    };
  }, [interactive, mode]);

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

  // One owned ticker for every active renderer.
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
      smooth.canvas.x += (target.canvas.x - smooth.canvas.x) * alpha;
      smooth.canvas.y += (target.canvas.y - smooth.canvas.y) * alpha;
      smooth.webgl.x += (target.webgl.x - smooth.webgl.x) * alpha;
      smooth.webgl.y += (target.webgl.y - smooth.webgl.y) * alpha;

      const cpuStart = performance.now();
      let drawCalls = 0;
      if (canvasSculpture.current) {
        if (
          canvasSculpture.current.draw(
            timeRef.current,
            smooth.canvas.x,
            smooth.canvas.y,
          )
        ) {
          drawCalls += 1;
        }
      }
      if (webglSculpture.current) {
        if (
          webglSculpture.current.draw(
            timeRef.current,
            smooth.webgl.x,
            smooth.webgl.y,
          )
        ) {
          drawCalls += 1;
          if (glRef.current) glRef.current.style.opacity = "1";
        }
      }
      const cpu = performance.now() - cpuStart;
      framesRef.current += 1;

      samplesRef.current.push({
        interval,
        cpu,
        drawCalls,
      });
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
        smoothRef.current = {
          canvas: { ...ZERO_POINTER },
          webgl: { ...ZERO_POINTER },
        };
        targetRef.current = {
          canvas: { ...ZERO_POINTER },
          webgl: { ...ZERO_POINTER },
        };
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
      data-mode={mode}
      data-theme={theme}
      data-renderer={forceFallback ? "fallback" : mode}
      data-running="false"
      className={className}
    >
      {mode !== "webgl" ? (
        <div
          data-sculpture-pane="canvas"
          data-pane-status="pending"
          data-label="Canvas reference"
        >
          <canvas ref={canvasRef} aria-hidden />
        </div>
      ) : null}

      {mode !== "canvas" ? (
        <div
          data-sculpture-pane="webgl"
          data-pane-status="pending"
          data-label="WebGL candidate"
        >
          {fallback}
          <canvas ref={glRef} aria-hidden />
        </div>
      ) : null}
    </div>
  );
}
