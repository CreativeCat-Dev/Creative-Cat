"use client";

import { useRef, useState, useSyncExternalStore } from "react";
import { microLabel, focusRing } from "@/lib/ui";
import { cn } from "@/lib/utils";
import { StudioFallback } from "@/components/sections/studio/studio-fallback";
import {
  StudioSculpture,
  type StudioMetrics,
  type StudioSculptureHandle,
  type StudioStatus,
} from "@/components/sections/studio/studio-sculpture";

type RendererChoice = "webgl" | "canvas" | "both" | "fallback";
type ThemeChoice = "light" | "dark";

const RENDERER_CHOICES: Array<{ value: RendererChoice; label: string }> = [
  { value: "webgl", label: "WebGL" },
  { value: "canvas", label: "Canvas" },
  { value: "both", label: "Compare" },
  { value: "fallback", label: "Fallback" },
];

const REDUCED_QUERY = "(prefers-reduced-motion: reduce)";

function subscribeReduced(callback: () => void) {
  const query = window.matchMedia(REDUCED_QUERY);
  query.addEventListener("change", callback);
  return () => query.removeEventListener("change", callback);
}

function getReducedSnapshot() {
  return window.matchMedia(REDUCED_QUERY).matches;
}

function getReducedServerSnapshot() {
  return false;
}

function Stat({ label, value }: { label: string; value: string }) {
  return (
    <div className="rounded-lg border border-white/10 bg-white/[0.03] px-3 py-2.5">
      <dt className="text-[10px] tracking-[0.14em] text-white/45 uppercase">
        {label}
      </dt>
      <dd className="mt-1 font-mono text-[13px] leading-tight text-white/90">
        {value}
      </dd>
    </div>
  );
}

