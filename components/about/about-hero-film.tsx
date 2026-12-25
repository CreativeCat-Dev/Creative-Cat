"use client";

import { useEffect, useRef, useState } from "react";
import { getLenis } from "@/lib/lenis";
import { getScrollTrigger } from "@/lib/scroll-trigger";
import { ABOUT_HERO_FILM_META, type AboutHeroFilmAssets } from "./about-hero.data";
import { createAboutHeroScrubber } from "./about-hero-scroll";

/**
 * DEL-ABOUT-A / DEL-ABOUT-MEDIA / DEL-ABOUT-MEDIA-SCROLL-R1 — the one Human ×
 * Cat media controller.
 *
 * Contract:
 *
 * 1. The server renders every word of copy and a concealed media plane. The
 *    opening is typographic: no poster, no paw, no hand and no media rectangle
 *    is visible before the reader scrolls. The plane is only revealed by the
 *    client once the scroll experience is eligible and progress leaves zero.
 * 2. The film is a frame source, never a playback. Scroll position is the only
 *    clock: there is no autoplay, no loop and no independent RAF loop.
 * 3. The scroll experience is an enhancement. It runs only when the reader has
 *    not asked for reduced motion, has not enabled Save-Data, has a desktop
 *    viewport and the hero's content actually fits its sticky stage. Otherwise
 *    the complete connected still is shown and no media byte is fetched.
 * 4. The outer runway and the sticky stage are added by JavaScript, so a no-JS,
 *    reduced-motion or Save-Data visitor never receives a blank corridor.
 * 5. The source is withheld until the hero corridor is near the viewport, and a
 *    restored scroll inside the hero resolves to its correct frame.
 * 6. One section-local ScrollTrigger owns the whole hero choreography: the
 *    edge reveal, the opening-type fade, the frame target and the natural
 *    sticky release. No GSAP pin is used; the sticky stage is native CSS.
 * 7. The visible instruction is a single "Scroll to connect" line inside the
 *    opening type. The story bypass is a real anchor that stays in the DOM and
 *    is visually hidden until keyboard focus, so there is no dead control.
 * 8. Every listener, observer, seek and ScrollTrigger is scoped to the mount.
 */

type Mode = "pending" | "scroll" | "static";

const DESKTOP_QUERY = "(min-width: 1024px)";
const CORRIDOR_VISIBILITY = 0.25;

/**
 * Scroll phase map. These are normalised progress values over the 50svh travel,
 * tuned against the delivered footage:
 *
 * 0.00-0.05  clean typographic opening, media fully concealed;
 * 0.05-0.22  opening type fades and lifts away from the gesture;
 * 0.05-0.24  the full-width media plane opens from its left and right edges;
 * 0.24-0.85  the actual footage advances from frame 0 to the final frame;
 * 0.85-1.00  the completed gesture holds while the sticky stage releases.
 */
const INTRO_START = 0.05;
const INTRO_END = 0.22;
const REVEAL_START = 0.05;
const REVEAL_END = 0.24;
const FRAME_START = 0.24;
const FRAME_END = 0.85;

function isSaveData(): boolean {
  const connection = (
    navigator as Navigator & { connection?: { saveData?: boolean } }
  ).connection;
  return connection?.saveData === true;
}

function clamp01(value: number): number {
  return Math.min(1, Math.max(0, value));
}

function between(value: number, start: number, end: number): number {
  return clamp01((value - start) / (end - start));
}

function smoothstep(value: number): number {
  const t = clamp01(value);
  return t * t * (3 - 2 * t);
}

