"use client";

import gsap from "gsap";
import { useGSAP } from "@gsap/react";
import { useRef, type ReactNode } from "react";
import { getScrollTrigger } from "@/lib/scroll-trigger";

/**
 * DEL-ABOUT-A — hero entrance and restrained scroll exit.
 *
 * Nothing is hidden before hydration: the server paints the finished hero, the
 * from-states are applied after mount, and a hero that hydrated after the
 * visitor had already started reading keeps its final state instead of
 * rewinding under them.
 *
 * Property ownership is split so no two animations fight:
 *
 * - the stage owns the scroll-linked scale;
 * - the optical plate owns its entrance scale;
 * - the copy block owns its scroll-linked lift;
 * - the type lines, eyebrow and meta own their entrance offsets.
 *
 * There is no pin, no extra scroll runway and no video seeking. Reduced motion
 * removes every tween and asserts the final state.
 */

const LATE_HYDRATION_BUDGET_MS = 200;

export function AboutHeroMotion({ children }: { children: ReactNode }) {
  const scope = useRef<HTMLDivElement>(null);

  useGSAP(
    () => {
      const root = scope.current;
      if (!root) return;

      const q = gsap.utils.selector(root);
      const stage = q("[data-about-hero-stage]");
      const plate = q("[data-about-hero-plate]");
      const connection = q("[data-about-hero-link]");
      const eyebrow = q("[data-about-hero-eyebrow]");
      const lines = q("[data-about-hero-line]");
      const meta = q("[data-about-hero-meta]");
      const copy = q("[data-about-hero-foot]");

      const mm = gsap.matchMedia();

      mm.add("(prefers-reduced-motion: no-preference)", () => {
        let entrance: gsap.core.Timeline | null = null;

        const fcp = performance.getEntriesByName("first-contentful-paint").at(0);
        const lateHydration = Boolean(
          fcp && performance.now() - fcp.startTime > LATE_HYDRATION_BUDGET_MS,
        );

        if (!lateHydration) {
          entrance = gsap.timeline({ defaults: { ease: "power3.out" } });

          entrance
            .fromTo(
              plate,
              { scale: 1.035 },
              { scale: 1, duration: 1.5, ease: "power2.out" },
              0,
            )
            .fromTo(
              connection,
              { strokeDashoffset: 1 },
              { strokeDashoffset: 0, duration: 1.2, ease: "power2.inOut" },
              0.5,
            )
            .fromTo(
              eyebrow,
              { opacity: 0, y: 8 },
              { opacity: 1, y: 0, duration: 0.5 },
              0.1,
            )
            .fromTo(
              lines,
              { opacity: 0, y: 26 },
              { opacity: 1, y: 0, duration: 0.75, stagger: 0.1 },
              0.25,
            )
            .fromTo(
              meta,
              { opacity: 0, y: 14 },
              { opacity: 1, y: 0, duration: 0.6 },
              0.7,
            );
        }

        // Register the plugin before the first scrollTrigger config is read.
        getScrollTrigger();

        // Scroll-linked exit only. The fixed navbar is untouched and the
        // scroll cue stays visible, so a focused link never fades away.
        const exit = gsap.timeline({
          scrollTrigger: {
            trigger: root,
            start: "top top",
            end: "bottom top",
            scrub: 0.4,
          },
        });

        exit.to(stage, { scale: 0.965, ease: "none" }, 0);
        exit.to(copy, { y: -22, ease: "none" }, 0);

        return () => {
          entrance?.kill();
          exit.scrollTrigger?.kill();
          exit.kill();
        };
      });

      mm.add("(prefers-reduced-motion: reduce)", () => {
        gsap.set(eyebrow, { opacity: 1, y: 0 });
        gsap.set(lines, { opacity: 1, y: 0 });
        gsap.set(meta, { opacity: 1, y: 0 });
        gsap.set(stage, { scale: 1 });
        gsap.set(plate, { scale: 1 });
        gsap.set(connection, { strokeDashoffset: 0 });
      });

      return () => mm.revert();
    },
    { scope },
  );

  return (
    <div ref={scope} data-about-hero-motion>
      {children}
    </div>
  );
}
