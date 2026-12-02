import type { Metadata } from "next";
import { ServiceChapter } from "@/components/services/service-chapter";
import { SERVICE_CHAPTERS } from "@/components/services/service-chapter.data";
import { ServiceHero } from "@/components/services/service-hero";
import { ServiceProcess } from "@/components/services/service-process";
import "@/components/services/services.css";
import "@/components/services/service-chapter.css";

export const metadata: Metadata = {
  title: "Services — Creative Cat",
  description:
    "End-to-end digital capabilities from Creative Cat — brand, marketing, development, product, motion and experience design.",
};

/**
 * DEL-SVC-A2/A3 / DEL-SVC-A4.1 — Services: Creative Spectrum hero, seven
 * editorial chapters and the How We Create process section.
 *
 * The route keeps `data-services-page` and the theme-following header surface,
 * so the navbar and the shared footer behave exactly as they did before. The
 * canonical collection, the six `/services/[slug]` destinations and the
 * homepage capabilities order stay untouched: every chapter resolves its title,
 * route and artwork from `lib/services.ts`.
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
    </main>
  );
}
