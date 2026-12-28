/**
 * Canonical artwork URLs.
 *
 * Covers are owner-supplied files in mixed formats (png, jpg, webp), and a few
 * project slugs differ from their asset folder. The registry below is the single
 * place that maps a project slug to its real file, so a replaced cover only
 * needs one line changed here.
 *
 * Next's image optimizer keys its cache by URL, width, quality and negotiated
 * format, not by file content, so an in-place replacement can keep serving the
 * previous variant. Bump `ARTWORK_REVISION` whenever cover bytes change; it
 * must stay in sync with `images.localPatterns.search` in `next.config.ts`.
 */
export const ARTWORK_REVISION = "20261224";

type CoverFile = { folder: string; file: string };

const COVER_FILES: Record<string, CoverFile> = {
  "right-sight": { folder: "right-sight", file: "cover.webp" },
  zero: { folder: "zero", file: "cover.webp" },
  "exciting-sundarban": { folder: "exciting-sundarban", file: "cover.webp" },
  gdri: { folder: "gdri", file: "cover.webp" },
  "project-we": { folder: "project-we", file: "cover.webp" },
  dipakkhik: { folder: "dipakkhik", file: "cover.webp" },
  "yogic-rhythm": { folder: "yogic-rhythm", file: "cover.webp" },
  "juicry-cafe": { folder: "juicry-cafe", file: "cover.webp" },
  "draft-shop": { folder: "draft-shop", file: "cover.webp" },
  "ftz-smart-security": { folder: "ftz-smart-security", file: "cover.webp" },
  // No dedicated cover has been supplied yet: these use a hero artwork from
  // the project's own `image/` folder until the owner adds `cover.*`.
  "splash-shine": {
    folder: "splash-n-shine",
    file: "image/Splash-n-Shine-1024x1024.webp",
  },
  urbancut: {
    folder: "urbancut",
    file: "image/Urban-Cut-glass-logo-1024x683.webp",
  },
};

/** The one canonical cover URL for a project. */
export function coverSrc(slug: string): string {
  const entry = COVER_FILES[slug];
  if (!entry) {
    throw new Error(`No cover registered for project "${slug}".`);
  }
  return `/work/${entry.folder}/${entry.file}?v=${ARTWORK_REVISION}`;
}
