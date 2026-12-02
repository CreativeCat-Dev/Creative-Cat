"use client";

import gsap from "gsap";
import { useGSAP } from "@gsap/react";
import {
  useCallback,
  useEffect,
  useRef,
  useState,
  type KeyboardEvent,
} from "react";
import { getScrollTrigger, scheduleRefresh } from "@/lib/scroll-trigger";
import type { Testimonial, TestimonialVideo } from "./testimonials.data";
import { TestimonialCard } from "./testimonial-card";
import {
  TestimonialVideoDialog,
  type VideoOrigin,
} from "./testimonial-video-dialog";

/**
 * DEL-04 — Client Relationships & Testimonials carousel.
 *
 * The foundation is one native horizontal scroll container with `scroll-snap`
 * alignment. It needs no drag gesture, so a vertical touch or wheel scroll over
 * the section is never intercepted. GSAP only enhances conscious navigation:
 *
 *   entrance  — one ScrollTrigger timeline on the section (intro, then cards)
 *   movement  — a 600ms `scrollLeft` tween with `overwrite` protection
 *   media     — CSS scale on the thumbnail, owned by the stylesheet
 *
 * There is no continuous RAF loop, no second Lenis instance, no pinned runway
 * and no duplicated cards. Reduced motion navigates instantly; without
 * JavaScript the same DOM remains a normal horizontal scroller.
 */

type TestimonialsCarouselProps = {
  items: readonly Testimonial[];
  fixture: boolean;
};

type VideoRequest = {
  testimonial: Testimonial;
  video: TestimonialVideo;
  trigger: HTMLElement | null;
  /** Measured card thumbnail; the lightbox expands from this rectangle. */
  origin: VideoOrigin | null;
  originElement: HTMLElement | null;
};

const pad = (value: number) => String(value).padStart(2, "0");

function prefersReducedMotion(): boolean {
  return (
    typeof window !== "undefined" &&
    window.matchMedia("(prefers-reduced-motion: reduce)").matches
  );
}

