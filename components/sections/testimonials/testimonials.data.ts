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

export type TestimonialVideo = {
  src: string;
  /** MIME type for the lazy `<source>`; defaults to `video/mp4`. */
  type?: string;
  poster?: string;
  posterAlt?: string;
  /** Optional WebVTT captions. Missing captions are an accessibility gap. */
  captions?: string;
  captionsLanguage?: string;
};

/**
 * A transcript is the text alternative for an approved client video. It is
 * supplied by the owner or the client; nothing is generated or paraphrased here.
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
 * A published client video must carry a real WebVTT caption track or a supplied
 * transcript. Text-only and portrait records are unaffected. Failing the module
 * makes the build stop with the record id instead of shipping an inaccessible
 * interview, matching the project's other provenance guards.
 */
function assertApprovedVideoAccessibility(records: readonly Testimonial[]): void {
  for (const record of records) {
    if (record.approval !== "approved" || !record.video) continue;
    if (!record.video.captions && !record.transcript) {
      throw new Error(
        `Testimonial "${record.id}" publishes a video without captions or a ` +
          "transcript. Supply a real WebVTT track or an accessible transcript " +
          "before approval.",
      );
    }
  }
}

assertApprovedVideoAccessibility(TESTIMONIALS);

export function getPublishedTestimonials(): readonly Testimonial[] {
  return TESTIMONIALS.filter(
    (testimonial) => testimonial.approval === "approved",
  );
}
