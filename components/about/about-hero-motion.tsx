"use client";

import gsap from "gsap";
import { useGSAP } from "@gsap/react";
import { useRef, type ReactNode } from "react";

/**
 * DEL-ABOUT-A / DEL-ABOUT-MEDIA-SCROLL — hero entrance only.
 *
 * Nothing is hidden before hydration: the server paints the finished hero, the
 * from-states are applied after mount, and a hero that hydrated after the
 * visitor had already started reading keeps its final state instead of
 * rewinding under them.
 *
 * Property ownership is split so no two animations fight:
 *
 * - the optical plate owns its entrance scale;
 * - the type lines, eyebrow and meta own their entrance offsets.
 *
 * Scroll progress, the frame scrub and the restrained end-of-hero exit are
 * owned by the single section-local ScrollTrigger inside `AboutHeroFilm`. This
 * component deliberately creates no ScrollTrigger and no pin, so the page has
 * one scroll system for the hero rather than two.
 *
 * Reduced motion removes every tween and asserts the final state.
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

      const mm = gsap.matchMedia();

      mm.add("(prefers-reduced-motion: no-preference)", () => {
        const fcp = performance.getEntriesByName("first-contentful-paint").at(0);
        const lateHydration = Boolean(
          fcp && performance.now() - fcp.startTime > LATE_HYDRATION_BUDGET_MS,
        );

        if (lateHydration) return;

        const entrance = gsap.timeline({ defaults: { ease: "power3.out" } });

        // The plate and its connection line only exist when no film is present.
        // Guarding them keeps the console clean in the delivered-film path.
        if (plate.length) {
          entrance.fromTo(
            plate,
            { scale: 1.035 },
            { scale: 1, duration: 1.5, ease: "power2.out" },
            0,
          );
        }
        if (connection.length) {
          entrance.fromTo(
            connection,
            { strokeDashoffset: 1 },
            { strokeDashoffset: 0, duration: 1.2, ease: "power2.inOut" },
            0.5,
          );
        }

        entrance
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

        return () => {
          entrance.kill();
        };
      });

      mm.add("(prefers-reduced-motion: reduce)", () => {
        gsap.set(eyebrow, { opacity: 1, y: 0 });
        gsap.set(lines, { opacity: 1, y: 0 });
        gsap.set(meta, { opacity: 1, y: 0 });
        gsap.set(stage, { scale: 1 });
        if (plate.length) gsap.set(plate, { scale: 1 });
        if (connection.length) gsap.set(connection, { strokeDashoffset: 0 });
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
