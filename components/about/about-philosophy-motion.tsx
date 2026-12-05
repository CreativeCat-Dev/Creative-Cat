"use client";

import gsap from "gsap";
import { useGSAP } from "@gsap/react";
import { useRef, type ReactNode } from "react";
import { getScrollTrigger } from "@/lib/scroll-trigger";

/**
 * DEL-ABOUT-B — philosophy entrance.
 *
 * One `once` ScrollTrigger staggers the existing words into place, draws the
 * pearl rule and settles the supporting line, for roughly 800ms. The words are
 * already in the server HTML; the `from` state is applied by GSAP only after
 * hydration and only while the section is offscreen. Reduced motion removes the
 * trigger and asserts the final state, and no-JS never runs this module.
 */

export function AboutPhilosophyMotion({ children }: { children: ReactNode }) {
  const scope = useRef<HTMLDivElement>(null);

  useGSAP(
    () => {
      const root = scope.current;
      if (!root) return;
      const q = gsap.utils.selector(root);

      const words = q("[data-about-philosophy-word]");
      const eyebrow = q("[data-about-philosophy-eyebrow]");
      const rule = q("[data-about-philosophy-rule]");
      const support = q("[data-about-philosophy-support]");

      const mm = gsap.matchMedia();

      mm.add("(prefers-reduced-motion: no-preference)", () => {
        // Register the plugin before the first scrollTrigger config is read.
        getScrollTrigger();

        const tl = gsap.timeline({
          scrollTrigger: {
            trigger: root,
            start: "top 74%",
            once: true,
          },
          defaults: { ease: "power3.out" },
        });

        tl.fromTo(
          eyebrow,
          { opacity: 0, y: 12 },
          { opacity: 1, y: 0, duration: 0.5 },
          0,
        )
          .fromTo(
            rule,
            { scaleX: 0 },
            {
              scaleX: 1,
              duration: 0.8,
              transformOrigin: "left center",
            },
            0.05,
          )
          .fromTo(
            words,
            { opacity: 0, y: 18 },
            { opacity: 1, y: 0, duration: 0.6, stagger: 0.05 },
            0.1,
          )
          .fromTo(
            support,
            { opacity: 0, y: 14 },
            { opacity: 1, y: 0, duration: 0.6 },
            0.4,
          );

        return () => {
          tl.scrollTrigger?.kill();
          tl.kill();
        };
      });

      mm.add("(prefers-reduced-motion: reduce)", () => {
        gsap.set(eyebrow, { opacity: 1, y: 0 });
        gsap.set(rule, { scaleX: 1 });
        gsap.set([words, support], { opacity: 1, y: 0 });
      });

      return () => mm.revert();
    },
    { scope },
  );

  return (
    <div ref={scope} data-about-philosophy-motion>
      {children}
    </div>
  );
}