export function TestimonialsCarousel({
  items,
  fixture,
}: TestimonialsCarouselProps) {
  const rootRef = useRef<HTMLDivElement>(null);
  const trackRef = useRef<HTMLDivElement>(null);
  const scrollFrame = useRef(0);
  const activeRef = useRef(0);
  const navigatingRef = useRef(false);
  const [active, setActive] = useState(0);
  const [atStart, setAtStart] = useState(true);
  const [atEnd, setAtEnd] = useState(items.length <= 1);
  const [videoRequest, setVideoRequest] = useState<VideoRequest | null>(null);

  useEffect(() => {
    activeRef.current = active;
  }, [active]);

  const cardNodes = useCallback(() => {
    const track = trackRef.current;
    return track
      ? Array.from(track.querySelectorAll<HTMLElement>("[data-tt-card]"))
      : [];
  }, []);

  /** Nearest card to the current scroll offset, plus boundary state. */
  const sync = useCallback(() => {
    const track = trackRef.current;
    const cards = cardNodes();
    if (!track || cards.length === 0) return;

    // A programmatic tween owns the active index until it settles, so rapid
    // Next presses advance from the requested card instead of the lagging
    // scroll position.
    if (navigatingRef.current) return;

    const offset = track.scrollLeft;
    const max = Math.max(0, track.scrollWidth - track.clientWidth);
    let nearest = 0;
    let best = Number.POSITIVE_INFINITY;

    cards.forEach((card, index) => {
      const distance = Math.abs(card.offsetLeft - offset);
      if (distance < best) {
        best = distance;
        nearest = index;
      }
    });

    activeRef.current = nearest;
    setActive(nearest);
    setAtStart(offset <= 1);
    setAtEnd(offset >= max - 1);
  }, [cardNodes]);

  const requestSync = useCallback(() => {
    if (scrollFrame.current) return;
    scrollFrame.current = window.requestAnimationFrame(() => {
      scrollFrame.current = 0;
      sync();
    });
  }, [sync]);

  const goTo = useCallback(
    (index: number) => {
      const track = trackRef.current;
      const cards = cardNodes();
      if (!track || cards.length === 0) return;

      const target = Math.max(0, Math.min(cards.length - 1, index));
      const left = cards[target].offsetLeft;

      gsap.killTweensOf(track);
      track.style.scrollSnapType = "";

      // Optimistic state keeps rapid navigation directional and the counter in
      // step with the requested card while the tween is in flight.
      activeRef.current = target;
      setActive(target);
      setAtStart(target === 0);
      setAtEnd(target === cards.length - 1);

      if (prefersReducedMotion()) {
        navigatingRef.current = false;
        track.scrollLeft = left;
        return;
      }

      navigatingRef.current = true;

      /*
       * Snap is suspended while the tween owns the offset; the stylesheet
       * value is restored on completion or interrupt. Without this the browser
       * can re-snap between frames.
       */
      const restoreSnap = () => {
        track.style.scrollSnapType = "";
      };
      track.style.scrollSnapType = "none";

      gsap.to(track, {
        scrollLeft: left,
        duration: 0.6,
        ease: "power3.out",
        overwrite: true,
        onComplete: () => {
          navigatingRef.current = false;
          restoreSnap();
          sync();
        },
        onInterrupt: () => {
          navigatingRef.current = false;
          restoreSnap();
          sync();
        },
      });
    },
    [cardNodes, sync],
  );

  const next = useCallback(() => goTo(activeRef.current + 1), [goTo]);
  const previous = useCallback(() => goTo(activeRef.current - 1), [goTo]);

  // Initial measurement, late font swap and resize recovery.
  useEffect(() => {
    const track = trackRef.current;
    if (!track) return;

    const initialFrame = window.requestAnimationFrame(sync);
    document.fonts?.ready.then(sync).catch(() => {});

    let resizeFrame = 0;
    const onResize = () => {
      if (resizeFrame) window.cancelAnimationFrame(resizeFrame);
      resizeFrame = window.requestAnimationFrame(() => {
        resizeFrame = 0;
        const cards = cardNodes();
        const target = cards[Math.min(activeRef.current, cards.length - 1)];
        if (target) track.scrollLeft = target.offsetLeft;
        sync();
      });
    };

    window.addEventListener("resize", onResize, { passive: true });

    return () => {
      window.cancelAnimationFrame(initialFrame);
      if (resizeFrame) window.cancelAnimationFrame(resizeFrame);
      if (scrollFrame.current) window.cancelAnimationFrame(scrollFrame.current);
      scrollFrame.current = 0;
      window.removeEventListener("resize", onResize);
      gsap.killTweensOf(track);
    };
  }, [cardNodes, sync]);

  // A user's own wheel or touch gesture always wins over a navigation tween.
  const stopTween = useCallback(() => {
    if (trackRef.current) {
      gsap.killTweensOf(trackRef.current);
      trackRef.current.style.scrollSnapType = "";
    }
  }, []);

  const onKeyDown = useCallback(
    (event: KeyboardEvent<HTMLDivElement>) => {
      switch (event.key) {
        case "ArrowRight":
          event.preventDefault();
          goTo(activeRef.current + 1);
          break;
        case "ArrowLeft":
          event.preventDefault();
          goTo(activeRef.current - 1);
          break;
        case "Home":
          event.preventDefault();
          goTo(0);
          break;
        case "End":
          event.preventDefault();
          goTo(items.length - 1);
          break;
        default:
          break;
      }
    },
    [goTo, items.length],
  );

  // Entrance: intro first, then the cards in a restrained stagger.
  useGSAP(
    () => {
      const root = rootRef.current;
      if (!root) return;

      getScrollTrigger();
      const mm = gsap.matchMedia();

      mm.add("(prefers-reduced-motion: no-preference)", () => {
        root.dataset.ttMotion = "on";

        const intro = [
          "[data-tt-eyebrow]",
          "[data-tt-title]",
          "[data-tt-support]",
        ]
          .map((selector) => root.querySelector<HTMLElement>(selector))
          .filter((element): element is HTMLElement => element !== null);
        const cards = gsap.utils.toArray<HTMLElement>("[data-tt-card]", root);

        const timeline = gsap.timeline({
          scrollTrigger: {
            trigger: root,
            start: "top 82%",
            once: true,
          },
        });

        timeline
          .from(intro, {
            y: 32,
            autoAlpha: 0,
            duration: 0.65,
            stagger: 0.08,
            ease: "power3.out",
          })
          .from(
            cards,
            {
              y: 36,
              autoAlpha: 0,
              duration: 0.7,
              stagger: 0.08,
              ease: "power3.out",
            },
            "-=0.22",
          );

        requestAnimationFrame(() => scheduleRefresh());
        document.fonts?.ready.then(() => scheduleRefresh()).catch(() => {});

        return () => {
          timeline.scrollTrigger?.kill();
          timeline.kill();
          gsap.set([...intro, ...cards], {
            clearProps: "opacity,visibility,transform",
          });
          delete root.dataset.ttMotion;
          scheduleRefresh();
        };
      });

      mm.add("(prefers-reduced-motion: reduce)", () => {
        root.dataset.ttMotion = "off";
        return () => {
          delete root.dataset.ttMotion;
        };
      });

      return () => mm.revert();
    },
    { scope: rootRef },
  );

  const openVideo = useCallback(
    (testimonial: Testimonial, trigger: HTMLElement | null) => {
      if (!testimonial.video) return;
      const frame = trigger?.closest<HTMLElement>("[data-tt-media-frame]") ?? null;
      const box = frame?.getBoundingClientRect() ?? null;
      const image = frame?.querySelector<HTMLImageElement>("[data-tt-media-image]");
      const ratio =
        image && image.naturalWidth > 0 && image.naturalHeight > 0
          ? image.naturalWidth / image.naturalHeight
          : null;
      const radius = frame
        ? Number.parseFloat(getComputedStyle(frame).borderTopLeftRadius) || 10
        : 10;
      const origin =
        box && box.width > 8 && box.height > 8
          ? {
              x: box.x,
              y: box.y,
              width: box.width,
              height: box.height,
              ratio,
              radius,
            }
          : null;
      setVideoRequest({
        testimonial,
        video: testimonial.video,
        trigger,
        origin,
        originElement: frame,
      });
    },
    [],
  );

  const closeVideo = useCallback(() => {
    const trigger = videoRequest?.trigger;
    setVideoRequest(null);
    if (trigger) {
      window.requestAnimationFrame(() => trigger.focus());
    }
  }, [videoRequest]);

  const total = items.length;
  // A single record gets the editorial card without carousel chrome: no
  // previous/next pair and no "01 / 01" progress that would imply more content.
  const multiple = total > 1;

  return (
    <div ref={rootRef} data-tt-carousel>
      <header data-tt-header>
        <div data-tt-intro>
          <p data-tt-eyebrow>Client relationships</p>
          <h2 id="testimonials-title" data-tt-title>
            <span data-tt-title-line>Good work.</span>{" "}
            <span data-tt-title-line>
              Better relationships<span data-tt-stop>.</span>
            </span>
          </h2>
          <p data-tt-support>
            Meaningful collaborations begin with trust, grow through creativity,
            and turn ideas into something greater.
          </p>
        </div>

        {multiple ? (
          <div data-tt-controls>
            <p data-tt-status aria-hidden="true">
              <span data-tt-status-current>{pad(active + 1)}</span>
              <span aria-hidden="true"> / </span>
              <span data-tt-status-total>{pad(total)}</span>
            </p>
            <div data-tt-buttons>
              <button
                type="button"
                data-tt-prev
                aria-label="Previous testimonial"
                aria-controls="testimonials-track"
                disabled={atStart}
                onClick={previous}
              >
                <svg viewBox="0 0 16 16" aria-hidden="true">
                  <path
                    d="M9.8 3.2 5 8l4.8 4.8"
                    fill="none"
                    stroke="currentColor"
                    strokeWidth="1.4"
                    strokeLinecap="square"
                  />
                </svg>
              </button>
              <button
                type="button"
                data-tt-next
                aria-label="Next testimonial"
                aria-controls="testimonials-track"
                disabled={atEnd}
                onClick={next}
              >
                <svg viewBox="0 0 16 16" aria-hidden="true">
                  <path
                    d="M6.2 3.2 11 8l-4.8 4.8"
                    fill="none"
                    stroke="currentColor"
                    strokeWidth="1.4"
                    strokeLinecap="square"
                  />
                </svg>
              </button>
            </div>
            <p className="sr-only" data-tt-announce aria-live="polite">
              Testimonial {active + 1} of {total}
            </p>
          </div>
        ) : null}
      </header>

      <div
        id="testimonials-track"
        data-tt-track
        ref={trackRef}
        role="region"
        aria-roledescription={multiple ? "carousel" : undefined}
        aria-label={multiple ? "Client testimonials" : "Client testimonial"}
        tabIndex={multiple ? 0 : -1}
        onScroll={requestSync}
        onKeyDown={onKeyDown}
        onWheel={stopTween}
        onTouchStart={stopTween}
      >
        {items.map((testimonial, index) => (
          <TestimonialCard
            key={testimonial.id}
            testimonial={testimonial}
            index={index}
            total={total}
            fixture={fixture}
            onPlay={openVideo}
          />
        ))}
      </div>

      {videoRequest ? (
        <TestimonialVideoDialog
          key={videoRequest.testimonial.id}
          clientName={videoRequest.testimonial.clientName}
          video={videoRequest.video}
          posterSrc={
            videoRequest.video.poster ??
            videoRequest.testimonial.portrait?.src ??
            null
          }
          origin={videoRequest.origin}
          originElement={videoRequest.originElement}
          transcript={videoRequest.testimonial.transcript}
          onClose={closeVideo}
        />
      ) : null}
    </div>
  );
}
