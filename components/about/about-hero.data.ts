/**
 * DEL-ABOUT-A / DEL-ABOUT-MEDIA / DEL-ABOUT-MEDIA-SCROLL — hero media contract.
 *
 * The owner's Human × Cat master is installed at
 * `public/about/hero/human-cat-desktop.mp4`. The scroll experience seeks a
 * separate, seek-optimized derivative of that same footage
 * (`human-cat-desktop.scrub.mp4`); the original master is preserved untouched
 * and is used only as the derivative's failure fallback.
 *
 * Every path is explicit rather than a directory scan: a stray QA file in
 * `public/about/hero/` must never become public production media by accident.
 *
 * Frame rate cannot be read from an `HTMLVideoElement`, so it is declared here.
 * The client still derives the playable frame count from the decoded duration
 * (`round(duration × fps)`), so replacement footage with a different length is
 * honoured instead of being clamped to today's 72 frames.
 */

export const ABOUT_HERO_ASSET_DIRECTORY = "about/hero";

export const ABOUT_HERO_ASSET_FILES = {
  /** The delivered master. Never re-encoded in place. */
  desktop: "human-cat-desktop.mp4",
  /** Seek-optimized derivative of the master: same frames, all-intra (every frame is a keyframe) so a seek decodes one frame. */
  scrub: "human-cat-desktop.scrub.mp4",
  /** Optional portrait cut, used only when the owner supplies one. */
  mobile: "human-cat-mobile.mp4",
  /** First frame of the master, used before the first decoded frame. */
  poster: "poster-desktop.webp",
  /** Final frame of the master, used when the scroll film is unavailable. */
  posterConnected: "poster-connected-desktop.webp",
  posterMobile: "poster-mobile.webp",
} as const;

/** Declared source facts. `frames` is validated against decoded metadata. */
export const ABOUT_HERO_FILM_META = {
  fps: 24,
  duration: 3,
  frames: 72,
  width: 1920,
  height: 1080,
} as const;

export type AboutHeroFilmAssets = {
  /** Preferred scroll source: the seek-optimized derivative when present. */
  desktop: string;
  /** The preserved master, used only if the derivative cannot load. */
  master?: string;
  /** Optional portrait cut. */
  mobile?: string;
  /** First-frame poster. */
  poster?: string;
  /** Final-frame still for static, reduced-motion and Save-Data modes. */
  posterConnected?: string;
  posterMobile?: string;
  /** Declared frame rate of the delivered master. */
  fps: number;
  /** Expected frame count before metadata is decoded. */
  frames: number;
};

export type AboutHeroPosterAssets = {
  /** Approved still, resolved to a public URL. */
  desktop: string;
  /** Optional portrait crop. */
  mobile?: string;
};

export type AboutHeroMedia = {
  /** Playable masters. Null when no desktop film exists. */
  film: AboutHeroFilmAssets | null;
  /** Approved stills. Used only when there is no film. */
  poster: AboutHeroPosterAssets | null;
};
