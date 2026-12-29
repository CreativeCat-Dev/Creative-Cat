/**
 * DEL-ABOUT-MEDIA-SCROLL — scroll-to-frame seek driver for the About hero.
 *
 * The hero video is a frame source, not a playback. This module never calls
 * `play()`; `currentTime` is the only thing written to it.
 *
 * The only policy that stays honest under a fast scroll is "latest desired
 * frame wins": at most one seek is in flight, a newer desire replaces the
 * queued one instead of stacking, and the next seek is issued the moment the
 * current one resolves. The delivered seek derivative is all-intra (every frame a keyframe), so a
 * seek decodes exactly one frame; the original single-GOP master is
 * preserved but needs roughly three to six times longer per seek.
 *
 * Presentation is confirmed by `seeked` plus `currentTime`, which name the
 * decoded frame. Where the browser supports it, `requestVideoFrameCallback`
 * refines the recorded presentation once the compositor delivers the frame; it
 * never delays the next seek. A watchdog re-arms rather than issuing a second
 * overlapping request if the event is missed.
 *
 * Frame count is derived from decoded metadata (`round(duration × fps)`), never
 * from the declared 72 alone, so replacement footage with a different duration
 * cannot be seeked past its playable range.
 */

/** If a seek never reports back, re-arm rather than issue a second request. */
const SEEK_WATCHDOG_MS = 600;

export type AboutHeroSeekStats = {
  desiredFrame: number;
  requestedFrame: number | null;
  presentedFrame: number;
  inFlight: boolean;
  seeks: number;
  lastSeekMs: number | null;
  settleMs: number | null;
  frameCount: number;
};

export type AboutHeroScrubber = {
  attach(): void;
  setDesiredFrame(frame: number): void;
  setActive(active: boolean): void;
  sync(): void;
  stats(): AboutHeroSeekStats;
  resetStats(): void;
  dispose(): void;
};

