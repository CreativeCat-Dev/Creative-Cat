"use client";

import { useEffect, useId, useRef } from "react";
import { lockScroll } from "@/lib/scroll-lock";
import type { TestimonialVideo } from "./testimonials.data";

type TestimonialVideoDialogProps = {
  clientName: string;
  video: TestimonialVideo;
  onClose: () => void;
};

/**
 * Accessible client-video dialog.
 *
 * A native modal `<dialog>` supplies the top layer, the focus trap and the
 * Escape gesture without a dependency. The component is mounted only while a
 * video is requested, so playback is lazy, only one testimonial video can ever
 * be active, and unmounting stops the decoder.
 *
 * `lockScroll` is the existing Lenis/native scroll lock: the document position
 * is preserved and the smooth scroller is stopped for the lifetime of the
 * dialog. Focus returns to the play control through the carousel after close.
 */
export function TestimonialVideoDialog({
  clientName,
  video,
  onClose,
}: TestimonialVideoDialogProps) {
  const baseId = useId();
  const titleId = `${baseId}-title`;
  const dialogRef = useRef<HTMLDialogElement>(null);
  const videoRef = useRef<HTMLVideoElement>(null);

  useEffect(() => {
    const dialog = dialogRef.current;
    if (!dialog) return;

    if (!dialog.open) dialog.showModal();
    const unlock = lockScroll();
    const player = videoRef.current;

    return () => {
      // Unmounting the dialog removes the media element, so it is enough to
      // stop playback here. Removing `src` from the source elements would make
      // a Strict Mode remount reuse an empty player.
      player?.pause();
      if (dialog.open) dialog.close();
      unlock();
    };
  }, []);

  return (
    <dialog
      ref={dialogRef}
      data-tt-dialog
      aria-labelledby={titleId}
      onCancel={(event) => {
        event.preventDefault();
        onClose();
      }}
      onClick={(event) => {
        if (event.target === dialogRef.current) onClose();
      }}
    >
      <div data-tt-dialog-panel>
        <header data-tt-dialog-head>
          <div>
            <p data-tt-dialog-eyebrow>Client testimonial</p>
            <h2 id={titleId} data-tt-dialog-title>
              {clientName}
            </h2>
          </div>
          <button
            type="button"
            data-tt-dialog-close
            aria-label="Close testimonial video"
            onClick={onClose}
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
        </header>

        <video
          ref={videoRef}
          data-tt-dialog-video
          controls
          playsInline
          preload="metadata"
          poster={video.poster}
        >
          <source src={video.src} type={video.type ?? "video/mp4"} />
          {video.captions ? (
            <track
              kind="captions"
              src={video.captions}
              srcLang={video.captionsLanguage ?? "en"}
              label="Captions"
              default
            />
          ) : null}
          Your browser does not support embedded video.{" "}
          <a href={video.src}>Open the video file</a>.
        </video>
      </div>
    </dialog>
  );
}
