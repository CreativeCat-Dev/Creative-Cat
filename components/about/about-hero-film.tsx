"use client";

import { useEffect, useRef, useState } from "react";
import { getLenis } from "@/lib/lenis";
import { getScrollTrigger } from "@/lib/scroll-trigger";
import {
  ABOUT_HERO_CAPTION,
  ABOUT_HERO_FILM_INSTRUCTION,
} from "./about.content";
import { ABOUT_HERO_FILM_META, type AboutHeroFilmAssets } from "./about-hero.data";
import { createAboutHeroScrubber } from "./about-hero-scroll";

/**
 * DEL-ABOUT-A / DEL-ABOUT-MEDIA / DEL-ABOUT-MEDIA-SCROLL — the one Human × Cat
 * media controller.
 *
 * Contract:
 *
 * 1. The server renders the first-frame poster and every word of copy. The film
 *    is decorative, silent and hidden from assistive technology; the H1, support
 *    line and caption carry the meaning.
 * 2. The film is a frame source, never a playback. Scroll position is the only
 *    clock: there is no autoplay, no loop and no independent RAF loop.
 * 3. The scroll experience is an enhancement. It runs only when the reader has
 *    not asked for reduced motion, has not enabled Save-Data, has a desktop
 *    viewport and the hero's content actually fits its sticky stage. Otherwise
 *    the complete landscape still is shown and no media byte is fetched.
 * 4. The outer runway and the sticky stage are added by JavaScript, so a no-JS
 *    or reduced-motion visitor never receives a 200svh blank corridor.
 * 5. The source is withheld until the hero corridor is near the viewport, and a
 *    restored scroll inside the hero resolves to its correct frame.
 * 6. One section-local ScrollTrigger owns progress. It drives the seek target,
 *    the progress indicator and the restrained end-of-hero exit. No GSAP pin is
 *    used; the sticky stage is native CSS.
 * 7. A focusable playback control is deliberately absent: the composition is
 *    read by scrolling, and the equivalent static presentation is always
 *    available. There is no dead button without JavaScript.
 * 8. Every listener, observer, seek and ScrollTrigger is scoped to the mount.
 */

type Mode = "pending" | "scroll" | "static";

const DESKTOP_QUERY = "(min-width: 1024px)";
const CORRIDOR_VISIBILITY = 0.25;
const EXIT_START = 0.82;

function isSaveData(): boolean {
  const connection = (
    navigator as Navigator & { connection?: { saveData?: boolean } }
  ).connection;
  return connection?.saveData === true;
}

function clamp01(value: number): number {
  return Math.min(1, Math.max(0, value));
}

export function AboutHeroFilm({ assets }: { assets: AboutHeroFilmAssets }) {
  const videoRef = useRef<HTMLVideoElement>(null);
  const uiRef = useRef<HTMLDivElement>(null);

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

    const showStatic = () => {
      setMode("static");
      setPresented(false);
      setFailed(false);
      setPosterSrc(assets.posterConnected ?? assets.poster);
    };

    const startScroll = (): (() => void) => {
      started = true;
      runway.setAttribute("data-about-hero-scroll", "");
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
        setFailed(true);
      };
      video.addEventListener("error", onSourceError);

      const stage = section.querySelector<HTMLElement>(
        "[data-about-hero-stage]",
      );
      const foot = section.querySelector<HTMLElement>("[data-about-hero-foot]");

      const applyProgress = (value: number) => {
        const progress = clamp01(value);
        const frameCount = scrubber.stats().frameCount;
        const desired = Math.round(progress * Math.max(0, frameCount - 1));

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

        if (uiRef.current) {
          uiRef.current.style.setProperty(
            "--about-film-progress",
            progress.toFixed(4),
          );
          uiRef.current.dataset.progress = progress.toFixed(3);
        }

        // One restrained exit, owned by the same trigger as the frame scrub.
        const exit = clamp01((progress - EXIT_START) / (1 - EXIT_START));
        if (stage) {
          stage.style.transform = `scale(${(1 - exit * 0.03).toFixed(4)})`;
        }
        if (foot) {
          foot.style.transform = `translateY(${(-exit * 16).toFixed(2)}px)`;
        }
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

      const ScrollTrigger = getScrollTrigger();
      const trigger = ScrollTrigger.create({
        trigger: runway,
        start: "top top",
        end: "bottom bottom",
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
        if (stage) stage.style.transform = "";
        if (foot) foot.style.transform = "";
        if (uiRef.current) {
          uiRef.current.style.removeProperty("--about-film-progress");
          delete uiRef.current.dataset.progress;
        }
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
    <>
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
        </div>
      </div>

      <div ref={uiRef} data-about-hero-film-ui data-mode={mode}>
        <p data-about-film-caption>{ABOUT_HERO_CAPTION}</p>
        {mode === "scroll" ? (
          <div data-about-film-scroll>
            <span data-about-film-instruction>
              {ABOUT_HERO_FILM_INSTRUCTION}
            </span>
            <span data-about-film-progress aria-hidden="true">
              <span data-about-film-progress-fill />
            </span>
          </div>
        ) : null}
      </div>
    </>
  );
}
