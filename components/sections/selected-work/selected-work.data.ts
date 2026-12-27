import { WORK_PROJECTS } from "@/lib/work";

/**
 * DEL-01A — the homepage Selected Projects composition.
 *
 * This is a presentation layer only. Every name, category, slug and artwork
 * still comes from `lib/work.ts`; this module records the local homepage order,
 * layout, aspect ratio and the small amount of factual caption copy the
 * reference calls for. It never reorders the canonical collection.
 *
 * The order below is a *homepage* edit of the canonical projects.
 *
 * Captions are deliberately conservative. Tags reuse published taxonomy
 * (Branding / Social Media) or the service labels already visible on the live
 * portfolio (Brand identity / Education / Print design / Brand collateral /
 * Lifestyle). Descriptions only describe what the supplied artwork shows; no
 * scope, stack, metric, year or client claim is invented.
 */

/**
 * `opening` is the Zero circular-reveal card. Every later project is either one
 * half of a `pair` row (name + arrow above the artwork) or a `feature` row
 * (text column left, artwork right, with a case-study link).
 */
export type SelectedWorkLayout =
  | "opening"
  | "pair-left"
  | "pair-right"
  | "feature";

export type SelectedWorkVariant = "opening" | "perspective";

export type SelectedWorkEntry = {
  slug: string;
  layout: SelectedWorkLayout;
  /** Visual row; the two halves of a pair share one row. */
  row: number;
  /**
   * The opening project keeps the DEL-01A lift/zoom hover and circular reveal.
   * Every subsequent card uses the DEL-01B 3D artwork-panel perspective.
   */
  variant: SelectedWorkVariant;
  /** CSS aspect-ratio for this presentation. */
  aspect: string;
  sizes: string;
  description: string;
  tags: readonly string[];
};

const PAIR = {
  variant: "perspective",
  aspect: "3 / 2",
  sizes: "(min-width: 1024px) 46vw, 94vw",
} as const;

const FEATURE = {
  variant: "perspective",
  aspect: "5 / 4",
  sizes: "(min-width: 1024px) 56vw, 94vw",
} as const;

export const SELECTED_WORK: readonly SelectedWorkEntry[] = [
  {
    slug: "juicry-cafe",
    layout: "opening",
    row: 0,
    variant: "opening",
    aspect: "2 / 1",
    sizes: "(min-width: 1600px) 1400px, (min-width: 1024px) 84vw, 94vw",
    description: "Social media artwork for the Juicery Cafe menu.",
    tags: ["Social media"],
  },
  {
    slug: "right-sight",
    layout: "pair-left",
    row: 1,
    ...PAIR,
    description:
      "Brand identity and education collateral, from brand kit to lanyards.",
    tags: ["Brand identity", "Education"],
  },
  {
    slug: "exciting-sundarban",
    layout: "pair-right",
    row: 1,
    ...PAIR,
    description: "Brand identity artwork for Exciting Sundarban.",
    tags: ["Branding"],
  },
  {
    slug: "splash-shine",
    layout: "feature",
    row: 2,
    ...FEATURE,
    description: "Print design and brand collateral for Splash n Shine Carwash.",
    tags: ["Print design", "Brand collateral"],
  },
  {
    slug: "gdri",
    layout: "pair-left",
    row: 3,
    ...PAIR,
    description:
      "Brand identity for the Global Development & Research Initiative.",
    tags: ["Branding"],
  },
  {
    slug: "project-we",
    layout: "pair-right",
    row: 3,
    ...PAIR,
    description: "Social media artwork from the Project WE education story.",
    tags: ["Social media"],
  },
  {
    slug: "dipakkhik",
    layout: "feature",
    row: 4,
    ...FEATURE,
    description: "Brand identity artwork for Dipakkhik.",
    tags: ["Branding"],
  },
  {
    slug: "urbancut",
    layout: "pair-left",
    row: 5,
    ...PAIR,
    description: "Brand identity and lifestyle imagery for Urbancut Salon.",
    tags: ["Brand identity", "Lifestyle"],
  },
  {
    slug: "yogic-rhythm",
    layout: "pair-right",
    row: 5,
    ...PAIR,
    description: "Social media artwork for Yogic Rhythm.",
    tags: ["Social media"],
  },
  {
    slug: "zero",
    layout: "feature",
    row: 6,
    ...FEATURE,
    description: "Brand identity artwork for Zero.",
    tags: ["Branding"],
  },
];

/** Group the presentation sequence into visual rows, preserving order. */
export function getSelectedWorkRows(): readonly (readonly SelectedWorkEntry[])[] {
  const rows = new Map<number, SelectedWorkEntry[]>();
  for (const entry of SELECTED_WORK) {
    const bucket = rows.get(entry.row);
    if (bucket) bucket.push(entry);
    else rows.set(entry.row, [entry]);
  }
  return [...rows.entries()].sort(([a], [b]) => a - b).map(([, v]) => v);
}

// Fail the build if a slug ever leaves the canonical collection, rather than
// silently rendering six projects. This module is build-time data.
for (const entry of SELECTED_WORK) {
  if (!WORK_PROJECTS.some((project) => project.slug === entry.slug)) {
    throw new Error(
      `Selected Work references an unpublished project slug: ${entry.slug}`,
    );
  }
}
