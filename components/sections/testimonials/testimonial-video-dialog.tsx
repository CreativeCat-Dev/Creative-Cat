"use client";

import gsap from "gsap";
import { useCallback, useEffect, useId, useRef } from "react";
import { lockScroll } from "@/lib/scroll-lock";
import type {
  TestimonialTranscript,
  TestimonialVideo,
} from "./testimonials.data";

/**
 * The measured rectangle of the card thumbnail that opened the lightbox.
 * Captured on click so the cinematic expansion can begin from the real card.
 */
export type VideoOrigin = {
  x: number;
  y: number;
  width: number;
  height: number;
  /** Width / height from the loaded poster; null when it cannot be measured. */
  ratio: number | null;
  /** The thumbnail's own corner radius, so the poster starts without a jump. */
  radius: number;
};

type TestimonialVideoDialogProps = {
  clientName: string;
  video: TestimonialVideo;
  posterSrc: string | null;
  origin: VideoOrigin | null;
  originElement: HTMLElement | null;
  /** Owner/client supplied transcript for an approved video, when present. */
  transcript?: TestimonialTranscript;
  onClose: () => void;
};

const DEFAULT_RATIO = 16 / 9;
const MEDIA_RADIUS = 8;

function prefersReducedMotion(): boolean {
  return (
    typeof window !== "undefined" &&
    window.matchMedia("(prefers-reduced-motion: reduce)").matches
  );
}

function hasVisibleBox(rect: DOMRect | null): boolean {
  if (!rect) return false;
  return (
    rect.width > 8 &&
    rect.height > 8 &&
    rect.bottom > 0 &&
    rect.top < window.innerHeight &&
    rect.right > 0 &&
    rect.left < window.innerWidth
  );
}

/**
 * DEL-04.2 — cinematic testimonial lightbox.
 *
 * A native modal `<dialog>` still supplies the top layer, focus containment and
 * Escape. It is deliberately a transparent, full-viewport stage (`inset: 0`,
 * flex centering) rather than a native auto-margined box: Tailwind's preflight
 * sets `margin: 0` on every element, which cancels the UA `margin: auto` that
 * normally centers a modal dialog. Centering therefore comes from layout, not
 * from an arbitrary translate offset.
 *
 * GSAP expands one decorative poster layer from the measured card thumbnail to
 * the real centered video, then removes it and reveals the single persistent
 * player. Closing reverses the same path when the thumbnail is still visible and
 * falls back to a short centered fade otherwise. Reduced motion skips the
 * expansion entirely.
 */
