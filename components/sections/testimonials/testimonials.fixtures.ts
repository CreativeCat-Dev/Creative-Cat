import type { Testimonial } from "./testimonials.data";

/**
 * Development-only fixtures.
 *
 * These records exist so the carousel, attribution, text-only layout and video
 * dialog can be verified before the owner supplies genuine client feedback.
 * Every name, company and quotation is deliberately a labelled placeholder; the
 * section shows a visible fixture notice and each media panel carries a
 * "Fixture" badge. They are imported only when `NODE_ENV !== "production"` and
 * can never pass `getPublishedTestimonials()`.
 */
export const TESTIMONIAL_FIXTURE_NOTICE =
  "Development preview — placeholder testimonials, not approved for publication.";

export const TESTIMONIAL_FIXTURES: readonly Testimonial[] = [
  {
    id: "fixture-video",
    clientName: "Sample Client",
    designation: "Founder",
    company: "Placeholder Studio",
    quote:
      "This placeholder quote verifies how a longer testimonial wraps beside a video thumbnail, including the quotation mark, separator and attribution. It is not a client endorsement and is never published.",
    logo: { label: "Placeholder Studio" },
    video: {
      src: "/video/creative-cat-showreel.mp4",
      poster: "/video/creative-cat-showreel-poster.webp",
      posterAlt:
        "Development fixture video poster: the Creative Cat showreel slate.",
    },
    provenance: "Development fixture — not client content",
    approval: "pending",
  },
  {
    id: "fixture-portrait",
    clientName: "Fixture Client",
    designation: "Creative Director",
    company: "Sample Works",
    quote:
      "A shorter placeholder testimonial checks that the attribution stays anchored while the copy above it changes length. The media column uses an abstract studio artwork, not a client portrait.",
    logo: { label: "Sample Works" },
    portrait: {
      src: "/studio/sculpture-fallback-light.webp",
      alt: "Abstract purple and coral sculpture used as development fixture artwork.",
      width: 1240,
      height: 1240,
    },
    provenance: "Development fixture — not client content",
    approval: "pending",
  },
  {
    id: "fixture-text",
    clientName: "Example Lead",
    designation: "Head of Brand",
    company: "Example Group",
    quote:
      "This text-only placeholder exercises the full-width testimonial layout: no portrait, no video and no empty media column. It also checks that a long quotation can grow the card naturally without clipping at enlarged text sizes.",
    logo: { label: "Example Group" },
    provenance: "Development fixture — not client content",
    approval: "pending",
  },
];
