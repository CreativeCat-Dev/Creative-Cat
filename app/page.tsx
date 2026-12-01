import { Capabilities } from "@/components/sections/capabilities/capabilities";
import { Hero } from "@/components/sections/hero/hero";
import { NextLevelProjects } from "@/components/sections/project-aperture/project-aperture";
import { SelectedWork } from "@/components/sections/selected-work/selected-work";
import { Studio } from "@/components/sections/studio/studio";

/**
 * Clipping is owned by the hero section itself (`overflow-x-clip`), not by this
 * wrapper. A clipped ancestor here would be a scroll container, and that is what
 * breaks the sticky stages.
 *
 * Delivery-sprint order: Hero (including the kinetic service ribbon) ->
 * End-to-End Digital Capabilities -> Next Level Projects -> Selected Work ->
 * We Are Creative Cat. DEL-03 mounts the capabilities section directly after
 * the hero, before the aperture. The hero, ribbon, aperture, Selected Work and
 * studio sections are otherwise unchanged.
 */
export default function Home() {
  return (
    <main>
      <Hero />
      <NextLevelProjects />
      <SelectedWork />
      <Studio />
      <Capabilities />
    </main>
  );
}
