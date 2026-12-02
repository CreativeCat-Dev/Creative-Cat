import type { Metadata } from "next";
import { ServiceChapter } from "@/components/services/service-chapter";
import { SERVICE_CHAPTERS } from "@/components/services/service-chapter.data";
import { ServiceHero } from "@/components/services/service-hero";
import { ServiceProcess } from "@/components/services/service-process";
import { ServiceProof } from "@/components/services/service-proof";
import { ServiceFaq } from "@/components/services/service-faq";
import { Testimonials } from "@/components/sections/testimonials/testimonials";
import "@/components/services/services.css";
import "@/components/services/service-chapter.css";

export const metadata: Metadata = {
  title: "Services — Creative Cat",
  description:
    "End-to-end digital capabilities from Creative Cat — brand, marketing, development, product, motion and experience design.",
};

/**
 * DEL-SVC-A2/A3 / DEL-SVC-A4.1 / DEL-SVC-A4.2 / DEL-SVC-A4.3 / DEL-SVC-A4.4 —
 * Services: Creative Spectrum hero, seven editorial chapters, the How We Create
 * process section, the compact Expertise in Action project evidence, the reused
 * Client Relationships & Testimonials section and the Curiosity Is Welcome FAQ.
 *
 * The route keeps `data-services-page` and the theme-following header surface,
 * so the navbar and the shared footer behave exactly as they did before. The
 * canonical collection, the six `/services/[slug]` destinations and the
 * homepage capabilities order stay untouched: every chapter resolves its title,
 * route and artwork from `lib/services.ts`, and every proof project resolves its
 * name, route and cover from `lib/work.ts`.
 *
 * DEL-SVC-A4.3 mounts the existing DEL-04 testimonial component rather than a
 * Services-specific copy, so both routes read one approval-gated collection and
 * share the carousel, video dialog, scroll lock and playback lifecycle. With no
 * approved records it renders nothing, exactly as it does on the homepage.
 *
 * DEL-SVC-A4.4 closes the page with the FAQ. Only source-supported answers are
 * published; the seven candidate records live in the server-only data module and
 * pending business-policy questions never reach the public HTML. The section
 * returns null when nothing is publishable, so Expertise in Action transitions
 * straight to the footer in a production build without approved testimonials.
 *
 * The DEL-SVC-A1 shared-preview navigator is superseded by the chapters, which
 * carry the same six canonical destinations. Nothing from the hero, the orbital
 * sculpture or the orbit-motion preference was changed.
 */
export default function ServicesPage() {
  return (
    <main
      data-services-page
      data-header-surface="inherit"
      className="w-full flex-1 bg-background text-foreground"
    >
      <ServiceHero />

      <div data-svc-shell>
        <div data-svc-chapters>
          {SERVICE_CHAPTERS.map((chapter) => (
            <ServiceChapter key={chapter.id} chapter={chapter} />
          ))}
        </div>
      </div>

      <ServiceProcess />
      <ServiceProof />
      <Testimonials />
      <ServiceFaq />
    </main>
  );
}