export function createAboutHeroScrubber({
  video,
  fps,
  expectedFrames,
  onPresent,
}: {
  video: HTMLVideoElement;
  fps: number;
  expectedFrames: number;
  onPresent?: (frame: number) => void;
}): AboutHeroScrubber {
  let frameCount = Math.max(1, Math.round(expectedFrames));
  let maxFrame = frameCount - 1;

  let desired = 0;
  let presented = -1;
  let requested: number | null = null;
  let ready = false;
  let attached = false;
  let active = true;
  let disposed = false;

  let inFlight = false;
  let seekStarted = 0;
  let watchdog = 0;
  let frameHandle = 0;

  let seeks = 0;
  let lastSeekMs: number | null = null;
  let settleMs: number | null = null;
  let lastDesiredAt = 0;

  const supportsFrameCallback =
    typeof video.requestVideoFrameCallback === "function";

  const clampFrame = (frame: number) =>
    Math.max(0, Math.min(maxFrame, Math.round(frame)));

  /** The frame currently named by a media time. */
  const frameAt = (time: number) => {
    if (!Number.isFinite(time)) return 0;
    return clampFrame(Math.round(time * fps - 0.5));
  };

  /** Seek to the centre of a frame so rounding cannot land on its neighbour. */
  const targetTime = (frame: number) => {
    const duration =
      Number.isFinite(video.duration) && video.duration > 0
        ? video.duration
        : frameCount / fps;
    const centre = (frame + 0.5) / fps;
    return Math.min(Math.max(0, centre), Math.max(0, duration - 0.001));
  };

  function clearWatchdog() {
    if (watchdog) {
      window.clearTimeout(watchdog);
      watchdog = 0;
    }
  }

  function clearFrameConfirm() {
    if (frameHandle && supportsFrameCallback) {
      video.cancelVideoFrameCallback(frameHandle);
      frameHandle = 0;
    }
  }

  function deliver(frame: number) {
    const now = performance.now();
    presented = clampFrame(frame);
    if (seekStarted) {
      lastSeekMs = Math.round((now - seekStarted) * 10) / 10;
      seekStarted = 0;
    }
    if (presented === desired && lastDesiredAt) {
      settleMs = Math.round((now - lastDesiredAt) * 10) / 10;
    }
    inFlight = false;
    requested = null;
    onPresent?.(presented);
    pump();
  }

  function armWatchdog() {
    clearWatchdog();
    watchdog = window.setTimeout(() => {
      watchdog = 0;
      if (disposed || !inFlight) return;
      // A genuine decode can take a while; only give up on a missed event.
      if (video.seeking) {
        armWatchdog();
        return;
      }
      deliver(frameAt(video.currentTime));
    }, SEEK_WATCHDOG_MS);
  }

  function pump() {
    if (disposed || !ready || inFlight || !active || document.hidden) return;

    const current = frameAt(video.currentTime);
    if (current === desired) {
      // The frame is already where it belongs; only the recorded presentation
      // can be stale (first attach, source swap, watchdog recovery).
      if (presented !== desired) deliver(desired);
      return;
    }

    inFlight = true;
    requested = desired;
    seekStarted = performance.now();
    seeks += 1;
    // A pending compositor refinement describes the previous frame; it must
    // not report itself over the seek that is about to start.
    clearFrameConfirm();
    armWatchdog();

    try {
      video.currentTime = targetTime(desired);
    } catch {
      inFlight = false;
      requested = null;
      seekStarted = 0;
      clearWatchdog();
    }
  }

  const onSeeked = () => {
    if (disposed) return;
    clearWatchdog();
    const frame = frameAt(video.currentTime);

    // `seeked` means the target frame is decoded and `currentTime` names it, so
    // the pipeline can advance immediately. The browser's video-frame callback
    // refines the recorded presentation when the compositor delivers it; it is
    // never allowed to delay the next seek, because a paused seek does not
    // reliably receive one within a useful budget.
    if (supportsFrameCallback) {
      frameHandle = video.requestVideoFrameCallback(() => {
        frameHandle = 0;
        if (disposed) return;
        const composited = frameAt(video.currentTime);
        if (composited !== presented) {
          presented = composited;
          onPresent?.(presented);
        }
      });
    }

    deliver(frame);
  };

  const onMetadata = () => {
    if (disposed) return;
    const duration = video.duration;
    if (Number.isFinite(duration) && duration > 0) {
      const derived = Math.max(1, Math.round(duration * fps));
      frameCount = derived;
      maxFrame = derived - 1;
      desired = clampFrame(desired);
    }
    ready = video.readyState >= 1;
    if (!ready) return;
    // The current time after metadata is frame zero; record it without seeking.
    if (presented < 0) {
      presented = frameAt(video.currentTime);
      onPresent?.(presented);
    }
    pump();
  };

  const onError = () => {
    ready = false;
    inFlight = false;
    requested = null;
    seekStarted = 0;
    clearWatchdog();
    clearFrameConfirm();
  };

  return {
    attach() {
      if (attached || disposed) return;
      attached = true;
      video.addEventListener("loadedmetadata", onMetadata);
      video.addEventListener("seeked", onSeeked);
      video.addEventListener("error", onError);
      if (video.readyState >= 1) onMetadata();
    },
    setDesiredFrame(frame) {
      if (disposed) return;
      const next = clampFrame(frame);
      if (next !== desired) {
        desired = next;
        lastDesiredAt = performance.now();
      }
      pump();
    },
    setActive(next) {
      if (disposed || active === next) return;
      active = next;
      if (active) {
        if (presented < 0 && ready) {
          presented = frameAt(video.currentTime);
          onPresent?.(presented);
        }
        pump();
      }
    },
    sync() {
      if (disposed) return;
      presented = frameAt(video.currentTime);
      onPresent?.(presented);
    },
    stats() {
      return {
        desiredFrame: desired,
        requestedFrame: requested,
        presentedFrame: presented,
        inFlight,
        seeks,
        lastSeekMs,
        settleMs,
        frameCount,
      };
    },
    resetStats() {
      seeks = 0;
      lastSeekMs = null;
      settleMs = null;
      lastDesiredAt = 0;
    },
    dispose() {
      if (disposed) return;
      disposed = true;
      clearWatchdog();
      clearFrameConfirm();
      video.removeEventListener("loadedmetadata", onMetadata);
      video.removeEventListener("seeked", onSeeked);
      video.removeEventListener("error", onError);
    },
  };
}