export function StudioLab() {
  const sculptureRef = useRef<StudioSculptureHandle>(null);
  const [renderer, setRenderer] = useState<RendererChoice>("webgl");
  const [theme, setTheme] = useState<ThemeChoice>("light");
  const [speed, setSpeed] = useState(0.9);
  const [strength, setStrength] = useState(0.4);
  const [paused, setPaused] = useState(false);
  const [dprCap, setDprCap] = useState(1.5);
  const [status, setStatus] = useState<StudioStatus | null>(null);
  const [metrics, setMetrics] = useState<StudioMetrics | null>(null);
  const prefersReduced = useSyncExternalStore(
    subscribeReduced,
    getReducedSnapshot,
    getReducedServerSnapshot,
  );
  const [reducedOverride, setReducedOverride] = useState<boolean | null>(null);
  const reduced = reducedOverride ?? prefersReduced;

  const mode = renderer === "fallback" ? "webgl" : renderer;
  const forceFallback = renderer === "fallback";
  const webglActive = renderer !== "canvas" && renderer !== "fallback";
  const canLose = webglActive && status?.webgl === "ready";

  return (
    <main className="min-h-svh bg-[#0d0a15] px-5 py-28 text-white md:px-8 md:py-32">
      <div className="mx-auto w-full max-w-[1320px]">
        <header className="flex flex-wrap items-end justify-between gap-4 border-b border-white/10 pb-6">
          <div>
            <p className="text-[11px] font-medium tracking-[0.18em] text-[#ff8da0] uppercase">
              DEL-STUDIO-A · isolated laboratory
            </p>
            <h1 className="mt-3 font-heading text-[clamp(28px,4vw,44px)] leading-none font-medium tracking-[-0.02em]">
              Liquid sculpture material study
            </h1>
          </div>
          <div className="text-right text-[11px] leading-relaxed text-white/45">
            <p>Internal preview — not part of the site.</p>
            <p>0.9× rotation · 40% deformation</p>
          </div>
        </header>

        <div className="mt-8 grid gap-8 lg:grid-cols-[300px_minmax(0,1fr)] lg:gap-12">
          <aside className="space-y-7">
            <section>
              <p className={cn("text-white/45", microLabel)}>Renderer</p>
              <div className="mt-3 grid grid-cols-2 gap-2">
                {RENDERER_CHOICES.map((choice) => (
                  <button
                    key={choice.value}
                    type="button"
                    onClick={() => {
                      setRenderer(choice.value);
                      setPaused(false);
                    }}
                    aria-pressed={renderer === choice.value}
                    className={cn(
                      "rounded-lg border px-3 py-2 text-xs font-medium transition-colors",
                      renderer === choice.value
                        ? "border-[#FF1C43] bg-[#FF1C43] text-[#150E34]"
                        : "border-white/15 bg-white/[0.03] text-white/70 hover:border-white/35 hover:text-white",
                      focusRing,
                    )}
                  >
                    {choice.label}
                  </button>
                ))}
              </div>
            </section>

            <section>
              <p className={cn("text-white/45", microLabel)}>Theme</p>
              <div className="mt-3 grid grid-cols-2 gap-2">
                {(["light", "dark"] as const).map((value) => (
                  <button
                    key={value}
                    type="button"
                    onClick={() => setTheme(value)}
                    aria-pressed={theme === value}
                    className={cn(
                      "rounded-lg border px-3 py-2 text-xs font-medium capitalize transition-colors",
                      theme === value
                        ? "border-white/70 bg-white text-[#150E34]"
                        : "border-white/15 bg-white/[0.03] text-white/70 hover:border-white/35 hover:text-white",
                      focusRing,
                    )}
                  >
                    {value}
                  </button>
                ))}
              </div>
            </section>

            <section className="space-y-5">
              <div>
                <label
                  htmlFor="lab-speed"
                  className="flex items-baseline justify-between gap-3 text-xs text-white/70"
                >
                  <span>Rotation speed</span>
                  <output className="font-mono text-white">
                    {speed.toFixed(1)}×
                  </output>
                </label>
                <input
                  id="lab-speed"
                  type="range"
                  min="0.1"
                  max="2"
                  step="0.1"
                  value={speed}
                  onChange={(event) => setSpeed(Number(event.target.value))}
                  className="mt-3 w-full accent-[#FF1C43]"
                />
              </div>

              <div>
                <label
                  htmlFor="lab-strength"
                  className="flex items-baseline justify-between gap-3 text-xs text-white/70"
                >
                  <span>Liquid deformation</span>
                  <output className="font-mono text-white">
                    {Math.round(strength * 100)}%
                  </output>
                </label>
                <input
                  id="lab-strength"
                  type="range"
                  min="0"
                  max="1"
                  step="0.05"
                  value={strength}
                  onChange={(event) => setStrength(Number(event.target.value))}
                  className="mt-3 w-full accent-[#FF1C43]"
                />
              </div>

              <div>
                <label
                  htmlFor="lab-dpr"
                  className="flex items-baseline justify-between gap-3 text-xs text-white/70"
                >
                  <span>Pixel ratio ceiling</span>
                  <span className="font-mono text-white">{dprCap.toFixed(2)}</span>
                </label>
                <select
                  id="lab-dpr"
                  value={dprCap}
                  onChange={(event) => setDprCap(Number(event.target.value))}
                  className={cn(
                    "mt-3 w-full rounded-lg border border-white/15 bg-[#171122] px-3 py-2 text-xs text-white",
                    focusRing,
                  )}
                >
                  <option value={1}>1.00</option>
                  <option value={1.25}>1.25</option>
                  <option value={1.5}>1.50</option>
                  <option value={2}>2.00</option>
                </select>
              </div>
            </section>

            <section className="space-y-2">
              <button
                type="button"
                onClick={() => setPaused((value) => !value)}
                className={cn(
                  "w-full rounded-lg border border-white/20 bg-white/[0.05] px-3 py-2.5 text-xs font-medium text-white transition-colors hover:border-white/40",
                  focusRing,
                )}
              >
                {paused ? "Resume animation" : "Pause animation"}
              </button>
              <button
                type="button"
                onClick={() => {
                  sculptureRef.current?.reset();
                  setPaused(false);
                }}
                className={cn(
                  "w-full rounded-lg border border-white/15 px-3 py-2.5 text-xs font-medium text-white/70 transition-colors hover:border-white/35 hover:text-white",
                  focusRing,
                )}
              >
                Reset time and pointer
              </button>
              <label className="flex items-center gap-3 px-1 pt-2 text-xs text-white/70">
                <input
                  type="checkbox"
                  checked={reduced}
                  onChange={(event) => setReducedOverride(event.target.checked)}
                  className="size-4 accent-[#FF1C43]"
                />
                Reduced motion (single still)
              </label>
            </section>

            <section>
              <p className={cn("text-white/45", microLabel)}>WebGL lifecycle</p>
              <div className="mt-3 grid grid-cols-2 gap-2">
                <button
                  type="button"
                  disabled={!canLose}
                  onClick={() => sculptureRef.current?.loseContext()}
                  className={cn(
                    "rounded-lg border border-white/15 px-2 py-2 text-[11px] font-medium text-white/75 transition-colors hover:border-white/35 hover:text-white disabled:cursor-not-allowed disabled:opacity-35",
                    focusRing,
                  )}
                >
                  Lose context
                </button>
                <button
                  type="button"
                  disabled={!webglActive}
                  onClick={() => sculptureRef.current?.restoreContext()}
                  className={cn(
                    "rounded-lg border border-white/15 px-2 py-2 text-[11px] font-medium text-white/75 transition-colors hover:border-white/35 hover:text-white disabled:cursor-not-allowed disabled:opacity-35",
                    focusRing,
                  )}
                >
                  Restore context
                </button>
              </div>
              <p className="mt-2 text-[10px] leading-relaxed text-white/35">
                Restoration is asynchronous; the canvas returns after the
                browser fires `webglcontextrestored`.
              </p>
            </section>
          </aside>

          <div className="min-w-0">
            <div className="rounded-[22px] border border-white/10 bg-[#151022] p-3 md:p-5">
              <div className="mb-3 flex flex-wrap items-center justify-between gap-2 px-1">
                <p className="text-[10px] tracking-[0.16em] text-white/40 uppercase">
                  {renderer === "both"
                    ? "Same time · same framing · one ticker"
                    : renderer === "fallback"
                      ? "Static fallback"
                      : renderer === "canvas"
                        ? "Canvas 2D baseline"
                        : "WebGL candidate"}
                </p>
                <p className="font-mono text-[10px] text-white/40">
                  {status?.frames ?? 0} frames · {status?.time.toFixed(1) ?? "0.0"}s
                </p>
              </div>

              <StudioSculpture
                ref={sculptureRef}
                mode={mode}
                theme={theme}
                speed={speed}
                strength={strength}
                paused={paused}
                reducedMotion={reduced}
                dprCap={dprCap}
                interactive
                forceFallback={forceFallback}
                fallback={<StudioFallback />}
                onStatus={setStatus}
                onMetrics={setMetrics}
              />
            </div>

            <div className="mt-5 grid gap-3">
              <div className="flex flex-wrap items-center gap-2">
                <span
                  className={cn(
                    "inline-flex items-center gap-2 rounded-full border px-3 py-1 text-[10px] font-medium tracking-[0.14em] uppercase",
                    status?.renderer === "webgl"
                      ? "border-[#5ABD88]/40 bg-[#5ABD88]/10 text-[#9fe0b7]"
                      : status?.renderer === "canvas"
                        ? "border-[#B69DCB]/40 bg-[#B69DCB]/10 text-[#d9c8ea]"
                        : "border-[#F79421]/40 bg-[#F79421]/10 text-[#ffc47d]",
                  )}
                >
                  <span className="size-1.5 rounded-full bg-current" />
                  {status?.renderer ?? "initialising"}
                </span>
                {status?.webgl && status.webgl !== "ready" ? (
                  <span className="rounded-full border border-white/15 px-3 py-1 text-[10px] tracking-[0.12em] text-white/55 uppercase">
                    WebGL: {status.webgl}
                  </span>
                ) : null}
                {status?.message ? (
                  <span className="max-w-[52ch] truncate rounded-full border border-[#FF1C43]/30 px-3 py-1 font-mono text-[10px] text-[#ff9ab0]">
                    {status.message}
                  </span>
                ) : null}
              </div>

              <dl className="grid grid-cols-2 gap-2 sm:grid-cols-3 xl:grid-cols-4">
                <Stat
                  label="Canvas px"
                  value={
                    status?.canvas
                      ? `${status.canvas.width}×${status.canvas.height} @${status.canvas.dpr.toFixed(2)}`
                      : "—"
                  }
                />
                <Stat
                  label="WebGL px"
                  value={
                    status?.webglCanvas
                      ? `${status.webglCanvas.width}×${status.webglCanvas.height} @${status.webglCanvas.dpr.toFixed(2)}`
                      : "—"
                  }
                />
                <Stat
                  label="Draw calls / frame"
                  value={status ? String(status.drawCalls) : "—"}
                />
                <Stat
                  label="Median interval"
                  value={metrics ? `${metrics.medianMs.toFixed(2)} ms` : "—"}
                />
                <Stat
                  label="p95 interval"
                  value={metrics ? `${metrics.p95Ms.toFixed(2)} ms` : "—"}
                />
                <Stat
                  label="Dropped > 20 ms"
                  value={metrics ? `${metrics.dropped} / ${metrics.samples}` : "—"}
                />
                <Stat
                  label="Delayed > 33 ms"
                  value={metrics ? `${metrics.delayed} / ${metrics.samples}` : "—"}
                />
                <Stat
                  label="CPU submission"
                  value={metrics ? `${metrics.cpuMs.toFixed(2)} ms` : "—"}
                />
                <Stat
                  label="Measured FPS"
                  value={metrics ? metrics.fps.toFixed(1) : "—"}
                />
                <Stat label="GPU timing" value={metrics?.gpuTiming ?? "—"} />
                <Stat label="Speed" value={`${speed.toFixed(1)}×`} />
                <Stat label="Deformation" value={`${Math.round(strength * 100)}%`} />
              </dl>

              <p className="max-w-[100ch] text-[11px] leading-relaxed text-white/40">
                CPU submission is the JavaScript time spent issuing the draw, not
                GPU execution time. GPU timer queries are unavailable on this
                WebGL1 context, so no GPU number is reported. Frame intervals are
                sampled from the shared GSAP ticker over the last 240 rendered
                frames.
              </p>
            </div>
          </div>
        </div>

        <pre data-studio-metrics className="sr-only" aria-hidden>
          {JSON.stringify({ status, metrics })}
        </pre>
      </div>
    </main>
  );
}