export function TestimonialVideoDialog({
  clientName,
  video,
  posterSrc,
  origin,
  originElement,
  transcript,
  onClose,
}: TestimonialVideoDialogProps) {
  const baseId = useId();
  const titleId = `${baseId}-title`;
  const dialogRef = useRef<HTMLDialogElement>(null);
  const videoRef = useRef<HTMLVideoElement>(null);
  const mediaRef = useRef<HTMLDivElement>(null);
  const scrimRef = useRef<HTMLDivElement>(null);
  const posterRef = useRef<HTMLDivElement>(null);
  const closeRef = useRef<HTMLButtonElement>(null);
  const transcriptRef = useRef<HTMLAnchorElement>(null);
  const timelineRef = useRef<gsap.core.Timeline | null>(null);
  const closingRef = useRef(false);
  const onCloseRef = useRef(onClose);
  useEffect(() => {
    onCloseRef.current = onClose;
  }, [onClose]);

  const requestClose = useCallback(() => {
    if (closingRef.current) return;
    const player = videoRef.current;
    if (!player) {
      closingRef.current = true;
      onCloseRef.current();
      return;
    }
    closingRef.current = true;
    // Pause first: the closing choreography must never keep audio or video
    // running behind a fading surface.
    player.pause();
    timelineRef.current?.kill();
    timelineRef.current = null;

    if (prefersReducedMotion()) {
      onCloseRef.current();
      return;
    }

    const scrim = scrimRef.current;
    const poster = posterRef.current;
    const media = mediaRef.current;
    const close = closeRef.current;
    const mediaBox = media?.getBoundingClientRect() ?? null;
    const currentOrigin = originElement?.isConnected
      ? originElement.getBoundingClientRect()
      : null;
    const posterBox = poster?.getBoundingClientRect() ?? null;

    const timeline = gsap.timeline({
      onComplete: () => onCloseRef.current(),
    });
    timelineRef.current = timeline;

    if (close || transcriptRef.current) {
      timeline.to(
        [close, transcriptRef.current].filter(
          (node): node is HTMLAnchorElement | HTMLButtonElement => node !== null,
        ),
        { opacity: 0, duration: 0.18, ease: "power2.in" },
        0,
      );
    }

    const canReverse = Boolean(
      poster && mediaBox && scrim && origin && currentOrigin && hasVisibleBox(currentOrigin),
    );

    if (canReverse && poster && media && mediaBox && scrim && currentOrigin && origin) {
      const start =
        posterBox && posterBox.width > 8 ? posterBox : mediaBox;
      gsap.set(poster, {
        display: "block",
        opacity: 1,
        left: start.left,
        top: start.top,
        width: start.width,
        height: start.height,
        borderRadius: MEDIA_RADIUS,
      });
      timeline.to(
        poster,
        {
          left: currentOrigin.left,
          top: currentOrigin.top,
          width: currentOrigin.width,
          height: currentOrigin.height,
          borderRadius: origin.radius,
          duration: 0.5,
          ease: "power3.inOut",
        },
        0,
      );
      timeline.to(
        media,
        { opacity: 0, duration: 0.16, ease: "power2.in" },
        0,
      );
      timeline.to(
        scrim,
        { opacity: 0, duration: 0.42, ease: "power2.in" },
        0.12,
      );
      timeline.to(poster, { opacity: 0, duration: 0.16 }, 0.38);
    } else {
      const fadeTargets: Element[] = [player];
      if (scrim) fadeTargets.push(scrim);
      if (media) fadeTargets.push(media);
      timeline.to(
        fadeTargets,
        { opacity: 0, duration: 0.22, ease: "power2.in" },
        0,
      );
    }
  }, [origin, originElement]);

  useEffect(() => {
    const dialog = dialogRef.current;
    const player = videoRef.current;
    const media = mediaRef.current;
    if (!dialog || !player || !media) return;

    if (!dialog.open) dialog.showModal();
    const unlock = lockScroll();

    const scrim = scrimRef.current;
    const poster = posterRef.current;
    const close = closeRef.current;

    const ratio =
      origin?.ratio && Number.isFinite(origin.ratio)
        ? origin.ratio
        : DEFAULT_RATIO;
    dialog.style.setProperty("--tt-video-ratio", String(ratio));

    const handleMetadata = () => {
      if (!player.videoWidth || !player.videoHeight) return;
      dialog.style.setProperty(
        "--tt-video-ratio",
        String(player.videoWidth / player.videoHeight),
      );
    };
    player.addEventListener("loadedmetadata", handleMetadata);

    let frameId = 0;

    // A measured origin plus a known aspect ratio is the only combination that
    // can expand accurately. Everything else opens directly, centered.
    const canExpand = Boolean(origin && origin.ratio);

    if (prefersReducedMotion() || !canExpand) {
      if (scrim) gsap.set(scrim, { opacity: 1 });
      gsap.set(media, { opacity: 1 });
      if (close) gsap.set(close, { opacity: 1, clearProps: "transform" });
      if (poster) gsap.set(poster, { display: "none" });
    } else if (origin && scrim && poster && close) {
      gsap.set(scrim, { opacity: 0 });
      gsap.set(media, { opacity: 0 });
      gsap.set(close, { opacity: 0, rotate: -24 });
      gsap.set(poster, {
        display: "block",
        opacity: 1,
        left: origin.x,
        top: origin.y,
        width: origin.width,
        height: origin.height,
        borderRadius: origin.radius,
      });

      frameId = window.requestAnimationFrame(() => {
        const box = media.getBoundingClientRect();
        const timeline = gsap.timeline({
          defaults: { ease: "power3.out" },
        });
        timelineRef.current = timeline;
        timeline.to(
          scrim,
          { opacity: 1, duration: 0.35, ease: "power2.out" },
          0,
        );
        timeline.to(
          poster,
          {
            left: box.left,
            top: box.top,
            width: box.width,
            height: box.height,
            borderRadius: MEDIA_RADIUS,
            duration: 0.66,
            ease: "power4.inOut",
          },
          0,
        );
        timeline.to(media, { opacity: 1, duration: 0.2 }, 0.5);
        timeline.to(poster, { opacity: 0, duration: 0.14 }, 0.58);
        timeline.set(poster, { display: "none" });
        timeline.to(
          close,
          { opacity: 1, rotate: 0, duration: 0.26, ease: "power2.out" },
          0.46,
        );
      });
    }

    return () => {
      window.cancelAnimationFrame(frameId);
      player.removeEventListener("loadedmetadata", handleMetadata);
      timelineRef.current?.kill();
      timelineRef.current = null;
      player.pause();
      if (dialog.open) dialog.close();
      unlock();
    };
  }, [origin]);

  return (
    <dialog
      ref={dialogRef}
      data-tt-dialog
      aria-labelledby={titleId}
      onCancel={(event) => {
        event.preventDefault();
        requestClose();
      }}
      onClick={(event) => {
        if (event.target === dialogRef.current) requestClose();
      }}
    >
      <h2 id={titleId} className="sr-only">
        Client testimonial video: {clientName}
      </h2>

      <div ref={scrimRef} data-tt-dialog-scrim aria-hidden="true" />

      <div ref={mediaRef} data-tt-dialog-media>
        <video
          ref={videoRef}
          data-tt-dialog-video
          controls
          playsInline
          preload="metadata"
          poster={video.poster}
        >
          <source src={video.src} type={video.type ?? "video/mp4"} />
          {/*
            DEL-SVC-A5: a synchronized WebVTT track is mandatory for approved
            audible video (WCAG 2.2 SC 1.2.2). The data guard and the server
            asset check reject a transcript-only publication; this element is the
            single place the track reaches the native player. Player muting is a
            viewing choice and never affects the publication requirement.
          */}
          {video.captions ? (
            <track
              data-tt-caption-track
              kind="captions"
              src={video.captions.src}
              srcLang={video.captions.srcLang}
              label={video.captions.label}
              default
            />
          ) : null}
          Your browser does not support embedded video.{" "}
          <a href={video.src}>Open the video file</a>.
        </video>
      </div>

      <div
        ref={posterRef}
        data-tt-dialog-poster
        aria-hidden="true"
        style={
          posterSrc
            ? { backgroundImage: `url(${JSON.stringify(posterSrc)})` }
            : undefined
        }
      />

      <button
        ref={closeRef}
        type="button"
        data-tt-dialog-close
        aria-label={`Close ${clientName} testimonial video`}
        onClick={requestClose}
      >
        <svg viewBox="0 0 16 16" aria-hidden="true">
          <path
            d="M3.2 3.2 12.8 12.8M12.8 3.2 3.2 12.8"
            fill="none"
            stroke="currentColor"
            strokeWidth="1.4"
            strokeLinecap="square"
          />
        </svg>
      </button>

      {transcript ? (
        <a
          ref={transcriptRef}
          data-tt-dialog-transcript
          href={transcript.href}
        >
          {transcript.label ?? "Read transcript"}
        </a>
      ) : null}
    </dialog>
  );
}
