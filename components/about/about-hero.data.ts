/**
 * DEL-ABOUT-A / DEL-ABOUT-MEDIA — hero media contract.
 *
 * The owner-supplied Human × Cat master is installed at
 * `public/about/hero/human-cat-desktop.mp4` with its first-frame poster. The
 * cinematic hero activates from these exact files; nothing here invents
 * footage, downloads media or points at the homepage showreel. The portrait cut
 * remains optional and is only used when the owner supplies it.
 *
 * Keep the list explicit rather than scanning the directory: a stray QA file in
 * `public/about/hero/` must never become public production media by accident.
 */

export const ABOUT_HERO_ASSET_DIRECTORY = "about/hero";

export const ABOUT_HERO_ASSET_FILES = {
  desktop: "human-cat-desktop.mp4",
  mobile: "human-cat-mobile.mp4",
  poster: "poster-desktop.webp",
  posterMobile: "poster-mobile.webp",
} as const;

export type AboutHeroFilmAssets = {
  /** Desktop master, resolved to a public URL. */
  desktop: string;
  /** Optional portrait cut. The controller picks this before the first load. */
  mobile?: string;
  /** Optional poster frame shown before the first decode. */
  poster?: string;
  posterMobile?: string;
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
