"use client";

import {
  useCallback,
  useEffect,
  useRef,
  useSyncExternalStore,
} from "react";
import { useTheme } from "next-themes";
import { getLenis } from "@/lib/lenis";
import {
  getSculptureMotionPaused,
  registerSculptureMotion,
  subscribeSculptureMotion,
} from "@/lib/sculpture-motion";
import { StudioFallback } from "./studio-fallback";
import {
  StudioSculpture,
  type StudioMetrics,
  type StudioStatus,
  type StudioSculptureHandle,
} from "./studio-sculpture";
import { STUDIO_CARDS } from "./studio.data";
import { useStudioMotion } from "./studio-motion";
import "./studio.css";

/**
 * DEL-STUDIO-B — We Are Creative Cat homepage section.
 *
 * One editorial composition in three layers: oversized heading, the selected
 * WebGL sculpture and five numbered cards. The section is independently
 * mountable and owns one section-local ScrollTrigger, one sculpture ticker and
 * one motion preference. It never creates a second Lenis instance or a global
 * RAF loop.
 *
 * Server / no-JS / reduced / cramped presentation: natural flow with the
 * complete heading, all five cards and the static fallback. The enhanced sticky
 * choreography is only enabled by `useStudioMotion` when every condition holds.
 */

type StudioDevApi = {
  scrollTo: (progress: number) => void;
  progress: () => number;
  motion: () => string | undefined;
  status: () => StudioStatus | null;
  metrics: () => StudioMetrics | null;
  loseContext: () => boolean;
  restoreContext: () => boolean;
  reset: () => void;
};

declare global {
  interface Window {
    __studio?: StudioDevApi;
  }
}

const REDUCED_QUERY = "(prefers-reduced-motion: reduce)";
const MOBILE_QUERY = "(max-width: 767.98px)";

/** Hydration gate; mirrors the mounted-state pattern in `ThemeToggle`. */
const subscribeMounted = () => () => {};
const getMountedClientSnapshot = () => true;
const getMountedServerSnapshot = () => false;

function subscribeMedia(query: string, callback: () => void) {
  const media = window.matchMedia(query);
  media.addEventListener("change", callback);
  return () => media.removeEventListener("change", callback);
}

function getReducedSnapshot() {
  return window.matchMedia(REDUCED_QUERY).matches;
}

function getReducedServerSnapshot() {
  return false;
}

function getMobileSnapshot() {
  return window.matchMedia(MOBILE_QUERY).matches;
}

function getMobileServerSnapshot() {
  return false;
}

export function Studio() {
  const rootRef = useRef<HTMLElement | null>(null);
  const sculptureRef = useRef<StudioSculptureHandle | null>(null);
  const statusRef = useRef<StudioStatus | null>(null);
  const metricsRef = useRef<StudioMetrics | null>(null);

  const { resolvedTheme } = useTheme();
  // `next-themes` cannot resolve the theme during the server render, and its
  // client hydration render reads localStorage/matchMedia immediately. Gating
  // on a mounted snapshot keeps the server and hydration markup on the same
  // "light" value; the real theme is applied right after mount, matching the
  // `ThemeToggle` convention. The sculpture's renderer is created once and
  // recoloured through `setTheme`, never recreated.
  const mounted = useSyncExternalStore(
    subscribeMounted,
    getMountedClientSnapshot,
    getMountedServerSnapshot,
  );
  const theme = mounted && resolvedTheme === "dark" ? "dark" : "light";

  const reducedMotion = useSyncExternalStore(
    (callback) => subscribeMedia(REDUCED_QUERY, callback),
    getReducedSnapshot,
    getReducedServerSnapshot,
  );
  const mobile = useSyncExternalStore(
    (callback) => subscribeMedia(MOBILE_QUERY, callback),
    getMobileSnapshot,
    getMobileServerSnapshot,
  );
  const paused = useSyncExternalStore(
    subscribeSculptureMotion,
    getSculptureMotionPaused,
    () => false,
  );

  useEffect(() => registerSculptureMotion(), []);

  const handleStatus = useCallback((status: StudioStatus) => {
    statusRef.current = status;
  }, []);

  const handleMetrics = useCallback((metrics: StudioMetrics) => {
    metricsRef.current = metrics;
  }, []);

  useStudioMotion(rootRef);

  // Development-only accessor for deterministic QA and the delivery recording.
  // Absent from a production bundle; no visible UI and no production behaviour.
  useEffect(() => {
    if (process.env.NODE_ENV === "production") return;

    window.__studio = {
      scrollTo: (progress: number) => {
        const root = rootRef.current;
        if (!root) return;
        const start = root.getBoundingClientRect().top + window.scrollY;
        const travel = Math.max(0, root.offsetHeight - window.innerHeight);
        const target =
          start + Math.max(0, Math.min(1, progress)) * travel;
        const lenis = getLenis();
        if (lenis) lenis.scrollTo(target, { immediate: true, force: true });
        else window.scrollTo({ top: target, behavior: "instant" });
      },
      progress: () =>
        Number(rootRef.current?.dataset.studioProgress ?? "0"),
      motion: () => rootRef.current?.dataset.studioMotion,
      status: () => statusRef.current,
      metrics: () => metricsRef.current,
      loseContext: () => sculptureRef.current?.loseContext() ?? false,
      restoreContext: () => sculptureRef.current?.restoreContext() ?? false,
      reset: () => sculptureRef.current?.reset(),
    };

    return () => {
      delete window.__studio;
    };
  }, []);

  return (
    <section
      ref={rootRef}
      id="studio"
      data-studio
      data-studio-motion="off"
      data-header-surface="inherit"
      aria-labelledby="studio-title"
    >
      <div data-studio-stage>
        <h2 id="studio-title" data-studio-type>
          <span data-studio-word="we">We are</span>{" "}
          <span data-studio-word="cat">Creative Cat</span>
        </h2>

        <div data-studio-sculpture-layer>
          <div data-studio-sculpture-motion>
            <StudioSculpture
              ref={sculptureRef}
              theme={theme}
              speed={0.9}
              strength={0.4}
              paused={paused}
              reducedMotion={reducedMotion}
              dprCap={mobile ? 1.25 : 1.5}
              interactive
              fallback={<StudioFallback />}
              onStatus={handleStatus}
              onMetrics={handleMetrics}
            />
          </div>
        </div>

        <div data-studio-cards>
          {STUDIO_CARDS.map((card) => (
            <article key={card.index} data-studio-card>
              <span data-studio-card-ghost aria-hidden>
                {card.index.slice(-1)}
              </span>
              <span data-studio-card-index>{card.index}</span>
              <div data-studio-card-body>
                <h3 data-studio-card-title>{card.title}</h3>
                <p data-studio-card-desc>{card.description}</p>
              </div>
            </article>
          ))}
        </div>
      </div>
    </section>
  );
}
