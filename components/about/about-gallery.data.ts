import { getWorkProject, type WorkProject } from "@/lib/work";

/**
 * DEL-ABOUT-B — Beyond the Ordinary gallery composition.
 *
 * Presentation only. Every name, category, canonical cover URL and project
 * destination still comes from `lib/work.ts`; this module records the five
 * projects the About gallery shows, the desktop slot each one occupies and the
 * intrinsic artwork size used to keep the native aspect ratio.
 *
 * The five slots are ordered left-to-right, top-to-bottom so keyboard and
 * reading order match the visual composition. The intrinsic width/height pair
 * is validated against the canonical collection at build time: a cover
 * replacement that changes the artwork ratio fails the build instead of being
 * silently stretched here.
 */

export type AboutGallerySlot = 1 | 2 | 3 | 4 | 5;

export type AboutGalleryEntry = {
  /** Canonical project slug. Also the artwork folder name. */
  slug: string;
  /** Desktop composition position. */
  slot: AboutGallerySlot;
  /** Intrinsic pixel size of the canonical cover, checked against `lib/work`. */
  width: number;
  height: number;
  /** Responsive `sizes` for this presentation, never a crop instruction. */
  sizes: string;
};

export const ABOUT_GALLERY: readonly AboutGalleryEntry[] = [
  {
    slug: "right-sight",
    slot: 1,
    width: 1000,
    height: 1000,
    sizes:
      "(min-width: 1200px) 24vw, (min-width: 768px) 46vw, 92vw",
  },
  {
    slug: "zero",
    slot: 2,
    width: 1024,
    height: 1024,
    sizes:
      "(min-width: 1200px) 38vw, (min-width: 768px) 92vw, 92vw",
  },
  {
    slug: "exciting-sundarban",
    slot: 3,
    width: 6520,
    height: 3255,
    sizes:
      "(min-width: 1200px) 24vw, (min-width: 768px) 46vw, 92vw",
  },
  {
    slug: "project-we",
    slot: 4,
    width: 8334,
    height: 4167,
    sizes:
      "(min-width: 1200px) 23vw, (min-width: 768px) 46vw, 92vw",
  },
  {
    slug: "yogic-rhythm",
    slot: 5,
    width: 1024,
    height: 1024,
    sizes:
      "(min-width: 1200px) 38vw, (min-width: 768px) 92vw, 92vw",
  },
];

export type AboutGalleryItem = {
  project: WorkProject;
  entry: AboutGalleryEntry;
  /** `01`–`05`, in composition order. */
  index: string;
  /** True when the canonical artwork is wider than it is tall. */
  wide: boolean;
};

const seen = new Set<string>();
const items: AboutGalleryItem[] = [];

for (const entry of ABOUT_GALLERY) {
  const project = getWorkProject(entry.slug);

  if (!project) {
    throw new Error(
      `About gallery references an unpublished project slug: ${entry.slug}`,
    );
  }

  if (seen.has(entry.slug)) {
    throw new Error(`About gallery repeats a project slug: ${entry.slug}`);
  }
  seen.add(entry.slug);

  if (entry.width !== project.width || entry.height !== project.height) {
    throw new Error(
      `About gallery has a stale artwork size for ${entry.slug}: ` +
        `${entry.width}x${entry.height} in data, ` +
        `${project.width}x${project.height} canonical`,
    );
  }

  items.push({
    project,
    entry,
    index: String(items.length + 1).padStart(2, "0"),
    wide: project.width > project.height,
  });
}

/** Resolved gallery items, in composition order. */
export const ABOUT_GALLERY_ITEMS: readonly AboutGalleryItem[] = items;
