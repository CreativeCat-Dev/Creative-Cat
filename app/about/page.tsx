import type { Metadata } from "next";
import { AboutHero } from "@/components/about/about-hero";
import { AboutPrinciples } from "@/components/about/about-principles";
import { AboutStory } from "@/components/about/about-story";
import "@/components/about/about.css";

export const metadata: Metadata = {
  title: "About — Creative Cat",
  description:
    "Creative Cat is an independent creative studio shaping distinctive brands and digital experiences through strategy, design, motion and development.",
};

/**
 * DEL-ABOUT-A — The Quiet Connection, part one.
 *
 * Scope is the Human × Cat hero, the Inside Our Imagination story with its five
 * practice attributes, and the three creative principles. The gallery,
 * philosophy and testimonial integration belong to DEL-ABOUT-B; no empty space
 * is reserved for them.
 *
 * The route keeps `data-about-page` and the theme-following header surface, so
 * the navbar and the shared footer behave exactly as they do on the homepage and
 * Services. The hero reads the owner's film from `public/about/hero/` at build
 * time; when it is absent the code-native optical plate renders and no video
 * element, media request or playback control exists.
 */
export default function AboutPage() {
  return (
    <main
      data-about-page
      data-header-surface="inherit"
      className="w-full flex-1 bg-background text-foreground"
    >
      <AboutHero />
      <AboutStory />
      <AboutPrinciples />
    </main>
  );
}
