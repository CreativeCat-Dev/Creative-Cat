"use client";

import gsap from "gsap";
import { useGSAP } from "@gsap/react";
import { useRef, type ReactNode } from "react";

/**
 * DEL-SVC-A1 — Creative Spectrum hero entrance.
 *
 * Mirrors the homepage hero's contract rather than inventing a second one:
 *
 * 1. Nothing is hidden before hydration. The server paints the finished hero,
 *    so the headline is the LCP candidate at first paint and the page is
 *    complete without JavaScript.
 * 2. The from-states are applied after hydration, then the choreography runs.
 * 3. Late hydration is suppressed. If the document hydrated more than 200ms
 *    after first contentful paint the visitor has already been reading, so
 *    rewinding the type would read as a glitch.
 * 4. The sculpture's own ticker is untouched here. This timeline moves the pane
 *    (opacity and scale); the orbital rotation keeps its own phase.
 *
 * One timeline, no ScrollTrigger: the hero is above the fold on every viewport.
 */

const LATE_HYDRATION_BUDGET_MS = 200;

const bootedWithServerHero =
  typeof document !== "undefined" &&
  Boolean(document.querySelector("[data-svc-hero]"));

let entranceDecided = false;

export function ServiceHeroMotion({ children }: { children: ReactNode }) {
  const scope = useRef<HTMLDivElement>(null);
  const suppressEntrance = useRef(false);

  useGSAP(
    () => {
      const root = scope.current;
      if (!root) return;

      const q = gsap.utils.selector(root);
      const eyebrow = q("[data-svc-eyebrow]");
      const lines = q("[data-svc-line]");
      const orbit = q("[data-svc-orbit-pane]");
      const label = q("[data-svc-label]");
      const support = q("[data-svc-support]");

      const mm = gsap.matchMedia();

      mm.add("(prefers-reduced-motion: no-preference)", () => {
        if (bootedWithServerHero && !entranceDecided) {
          entranceDecided = true;
          const fcp = performance.getEntriesByName("first-contentful-paint").at(0);
          if (fcp && performance.now() - fcp.startTime > LATE_HYDRATION_BUDGET_MS) {
            suppressEntrance.current = true;
          }
        }

        if (suppressEntrance.current) return;

        const tl = gsap.timeline({ defaults: { ease: "power3.out" } });

        tl.fromTo(
          eyebrow,
          { opacity: 0, y: 8 },
          { opacity: 1, y: 0, duration: 0.5 },
          0,
        )
          .fromTo(
            orbit,
            { opacity: 0, scale: 0.94 },
            { opacity: 1, scale: 1, duration: 0.8, ease: "power2.out" },
            0,
          )
          .fromTo(
            lines,
            { opacity: 0, y: 28 },
            { opacity: 1, y: 0, duration: 0.7, stagger: 0.11 },
            0.15,
          )
          .fromTo(
            label,
            { opacity: 0, y: 12 },
            { opacity: 1, y: 0, duration: 0.5 },
            0.65,
          )
          .fromTo(
            support,
            { opacity: 0, y: 12 },
            { opacity: 1, y: 0, duration: 0.55 },
            0.78,
          );

        return () => {
          tl.kill();
        };
      });

      mm.add("(prefers-reduced-motion: reduce)", () => {
        // Assert the end state so flipping the preference mid-session lands on a
        // complete hero instead of a leftover from-state.
        gsap.set(eyebrow, { opacity: 1, y: 0 });
        gsap.set(lines, { opacity: 1, y: 0 });
        gsap.set(orbit, { opacity: 1, scale: 1 });
        gsap.set(label, { opacity: 1, y: 0 });
        gsap.set(support, { opacity: 1, y: 0 });
      });

      return () => mm.revert();
    },
    { scope },
  );

  return (
    <div ref={scope} data-svc-hero-motion>
      {children}
    </div>
  );
}
