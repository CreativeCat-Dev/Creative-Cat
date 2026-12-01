import {
  getPublishedTestimonials,
  type Testimonial,
} from "./testimonials.data";
import { TestimonialsCarousel } from "./testimonials-carousel";
import "./testimonials.css";

/**
 * DEL-04 — Client Relationships & Testimonials.
 *
 * The section is mounted at its final homepage position, immediately after
 * End-to-End Digital Capabilities and before the shared footer. It only renders
 * records whose `approval` is `"approved"`; while the owner has not supplied a
 * publication-approved collection the production build renders nothing at all.
 *
 * Development builds fall back to clearly labelled fixtures so the carousel,
 * keyboard navigation, responsive layouts and video dialog can be verified.
 * The fixture module is imported dynamically inside the development-only branch
 * so it is not part of the production output.
 */
export async function Testimonials() {
  const published = getPublishedTestimonials();
  let items: readonly Testimonial[] = published;
  let fixtureNotice: string | null = null;

  if (items.length === 0 && process.env.NODE_ENV !== "production") {
    const fixtures = await import("./testimonials.fixtures");
    items = fixtures.TESTIMONIAL_FIXTURES;
    fixtureNotice = fixtures.TESTIMONIAL_FIXTURE_NOTICE;
  }

  if (items.length === 0) return null;

  return (
    <section
      data-testimonials
      data-header-surface="inherit"
      data-tt-fixture={fixtureNotice ? "true" : undefined}
      aria-labelledby="testimonials-title"
    >
      <div data-tt-shell>
        {fixtureNotice ? (
          <p data-tt-fixture-note role="note">
            {fixtureNotice}
          </p>
        ) : null}
        <TestimonialsCarousel items={items} fixture={Boolean(fixtureNotice)} />
      </div>
    </section>
  );
}