export function AboutHeroFilm({ assets }: { assets: AboutHeroFilmAssets }) {
  const videoRef = useRef<HTMLVideoElement>(null);

  const [mode, setMode] = useState<Mode>("pending");
  const [presented, setPresented] = useState(false);
  const [failed, setFailed] = useState(false);
  const [posterSrc, setPosterSrc] = useState<string | undefined>(assets.poster);

  useEffect(() => {
    const video = videoRef.current;
    if (!video) return;

    const section = video.closest<HTMLElement>("[data-about-hero]");
    const runway = video.closest<HTMLElement>("[data-about-hero-runway]");
    if (!section || !runway) return;

    const stage = section.querySelector<HTMLElement>("[data-about-hero-stage]");

    const motionQuery = window.matchMedia("(prefers-reduced-motion: reduce)");
    const desktopQuery = window.matchMedia(DESKTOP_QUERY);

    let disposed = false;
    let started = false;
    let stopCurrent: (() => void) | null = null;
    let resizeTimer = 0;

    const environmentEligible = () =>
      !motionQuery.matches &&
      !isSaveData() &&
      desktopQuery.matches &&
      section.scrollHeight <= window.innerHeight + 1;

    /**
     * Static presentation: the completed gesture in natural flow. This is the
     * reduced-motion, Save-Data, small-viewport, enlarged-type and
     * content-does-not-fit path. No runway, no instruction, no media request.
     */
    const showStatic = () => {
      section.dataset.aboutHeroMode = "static";
      section.style.setProperty("--about-intro", "1");
      section.style.setProperty("--about-reveal", "1");
      stage?.removeAttribute("data-about-media-open");
      stage?.removeAttribute("data-about-media-fallback");
      setMode("static");
      setPresented(false);
      setFailed(false);
      setPosterSrc(assets.posterConnected ?? assets.poster);
    };

    const startScroll = (): (() => void) => {
      started = true;
      runway.setAttribute("data-about-hero-scroll", "");
      section.dataset.aboutHeroMode = "scroll";
      section.style.setProperty("--about-intro", "1");
      section.style.setProperty("--about-reveal", "0");
      stage?.removeAttribute("data-about-media-open");
      stage?.removeAttribute("data-about-media-fallback");
      setMode("scroll");
      setPresented(false);
      setFailed(false);
      setPosterSrc(assets.poster);

      let posterHidden = false;
      const scrubber = createAboutHeroScrubber({
        video,
        fps: assets.fps ?? ABOUT_HERO_FILM_META.fps,
        expectedFrames: assets.frames ?? ABOUT_HERO_FILM_META.frames,
        onPresent: (frame) => {
          if (disposed) return;
          const stats = scrubber.stats();
          video.dataset.presentedFrame = String(frame);
          video.dataset.seeks = String(stats.seeks);
          video.dataset.lastSeekMs =
            stats.lastSeekMs === null ? "" : String(stats.lastSeekMs);
          // Hide the poster only once an actual seek has delivered a frame.
          // Until then the poster is frame zero and is already truthful.
          if (!posterHidden && stats.seeks > 0) {
            posterHidden = true;
            setPresented(true);
          }
        },
      });
      scrubber.attach();

      let sourceAssigned = false;
      let usingMaster = false;
      let sourceFailed = false;

      const assignSource = (source: string, master: boolean) => {
        if (disposed) return;
        sourceAssigned = true;
        usingMaster = master;
        video.preload = "auto";
        video.src = source;
        video.load();
      };

      const ensureSource = () => {
        if (disposed || sourceAssigned || sourceFailed) return;
        assignSource(assets.desktop, false);
      };

      const onSourceError = () => {
        if (disposed) return;
        // One recovery: the preserved master is a full re-encode of the same
        // footage and can still be scrubbed, just less responsively.
        if (!usingMaster && assets.master && assets.master !== assets.desktop) {
          sourceAssigned = false;
          assignSource(assets.master, true);
          return;
        }
        sourceFailed = true;
        video.dataset.failed = "true";
        video.pause();
        scrubber.setActive(false);
        setPresented(false);
        setFailed(true);
        setPosterSrc(assets.posterConnected ?? assets.poster);
        stage?.setAttribute("data-about-media-fallback", "");
      };
      video.addEventListener("error", onSourceError);

      const applyProgress = (value: number) => {
        const progress = clamp01(value);

        // The edge reveal opens the full-width plane from the outside inward, so
        // the paw arrives from the left and the hand from the right without any
        // drawn stand-in. The opening type leaves at the same time.
        const reveal = smoothstep(
          between(progress, REVEAL_START, REVEAL_END),
        );
        const intro =
          1 - smoothstep(between(progress, INTRO_START, INTRO_END));
        const frameProgress = between(progress, FRAME_START, FRAME_END);
        const frameCount = scrubber.stats().frameCount;
        const desired = Math.round(
          frameProgress * Math.max(0, frameCount - 1),
        );

        section.style.setProperty("--about-reveal", reveal.toFixed(4));
        section.style.setProperty("--about-intro", intro.toFixed(4));
        stage?.toggleAttribute(
          "data-about-media-open",
          reveal >= 0.999 && !sourceFailed,
        );

        video.dataset.desiredFrame = String(desired);
        scrubber.setDesiredFrame(desired);

        // A scroll update is also the reliable reactivation signal: coming back
        // from deep in the story can re-enter the corridor without crossing an
        // observer threshold, so coverage is evaluated on every update.
        const box = runway.getBoundingClientRect();
        const visible =
          Math.min(box.bottom, window.innerHeight) - Math.max(box.top, 0);
        const near = visible >= window.innerHeight * CORRIDOR_VISIBILITY;
        if (near) ensureSource();
        scrubber.setActive(near);
      };

      // The runway was just inserted, so a direct hash target that the browser
      // resolved against the shorter document must be re-resolved before the
      // section trigger is created; otherwise the trigger's first refresh would
      // evaluate the pre-anchor position and could fetch the media.
      if (window.location.hash.length > 1) {
        const target = document.querySelector<HTMLElement>(window.location.hash);
        if (target) {
          const margin = parseFloat(getComputedStyle(target).scrollMarginTop) || 0;
          const top =
            target.getBoundingClientRect().top + window.scrollY - margin;
          const lenis = getLenis();
          if (lenis) lenis.scrollTo(top, { immediate: true });
          else window.scrollTo(0, top);
        }
      }

      // The endpoint is measured from the actual wrapper and sticky stage rather
      // than assumed: 150svh wrapper minus a 100svh stage leaves 50svh of travel.
      const sticky = runway.querySelector<HTMLElement>("[data-about-hero-motion]");
      const travel = () =>
        Math.max(0, runway.offsetHeight - (sticky?.offsetHeight ?? window.innerHeight));

      const ScrollTrigger = getScrollTrigger();
      const trigger = ScrollTrigger.create({
        trigger: runway,
        start: "top top",
        end: () => `+=${travel()}`,
        invalidateOnRefresh: true,
        onUpdate: (self) => applyProgress(self.progress),
        onRefresh: (self) => applyProgress(self.progress),
      });

      const onLoadedMetadata = () => applyProgress(trigger.progress);
      video.addEventListener("loadedmetadata", onLoadedMetadata);

      ScrollTrigger.refresh();
      applyProgress(trigger.progress);

      const corridorVisible = () => {
        const box = runway.getBoundingClientRect();
        const visible =
          Math.min(box.bottom, window.innerHeight) - Math.max(box.top, 0);
        return visible >= window.innerHeight * CORRIDOR_VISIBILITY;
      };

      const observer = new IntersectionObserver(
        (entries) => {
          const entry = entries[entries.length - 1];
          if (!entry) return;
          const rect = entry.boundingClientRect;
          const visible =
            Math.min(rect.bottom, window.innerHeight) - Math.max(rect.top, 0);
          if (visible >= window.innerHeight * CORRIDOR_VISIBILITY) {
            ensureSource();
            scrubber.setActive(true);
            applyProgress(trigger.progress);
          } else {
            scrubber.setActive(false);
          }
        },
        { threshold: 0 },
      );
      observer.observe(runway);

      // The observer's first callback is asynchronous; the initial state must
      // be correct immediately so a top-of-page visit starts loading at once.
      if (corridorVisible()) {
        ensureSource();
        scrubber.setActive(true);
      } else {
        scrubber.setActive(false);
      }

      const onVisibilityChange = () => {
        if (document.hidden) return;
        if (!corridorVisible()) return;
        ensureSource();
        scrubber.setActive(true);
        applyProgress(trigger.progress);
      };
      document.addEventListener("visibilitychange", onVisibilityChange);

      return () => {
        document.removeEventListener("visibilitychange", onVisibilityChange);
        video.removeEventListener("loadedmetadata", onLoadedMetadata);
        video.removeEventListener("error", onSourceError);
        observer.disconnect();
        trigger.kill();
        scrubber.dispose();
        video.pause();
        video.removeAttribute("src");
        video.removeAttribute("data-presented-frame");
        video.removeAttribute("data-desired-frame");
        video.removeAttribute("data-seeks");
        video.removeAttribute("data-last-seek-ms");
        video.removeAttribute("data-failed");
        video.load();
        runway.removeAttribute("data-about-hero-scroll");
        section.removeAttribute("data-about-hero-mode");
        section.style.removeProperty("--about-intro");
        section.style.removeProperty("--about-reveal");
        stage?.removeAttribute("data-about-media-open");
        stage?.removeAttribute("data-about-media-fallback");
      };
    };

    const evaluate = () => {
      if (disposed) return;
      if (environmentEligible()) {
        if (!started) stopCurrent = startScroll();
        return;
      }
      if (started) {
        started = false;
        stopCurrent?.();
        stopCurrent = null;
      }
      showStatic();
    };

    const onResize = () => {
      window.clearTimeout(resizeTimer);
      resizeTimer = window.setTimeout(evaluate, 220);
    };

    evaluate();

    window.addEventListener("resize", onResize);
    motionQuery.addEventListener("change", evaluate);
    desktopQuery.addEventListener("change", evaluate);

    // Enlarged reader type grows the hero without firing a window resize.
    // Observing the inner grid catches that and returns the hero to natural
    // flow instead of forcing a sticky stage whose content no longer fits.
    let contentObserver: ResizeObserver | null = null;
    if (typeof ResizeObserver !== "undefined") {
      contentObserver = new ResizeObserver(onResize);
      const inner = section.querySelector<HTMLElement>("[data-about-hero-inner]");
      const foot = section.querySelector<HTMLElement>("[data-about-hero-foot]");
      contentObserver.observe(inner ?? section);
      if (foot) contentObserver.observe(foot);
    }

    return () => {
      disposed = true;
      window.clearTimeout(resizeTimer);
      contentObserver?.disconnect();
      window.removeEventListener("resize", onResize);
      motionQuery.removeEventListener("change", evaluate);
      desktopQuery.removeEventListener("change", evaluate);
      stopCurrent?.();
      stopCurrent = null;
    };
  }, [assets]);

  const posterAvailable = Boolean(posterSrc);
  const posterHidden = presented && !failed;

  return (
    <div data-about-hero-stage data-film-mode={mode} aria-hidden="true">
      <div data-about-hero-media-frame>
        <video
          ref={videoRef}
          data-about-hero-video
          className="about-hero-video"
          muted
          playsInline
          preload="none"
          disablePictureInPicture
          tabIndex={-1}
          aria-hidden="true"
          data-frame-count={assets.frames}
        />

        {posterAvailable ? (
          <picture
            data-about-hero-poster
            data-hidden={posterHidden ? "" : undefined}
            className="about-hero-poster"
          >
            {assets.posterMobile && posterSrc === assets.poster ? (
              <source
                media="(max-width: 767px)"
                srcSet={assets.posterMobile}
              />
            ) : null}
            <img
              src={posterSrc}
              alt=""
              loading="eager"
              decoding="async"
              fetchPriority="high"
            />
          </picture>
        ) : null}

        {/* No-JS fallback only. It is display:none and lazy with scripting on,
            so it costs nothing in the enhanced path; the `scripting: none`
            media query reveals it and hides the frame-zero poster instead. */}
        <picture
          data-about-hero-poster-fallback
          className="about-hero-poster"
        >
          <img
            src={assets.posterConnected ?? assets.poster}
            alt=""
            loading="lazy"
            decoding="async"
          />
        </picture>
      </div>
    </div>
  );
}
