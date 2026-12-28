/**
 * The project collection, in canonical order.
 *
 * Array order *is* the `01 / NN` order shown by the hero corridor and
 * by anything else that later consumes this collection, so the list is never
 * re-sorted at a call site. There is no separate index field to drift out of
 * step with it.
 *
 * Asset policy: each project has one owner-supplied cover (png, jpg or webp)
 * registered in `lib/artwork.ts`. `src` is the canonical `coverSrc(slug)` URL,
 * including the artwork revision that invalidates a stale optimizer cache
 * entry. `width` / `height` record the intrinsic pixel size of that file. No consumer overrides it and
 * no second artwork collection exists.
 *
 * The hero corridor still presents every cover inside a fixed 4:5 card, so
 * `fit` records the one presentation decision that artwork needs there:
 *
 * - `fit: "cover"` fills the 4:5 card and crops the sides.
 * - `fit: "contain"` shows the artwork whole over an artwork-matched blurred
 *   extension painted by `HeroCard`.
 *
 * That is presentation geometry, not source identity. The Work index and the
 * project showcase use the actual `width` / `height` and never crop.
 *
 * `category` comes from the published portfolio where it exists. `year` is null
 * everywhere because no project year is published; do not guess one.
 */

import { coverSrc } from "./artwork";

export type WorkFit = "cover" | "contain";

export type WorkProject = {
  /** URL-safe identity, also the asset folder name. */
  slug: string;
  name: string;
  category: string | null;
  year: number | null;
  /** Canonical cover URL, revisioned in `lib/artwork.ts`. */
  src: string;
  /** Intrinsic pixel size of the canonical cover. */
  width: number;
  height: number;
  /** Hero card filling policy only. Never used to crop the archive/detail. */
  fit: WorkFit;
  /** Only set where a centred crop would lose the subject. */
  objectPosition?: string;
  /**
   * The published project page. Every canonical project has a real
   * `/work/[slug]` showcase. No route is invented for a slug that is not in
   * this collection.
   */
  href?: string;
};

export const WORK_PROJECTS: readonly WorkProject[] = [
  {
    slug: "juicry-cafe",
    name: "Juicery Cafe",
    category: "Social Media",
    year: null,
    src: coverSrc("juicry-cafe"),
    width: 1616,
    height: 973,
    fit: "contain",
    href: "/work/juicry-cafe",
  },
  {
    slug: "draft-shop",
    name: "Draft Shop",
    category: "Social Media",
    year: null,
    src: coverSrc("draft-shop"),
    width: 2400,
    height: 989,
    fit: "contain",
    href: "/work/draft-shop",
  },
  {
    slug: "ftz-smart-security",
    name: "FTZ Smart Security",
    category: "Social Media",
    year: null,
    src: coverSrc("ftz-smart-security"),
    width: 3251,
    height: 1960,
    fit: "contain",
    href: "/work/ftz-smart-security",
  },
  {
    slug: "right-sight",
    name: "Right Sight",
    category: "Branding",
    year: null,
    src: coverSrc("right-sight"),
    width: 1000,
    height: 1000,
    fit: "contain",
    href: "/work/right-sight",
  },
  {
    slug: "zero",
    name: "Zero",
    category: "Branding",
    year: null,
    src: coverSrc("zero"),
    width: 1024,
    height: 1024,
    fit: "cover",
    href: "/work/zero",
  },
  {
    slug: "exciting-sundarban",
    name: "Exciting Sundarban",
    category: "Branding",
    year: null,
    src: coverSrc("exciting-sundarban"),
    width: 6520,
    height: 3255,
    fit: "contain",
    href: "/work/exciting-sundarban",
  },
  {
    slug: "splash-shine",
    name: "Splash Shine",
    category: "Branding",
    year: null,
    src: coverSrc("splash-shine"),
    width: 1024,
    height: 1024,
    fit: "contain",
    href: "/work/splash-shine",
  },
  {
    slug: "gdri",
    name: "GDRI",
    category: "Branding",
    year: null,
    src: coverSrc("gdri"),
    width: 1024,
    height: 1024,
    fit: "contain",
    href: "/work/gdri",
  },
  {
    slug: "project-we",
    name: "Project WE",
    category: "Social Media",
    year: null,
    src: coverSrc("project-we"),
    width: 8334,
    height: 4167,
    fit: "contain",
    href: "/work/project-we",
  },
  {
    slug: "dipakkhik",
    name: "Dipakkhik",
    category: "Branding",
    year: null,
    src: coverSrc("dipakkhik"),
    width: 2668,
    height: 1285,
    fit: "contain",
    href: "/work/dipakkhik",
  },
  {
    slug: "urbancut",
    name: "Urbancut",
    category: "Branding",
    year: null,
    src: coverSrc("urbancut"),
    width: 1024,
    height: 683,
    fit: "cover",
    href: "/work/urbancut",
  },
  {
    slug: "yogic-rhythm",
    name: "Yogic Rhythm",
    category: "Social Media",
    year: null,
    src: coverSrc("yogic-rhythm"),
    width: 1024,
    height: 1024,
    fit: "contain",
    href: "/work/yogic-rhythm",
  },
];

/** Number of projects in the collection — the denominator of the hero counter. */
export const WORK_PROJECT_COUNT = WORK_PROJECTS.length;

/** Resolve one canonical project by slug. Case-sensitive, like the route. */
export function getWorkProject(slug: string): WorkProject | undefined {
  return WORK_PROJECTS.find((project) => project.slug === slug);
}

/** Canonical position of a project, or -1 when the slug is not published. */
export function getWorkProjectIndex(slug: string): number {
  return WORK_PROJECTS.findIndex((project) => project.slug === slug);
}

/**
 * The next project in canonical order, wrapping last -> 01.
 *
 * The project showcase uses this so "Next Project" never invents an order and
 * every valid showcase has a destination.
 */
export function getNextWorkProject(slug: string): WorkProject {
  const index = getWorkProjectIndex(slug);
  if (index < 0) return WORK_PROJECTS[0];
  return WORK_PROJECTS[(index + 1) % WORK_PROJECTS.length];
}
