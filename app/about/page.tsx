import type { Metadata } from "next";
import { AboutGallery } from "@/components/about/about-gallery";
import { AboutHero } from "@/components/about/about-hero";
import { AboutPageMotion } from "@/components/about/about-page-motion";
import { AboutPhilosophy } from "@/components/about/about-philosophy";
import { AboutPrinciples } from "@/components/about/about-principles";
import { AboutStory } from "@/components/about/about-story";
import { Testimonials } from "@/components/sections/testimonials/testimonials";
import "@/components/about/about.css";

export const metadata: Metadata = {
  title: "About — Creative Cat",
  description:
    "Creative Cat is an independent creative studio shaping distinctive brands and digital experiences through strategy, design, motion and development.",
};

/**
 * DEL-ABOUT-B — The Quiet Connection, complete.
 *
 * The route is one editorial experience: the Human × Cat hero, Inside Our
 * Imagination with the five practice attributes, the three creative principles,
 * Beyond the Ordinary, Our Creative Philosophy, the shared approval-gated
 * testimonials, and the shared Doodle Crew footer.
 *
 * The testimonials component is mounted, not copied. It renders nothing at all
 * in a production build without a publication-approved collection, so the page
 * moves from philosophy straight to the footer instead of reserving an empty
 * section. Development builds keep their clearly labelled fixtures.
 *
 * The route keeps `data-about-page` and the theme-following header surface. The
 * hero reads the owner's film from `public/about/hero/` at build time; when it
 * is absent the code-native optical plate renders and no video element, media
 * request or playback control exists.
 */
export default function AboutPage() {
  return (
    <main
      data-about-page
      data-header-surface="inherit"
      className="w-full flex-1 bg-background text-foreground"
    >
      <AboutHero />
      <AboutPageMotion>
        <AboutStory />
        <AboutPrinciples />
        <AboutGallery />
        <AboutPhilosophy />
        <Testimonials />
      </AboutPageMotion>
    </main>
  );
}
