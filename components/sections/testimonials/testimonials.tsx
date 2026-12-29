import {
  getPublishedTestimonials,
  type Testimonial,
} from "./testimonials.data";
import { assertCaptionAssets } from "./testimonials.captions.server";
import { TestimonialsCarousel } from "./testimonials-carousel";
import "./testimonials.css";

/**
 * DEL-04 — Client Relationships & Testimonials.
 *
 * The section is mounted on the homepage after End-to-End Digital Capabilities
 * and, since DEL-SVC-A4.3, on `/services` after Expertise in Action and before
 * the shared footer. Both routes render this one component, so the collection,
 * approval gate, carousel, video dialog, scroll lock and playback lifecycle are
 * shared rather than copied. It only renders records whose `approval` is
 * `"approved"`; while the owner has not supplied a publication-approved
 * collection the production build renders nothing at all.
 *
 * Development builds fall back to clearly labelled fixtures so the carousel,
 * keyboard navigation, responsive layouts and video dialog can be verified.
 * The fixture module is imported dynamically inside the development-only branch
 * so it is not part of the production output. `data-tt-fixture` and the per-panel
 * "Fixture" badges identify the placeholder records; no section-level banner is
 * rendered (DEL-04.1).
 */
export async function Testimonials() {
  const published = getPublishedTestimonials();

  // DEL-SVC-A5: only the server can prove that an approved video's WebVTT file
  // exists and parses. A missing track stops the render instead of publishing an
  // uncaptioned testimonial.
  assertCaptionAssets(published);

  let items: readonly Testimonial[] = published;
  let fixture = false;

  if (items.length === 0 && process.env.NODE_ENV !== "production") {
    const fixtures = await import("./testimonials.fixtures");
    items = fixtures.getTestimonialFixtures();
    fixture = true;
  }

  if (items.length === 0) return null;

  return (
    <section
      data-testimonials
      data-header-surface="inherit"
      data-tt-fixture={fixture ? "true" : undefined}
      aria-labelledby="testimonials-title"
    >
      <div data-tt-shell>
        <TestimonialsCarousel items={items} fixture={fixture} />
      </div>
    </section>
  );
}
