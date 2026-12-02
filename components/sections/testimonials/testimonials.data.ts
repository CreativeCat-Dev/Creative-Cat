/**
 * Client testimonial collection.
 *
 * One typed collection feeds the homepage carousel, the attribution markup and
 * the optional video dialog. Nothing is rendered from this module unless its
 * `approval` is `"approved"`, so a record can be prepared and reviewed before
 * it appears on the public site.
 *
 * Content rules:
 *
 * - A testimonial is client feedback only when the client supplied or approved
 *   the words. The illustrative quotations from the earlier demo are not
 *   testimonials and are never copied here.
 * - Every record carries its provenance and approval state. A record that is
 *   missing either is not published.
 * - Optional fields are omitted rather than filled with a placeholder. A card
 *   without a portrait or video uses the text-only composition; it never shows
 *   an empty media well or a play control for media that does not exist.
 * - `logo` may be a wordmark (the default) or a supplied asset. `mono` marks a
 *   single-colour asset that may be inverted in the dark theme; coloured brand
 *   logos must supply their own theme-safe file.
 *
 * Publication status: the owner has not yet supplied an approved testimonial
 * collection or its assets, so `TESTIMONIALS` is intentionally empty and the
 * public homepage renders no testimonial content. See the DEL-04 completion
 * record for the publication blocker.
 */

import { assertCaptionPolicy } from "./testimonial-captions";

export type TestimonialApproval = "approved" | "pending";

export type TestimonialLogo = {
  /** Wordmark text, also the accessible name when no asset is supplied. */
  label: string;
  /** Optional theme-safe brand asset. */
  src?: string;
  width?: number;
  height?: number;
  /** True when the asset is single-colour and can be inverted in dark mode. */
  mono?: boolean;
};

export type TestimonialImage = {
  src: string;
  alt: string;
  width?: number;
  height?: number;
};

/**
 * How the approved video's audio is used. Omitted means "speech": the policy is
 * fail-safe, so an unclassified video still requires captions. `"silent"` is the
 * only captioned-exempt state and must carry a `silenceNote`; no other exception
 * (for example a transcript-only substitute) is allowed. Muting the player never
 * changes the requirement.
 */
export type TestimonialVideoAudio = "speech" | "sound" | "silent";

/** A real synchronized WebVTT caption track for an approved video. */
export type TestimonialCaptions = {
  /** Site-relative path to a `.vtt` file under `public/`. */
  src: string;
  /** BCP 47 language tag, e.g. "en" or "en-GB". */
  srcLang: string;
  /** Human-readable track label, e.g. "English". */
  label: string;
};

export type TestimonialVideo = {
  src: string;
  /** MIME type for the lazy `<source>`; defaults to `video/mp4`. */
  type?: string;
  poster?: string;
  posterAlt?: string;
  /** Defaults to "speech"; see `TestimonialVideoAudio`. */
  audioContent?: TestimonialVideoAudio;
  /** Required for audible approved video. Never replaced by a transcript. */
  captions?: TestimonialCaptions;
  /** Required only when `audioContent` is `"silent"`; documents why. */
  silenceNote?: string;
};

/**
 * A transcript is an additional text alternative for an approved client video.
 * It is supplied by the owner or the client; nothing is generated or paraphrased
 * here. It complements synchronized captions and never substitutes for them.
 */
export type TestimonialTranscript = {
  href: string;
  /** Link text; defaults to "Read transcript". */
  label?: string;
};

export type Testimonial = {
  /** Stable identity, also the React key. */
  id: string;
  clientName: string;
  company: string;
  designation: string;
  /** Only when the client supplied and approved a location. */
  location?: string;
  quote: string;
  logo: TestimonialLogo;
  /** A portrait or editorial client image. */
  portrait?: TestimonialImage;
  /** A real client video. The poster is the card thumbnail. */
  video?: TestimonialVideo;
  /** Accessible transcript for an approved video, when supplied. */
  transcript?: TestimonialTranscript;
  /** Optional link to the canonical project this relationship produced. */
  relatedProject?: { label: string; href: string };
  /** Where the words, name and assets came from. */
  provenance: string;
  approval: TestimonialApproval;
};

/**
 * Approved public testimonials. Empty until the owner supplies and approves
 * genuine client feedback. Do not add demo or example quotations here.
 */
export const TESTIMONIALS: readonly Testimonial[] = [];

/**
 * WCAG 2.2 SC 1.2.2 — an approved testimonial video that carries speech or
 * meaningful audio must ship synchronized WebVTT captions. A transcript is a
 * separate text alternative and never satisfies this guard. The only exempt
 * state is a genuinely silent video, which must document that fact. The runtime
 * guard runs where this module is imported; `testimonials.captions.server.ts`
 * additionally checks that the referenced `.vtt` file exists and contains basic
 * valid WebVTT when the section renders.
 */
function assertApprovedVideoAccessibility(records: readonly Testimonial[]): void {
  for (const record of records) {
    if (record.approval !== "approved" || !record.video) continue;
    assertCaptionPolicy(record);
  }
}

assertApprovedVideoAccessibility(TESTIMONIALS);

export function getPublishedTestimonials(): readonly Testimonial[] {
  return TESTIMONIALS.filter(
    (testimonial) => testimonial.approval === "approved",
  );
}
