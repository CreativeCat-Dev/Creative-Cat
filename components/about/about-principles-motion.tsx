"use client";

import gsap from "gsap";
import { useGSAP } from "@gsap/react";
import { useRef, type ReactNode } from "react";
import { getScrollTrigger } from "@/lib/scroll-trigger";

/**
 * DEL-ABOUT-A — restrained principles reveal.
 *
 * One `once` ScrollTrigger lifts the three columns into place; nothing is
 * interactive, so no focusable control is ever staged at zero opacity. Reduced
 * motion renders the final state with no trigger.
 */

export function AboutPrinciplesMotion({ children }: { children: ReactNode }) {
  const scope = useRef<HTMLDivElement>(null);

  useGSAP(
    () => {
      const root = scope.current;
      if (!root) return;
      const q = gsap.utils.selector(root);

      const head = q("[data-about-principles-head]");
      const columns = q("[data-about-principle]");

      const mm = gsap.matchMedia();

      mm.add("(prefers-reduced-motion: no-preference)", () => {
        // Register the plugin before the first scrollTrigger config is read.
        getScrollTrigger();

        const tl = gsap.timeline({
          scrollTrigger: {
            trigger: root,
            start: "top 80%",
            once: true,
          },
          defaults: { ease: "power3.out" },
        });

        tl.fromTo(
          head,
          { opacity: 0, y: 20 },
          { opacity: 1, y: 0, duration: 0.7 },
          0,
        ).fromTo(
          columns,
          { opacity: 0, y: 24 },
          { opacity: 1, y: 0, duration: 0.7, stagger: 0.1 },
          0.15,
        );

        return () => {
          tl.scrollTrigger?.kill();
          tl.kill();
        };
      });

      mm.add("(prefers-reduced-motion: reduce)", () => {
        gsap.set([head, columns], { opacity: 1, y: 0 });
      });

      return () => mm.revert();
    },
    { scope },
  );

  return (
    <div ref={scope} data-about-principles-motion>
      {children}
    </div>
  );
}
