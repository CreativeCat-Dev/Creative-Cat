import type { Metadata } from "next";
import { ServiceHero } from "@/components/services/service-hero";
import { ServiceNavigator } from "@/components/services/service-navigator";
import "@/components/services/services.css";

export const metadata: Metadata = {
  title: "Services — Creative Cat",
  description:
    "End-to-end digital capabilities from Creative Cat — brand, marketing, development, product, motion and experience design.",
};

/**
 * DEL-SVC-A1 — the Services route opens with the Creative Spectrum hero and the
 * Interactive Expertise Navigator.
 *
 * The route keeps `data-services-page` and the theme-following header surface,
 * so the navbar and the shared footer behave exactly as they did before. The
 * canonical collection, the six `/services/[slug]` destinations and the
 * homepage capabilities order are untouched; later checkpoints add the service
 * chapters below the navigator.
 */
export default function ServicesPage() {
  return (
    <main
      data-services-page
      data-header-surface="inherit"
      className="w-full flex-1 bg-background text-foreground"
    >
      <ServiceHero />
      <ServiceNavigator />
    </main>
  );
}
