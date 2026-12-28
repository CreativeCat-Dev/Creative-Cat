import { WORK_PROJECTS } from "@/lib/work";

/**
 * Work archive presentation metadata.
 *
 * Names, links, categories and artwork come from the canonical collection in
 * `lib/work.ts`; this module only adds the service tags, the short description
 * and the composition variant shown on the Work page. Tags reuse the published
 * taxonomy or service labels already on the live portfolio. No scope, stack,
 * metric, year, client or outcome is invented.
 */

/**
 * Composition variants for the spatial gallery:
 * - layered: primary artwork with an offset depth plane behind it.
 * - floating: isolated artwork in generous negative space.
 * - cinematic: full-width landscape canvas, text placed independently.
 * - collage: staggered artwork and text at different heights.
 */
export type WorkVariant = "layered" | "floating" | "cinematic" | "collage";

export type WorkArchiveEntry = {
  slug: string;
  description: string;
  tags: readonly string[];
  variant: WorkVariant;
};

export const WORK_ARCHIVE: readonly WorkArchiveEntry[] = [
  {
    slug: "right-sight",
    description: "Brand identity and education collateral, from brand kit to lanyards.",
    tags: ["Brand identity", "Education"],
    variant: "layered",
  },
  {
    slug: "exciting-sundarban",
    description: "Brand identity artwork for Exciting Sundarban.",
    tags: ["Branding"],
    variant: "cinematic",
  },
  {
    slug: "splash-shine",
    description: "Print design and brand collateral for Splash n Shine Carwash.",
    tags: ["Print design", "Brand collateral"],
    variant: "collage",
  },
  {
    slug: "zero",
    description: "Brand identity artwork for Zero.",
    tags: ["Branding"],
    variant: "floating",
  },
  {
    slug: "gdri",
    description: "Brand identity for the Global Development & Research Initiative.",
    tags: ["Branding"],
    variant: "floating",
  },
  {
    slug: "project-we",
    description: "Social media artwork from the Project WE education story.",
    tags: ["Social media"],
    variant: "collage",
  },
  {
    slug: "dipakkhik",
    description: "Brand identity artwork for Dipakkhik.",
    tags: ["Branding"],
    variant: "layered",
  },
  {
    slug: "urbancut",
    description: "Brand identity and lifestyle imagery for Urbancut Salon.",
    tags: ["Brand identity", "Lifestyle"],
    variant: "cinematic",
  },
  {
    slug: "yogic-rhythm",
    description: "Social media artwork for Yogic Rhythm.",
    tags: ["Social media"],
    variant: "collage",
  },
  {
    slug: "juicry-cafe",
    description: "Social media artwork for the Juicery Cafe menu.",
    tags: ["Social media"],
    variant: "cinematic",
  },
  {
    slug: "draft-shop",
    description: "Social media campaign and product reels for Draft Shop apparel.",
    tags: ["Social media", "Apparel"],
    variant: "cinematic",
  },
  {
    slug: "ftz-smart-security",
    description: "Social media campaign and explainer videos for FTZ Smart Security.",
    tags: ["Social media", "Smart home"],
    variant: "cinematic",
  },
];

// Fail the build if the archive drifts from the canonical collection.
for (const entry of WORK_ARCHIVE) {
  if (!WORK_PROJECTS.some((project) => project.slug === entry.slug)) {
    throw new Error(`Work archive references an unpublished slug: ${entry.slug}`);
  }
}
