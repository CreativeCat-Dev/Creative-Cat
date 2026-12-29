import { Capabilities } from "@/components/sections/capabilities/capabilities";
import { Hero } from "@/components/sections/hero/hero";
import { NextLevelProjects } from "@/components/sections/project-aperture/project-aperture";
import { SelectedWork } from "@/components/sections/selected-work/selected-work";
import { Studio } from "@/components/sections/studio/studio";
import { Testimonials } from "@/components/sections/testimonials/testimonials";
import { Preloader } from "@/components/ui/preloader";

/**
 * Clipping is owned by the hero section itself (`overflow-x-clip`), not by this
 * wrapper. A clipped ancestor here would be a scroll container, and that is what
 * breaks the sticky stages.
 *
 * Final homepage order (DEL-04): Hero (including the kinetic service ribbon) ->
 * Next Level Projects -> Selected Work -> We Are Creative Cat -> End-to-End
 * Digital Capabilities -> Client Relationships & Testimonials -> shared footer.
 *
 * Capabilities stays after We Are Creative Cat permanently; the DEL-03A
 * Capabilities-after-hero placement is superseded. Testimonials is mounted at
 * its final position and renders nothing in a production build until a
 * publication-approved testimonial collection exists. Development builds show
 * clearly labelled fixtures so the carousel and video dialog can be verified
 * without inventing client endorsements.
 */
export default function Home() {
  return (
    <main>
      <Preloader />
      <Hero />
      <NextLevelProjects />
      <SelectedWork />
      <Studio />
      <Capabilities />
      <Testimonials />
    </main>
  );
}
