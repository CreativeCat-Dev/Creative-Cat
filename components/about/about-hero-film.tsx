"use client";

import { useEffect, useRef, useState, useSyncExternalStore } from "react";
import { ABOUT_HERO_CAPTION } from "./about.content";
import type { AboutHeroFilmAssets } from "./about-hero.data";

/**
 * DEL-ABOUT-A / DEL-ABOUT-MEDIA — one authoritative hero film lifecycle.
 *
 * Contract:
 *
 * 1. The server renders the poster and every word of copy. The poster is the
 *    first frame of the delivered three-second master, so the hand-off is
 *    frame-continuous. The film is decorative, silent and hidden from
 *    assistive technology; the H1, support line and caption carry the meaning.
 * 2. The video and poster live inside one 16:9 media frame so the landscape
 *    master is never stretched or macro-cropped to the hero.
 * 3. No source is assigned until playback is eligible. Eligibility is 35% of
 *    the viewport covered by the hero, measured from the observer rect rather
 *    than `intersectionRatio`, so a hero taller than the viewport can still
 *    become eligible.
 * 4. It plays once. It never loops, never scrubs with scroll and never seeks
 *    except when the visitor presses Replay. The master is three seconds; there
 *    is no artificial hold or countdown before the page stays interactive.
 * 5. Visibility suspension, hidden-tab suspension and user pause are separate
 *    states. Suspension keeps the playback intent, user pause clears it.
 * 6. Reduced motion and Save-Data suppress automatic loading. The visible
 *    control remains the explicit opt-in.
 * 7. The control is rendered only after hydration, so the no-JS page has no
 *    dead button.
 * 8. Every listener, observer and play promise is scoped to the mount. Stale
 *    callbacks cannot write state after the route has changed.
 */

type Phase = "idle" | "loading" | "playing" | "paused" | "ended" | "failed";

const VISIBILITY_THRESHOLD = 0.35;
const OBSERVER_THRESHOLDS = Array.from({ length: 21 }, (_, index) => index / 20);

function labelFor(phase: Phase, started: boolean): string {
  if (phase === "failed") return "Retry film";
  if (!started) return "Play film";
  if (phase === "ended") return "Replay film";
  if (phase === "playing") return "Pause film";
  return "Resume film";
}

function isReducedMotion(): boolean {
  return window.matchMedia("(prefers-reduced-motion: reduce)").matches;
}

function isSaveData(): boolean {
  const connection = (
    navigator as Navigator & { connection?: { saveData?: boolean } }
  ).connection;
  return connection?.saveData === true;
}

/** Hydration flag without a setState-in-effect cascading render. */
const subscribeHydrated = () => () => {};
const getHydrated = () => true;
const getServerHydrated = () => false;

function useHydrated(): boolean {
  return useSyncExternalStore(subscribeHydrated, getHydrated, getServerHydrated);
}

