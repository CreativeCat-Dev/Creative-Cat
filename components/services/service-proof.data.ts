import { CASE_STUDIES } from "@/lib/case-study";
import { WORK_PROJECTS } from "@/lib/work";

/**
 * DEL-SVC-A4.2 — "Expertise in Action" / Creative Proof.
 *
 * A presentation layer only. Project identity, route, canonical cover, revision
 * URL, intrinsic size and object position all come from `lib/work.ts`; the
 * supporting facts come from `lib/case-study.ts`. This module never reorders or
 * duplicates the canonical collection, and it introduces no second artwork
 * source.
 *
 * Provenance for each association (see the completion report for the verbatim
 * evidence):
 *
 * - Right Sight — case-study services "Brand Identity", "Visual System",
 *   "Brand Guidelines"; deliverables cover the star mark, palette, brand
 *   patterns, stationery/ID/lanyard system and social templates. The caption
 *   stays inside those recorded deliverables.
 * - Dipakkhik — case-study services "Brand Identity Design", "Logo System",
 *   "Typography and Colour Guidelines"; the brand guide names Clash Display,
 *   Waterfall Regular and Metropolis. No other project's typeface is claimed.
 * - Project WE — case-study services "Social Media Campaign Design" and
 *   "Social Media Design System"; the introduction names the education, child
 *   protection, safe motherhood and women's leadership themes. No reach,
 *   engagement, conversion or other performance result is claimed.
 *
 * No supporting case-study media is referenced. The three canonical covers are
 * the approved artwork for these projects and are already the artwork used by
 * the homepage and the Work archive; mixing case-study crops into this
 * composition would add a second, unreviewed framing decision. The covers are
 * presentation artwork supplied by the owner, not photographs of delivered
 * work, and the captions describe the recorded scope rather than asserting a
 * photographic record.
 *
 * `variant` is deliberately the only layout signal. The dominant panel takes the
 * wide first column; the two supporting panels share the narrower columns. Where
 * each supporting panel sits and how far it staggers is CSS, not data.
 */

export type ProofVariant = "dominant" | "support";

export type ProofEntry = {
  /** Canonical `lib/work.ts` slug. */
  slug: string;
  /** Verified expertise association, evidenced by the project's case study. */
  expertise: string;
  /** Short caption limited to the recorded scope and artwork. */
  caption: string;
  /** Presentation role in the asymmetric composition. */
  variant: ProofVariant;
  /** Responsive `sizes` for this panel's canonical cover. */
  sizes: string;
};

export const PROOF_EYEBROW = "EXPERTISE IN ACTION";
export const PROOF_HEADING = "Ideas are only the beginning.";
export const PROOF_SUPPORT =
  "A closer look at how creative thinking becomes visual expression.";
export const PROOF_CTA = "Explore our work";

export const PROOF_PROJECTS: readonly ProofEntry[] = [
  {
    slug: "right-sight",
    expertise: "Brand identity & guidelines",
    caption:
      "An education identity carried from the star mark and brand guidelines into lanyards and credentials.",
    variant: "dominant",
    sizes:
      "(min-width: 1024px) 40vw, (min-width: 640px) 52vw, 94vw",
  },
  {
    slug: "dipakkhik",
    expertise: "Visual identity & typography",
    caption:
      "A Bengali logotype and warm plum palette, documented as a type, colour and brand-guideline system.",
    variant: "support",
    sizes:
      "(min-width: 1024px) 28vw, (min-width: 640px) 38vw, 94vw",
  },
  {
    slug: "project-we",
    expertise: "Social media campaign design",
    caption:
      "One red-led campaign system across education, child protection, safe motherhood and women's leadership.",
    variant: "support",
    sizes:
      "(min-width: 1024px) 28vw, (min-width: 640px) 38vw, 94vw",
  },
];

const seen = new Set<string>();
const dominantCount = PROOF_PROJECTS.filter(
  (entry) => entry.variant === "dominant",
).length;

if (dominantCount !== 1) {
  throw new Error(
    `Expertise in Action needs exactly one dominant project, found ${dominantCount}`,
  );
}

for (const entry of PROOF_PROJECTS) {
  if (seen.has(entry.slug)) {
    throw new Error(`Expertise in Action repeats a project: ${entry.slug}`);
  }
  seen.add(entry.slug);

  const project = WORK_PROJECTS.find((item) => item.slug === entry.slug);
  if (!project) {
    throw new Error(
      `Expertise in Action references an unknown project: ${entry.slug}`,
    );
  }

  const study = CASE_STUDIES.find((item) => item.slug === entry.slug);
  if (!study) {
    throw new Error(
      `Expertise in Action references a project without a case study: ${entry.slug}`,
    );
  }

  // The association is allowed to reach only as far as the recorded project
  // facts. Each fragment must literally appear in the case study's own copy,
  // services or deliverables, so an aspirational label cannot drift in later.
  const evidence = [
    study.introduction,
    study.workScope ?? "",
    study.category ?? "",
    study.industry ?? "",
    ...study.services,
    ...study.deliverables,
  ]
    .join(" ")
    .toLowerCase();

  for (const fragment of entry.expertise.split(/\s+(?:&|and)\s+/i)) {
    if (!evidence.includes(fragment.toLowerCase())) {
      throw new Error(
        `Unverified expertise "${fragment}" for ${entry.slug}; add recorded evidence first`,
      );
    }
  }
}