export function AboutHeroFilm({ assets }: { assets: AboutHeroFilmAssets }) {
  const videoRef = useRef<HTMLVideoElement>(null);
  const actionRef = useRef<() => void>(() => {});

  const [phase, setPhase] = useState<Phase>("idle");
  const [started, setStarted] = useState(false);
  const [hasPlayed, setHasPlayed] = useState(false);
  const hydrated = useHydrated();

  useEffect(() => {
    const video = videoRef.current;
    if (!video) return;

    let mounted = true;
    let observer: IntersectionObserver | null = null;
    let startedLocal = false;
    let desired = false;
    let ended = false;
    let visible = false;
    let phaseLocal: Phase = "idle";

    const motionQuery = window.matchMedia("(prefers-reduced-motion: reduce)");

    const update = (next: Phase) => {
      phaseLocal = next;
      if (mounted) setPhase(next);
    };

    const canAutoplay = () => !isReducedMotion() && !isSaveData();

    const chooseSource = () => {
      if (assets.mobile && window.matchMedia("(max-width: 767px)").matches) {
        return assets.mobile;
      }
      return assets.desktop;
    };

    const attemptPlay = () => {
      if (!mounted) return;
      const promise = video.play();
      if (!promise) return;

      promise.catch((error: unknown) => {
        if (!mounted) return;
        if (error instanceof DOMException) {
          // A newer play/pause call or a route change interrupted this one.
          if (error.name === "AbortError") return;
          // Autoplay policy refused; keep the poster and let the visitor opt in.
          if (error.name === "NotAllowedError") {
            desired = false;
            update("paused");
            return;
          }
        }
        desired = false;
        video.dataset.failed = "true";
        update("failed");
      });
    };

    const startPlayback = (force: boolean) => {
      if (!startedLocal) {
        if (!force && !canAutoplay()) return;
        startedLocal = true;
        if (mounted) setStarted(true);
        update("loading");
        video.src = chooseSource();
        video.load();
      }

      ended = false;
      desired = true;
      attemptPlay();
    };

    const pauseForSuspension = () => {
      // Keep `desired` true: this pause is ours, not the visitor's.
      if (!video.paused) video.pause();
    };

    const resumeIfEligible = () => {
      if (!startedLocal || !desired || ended) return;
      if (document.hidden || !visible) return;
      if (!video.paused) return;
      attemptPlay();
    };

    const onPlaying = () => {
      if (!mounted) return;
      update("playing");
      setHasPlayed(true);
    };

    const onPause = () => {
      if (!mounted) return;
      if (video.ended) return;
      if (!desired) update("paused");
    };

    const onEnded = () => {
      if (!mounted) return;
      ended = true;
      desired = false;
      update("ended");
    };

    const onError = () => {
      if (!mounted) return;
      desired = false;
      video.dataset.failed = "true";
      update("failed");
    };

    const onVisibilityChange = () => {
      if (document.hidden) {
        pauseForSuspension();
        return;
      }
      resumeIfEligible();
    };

    const onMotionPreferenceChange = () => {
      if (!motionQuery.matches) return;
      if (video.paused) return;
      desired = false;
      video.pause();
      update("paused");
    };

    // The control delegates here so the effect closes over one set of refs.
    actionRef.current = () => {
      if (!mounted) return;

      if (phaseLocal === "failed") {
        delete video.dataset.failed;
        startedLocal = false;
        if (mounted) setStarted(false);
        startPlayback(true);
        return;
      }

      if (ended) {
        ended = false;
        video.currentTime = 0;
        startPlayback(true);
        return;
      }

      if (desired) {
        // Covers both a running film and a visibility-suspended one.
        desired = false;
        video.pause();
        update("paused");
        return;
      }

      startPlayback(true);
    };

    video.addEventListener("playing", onPlaying);
    video.addEventListener("pause", onPause);
    video.addEventListener("ended", onEnded);
    video.addEventListener("error", onError);
    document.addEventListener("visibilitychange", onVisibilityChange);
    motionQuery.addEventListener("change", onMotionPreferenceChange);

    const trigger =
      video.closest<HTMLElement>("[data-about-hero]") ?? (video as HTMLElement);

    observer = new IntersectionObserver(
      (entries) => {
        const entry = entries[entries.length - 1];
        if (!entry) return;

        const rect = entry.boundingClientRect;
        const viewport = window.innerHeight || 1;
        const visiblePixels = Math.max(
          0,
          Math.min(rect.bottom, viewport) - Math.max(rect.top, 0),
        );
        const coverage = visiblePixels / viewport;
        visible = coverage >= VISIBILITY_THRESHOLD;

        if (!visible) {
          pauseForSuspension();
          return;
        }

        if (!startedLocal) {
          startPlayback(false);
          return;
        }

        resumeIfEligible();
      },
      { threshold: OBSERVER_THRESHOLDS },
    );

    observer.observe(trigger);

    return () => {
      mounted = false;
      actionRef.current = () => {};
      observer?.disconnect();
      video.removeEventListener("playing", onPlaying);
      video.removeEventListener("pause", onPause);
      video.removeEventListener("ended", onEnded);
      video.removeEventListener("error", onError);
      document.removeEventListener("visibilitychange", onVisibilityChange);
      motionQuery.removeEventListener("change", onMotionPreferenceChange);

      video.pause();
      video.removeAttribute("src");
      video.load();
    };
  }, [assets]);

  const label = labelFor(phase, started);
  const poster = assets.poster;

  return (
    <>
      <div data-about-hero-stage aria-hidden="true">
        <div data-about-hero-media-frame>
          <video
            ref={videoRef}
            data-about-hero-video
            data-film-started={started ? "" : undefined}
            className="about-hero-video"
            muted
            playsInline
            preload="none"
            disablePictureInPicture
            tabIndex={-1}
          />

          {poster ? (
            <picture
              data-about-hero-poster
              data-hidden={hasPlayed && phase !== "failed" ? "" : undefined}
              className="about-hero-poster"
            >
              {assets.posterMobile ? (
                <source
                  media="(max-width: 767px)"
                  srcSet={assets.posterMobile}
                />
              ) : null}
              <img
                src={poster}
                alt=""
                loading="eager"
                decoding="async"
                fetchPriority="high"
              />
            </picture>
          ) : null}
        </div>
      </div>

      <div data-about-hero-film-ui>
        <p data-about-film-caption>{ABOUT_HERO_CAPTION}</p>
        {hydrated ? (
          <button
            type="button"
            data-about-film-control
            data-state={phase}
            onClick={() => actionRef.current()}
          >
            <span data-about-film-icon aria-hidden="true">
              {phase === "playing" && started ? (
                <svg viewBox="0 0 12 12" focusable="false">
                  <rect x="2" y="1.5" width="2.5" height="9" />
                  <rect x="7.5" y="1.5" width="2.5" height="9" />
                </svg>
              ) : (
                <svg viewBox="0 0 12 12" focusable="false">
                  <path d="M3 1.5 10.5 6 3 10.5Z" />
                </svg>
              )}
            </span>
            <span data-about-film-label>{label}</span>
          </button>
        ) : null}
      </div>
    </>
  );
}
