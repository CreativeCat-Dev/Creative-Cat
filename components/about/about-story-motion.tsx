"use client";

import gsap from "gsap";
import { useGSAP } from "@gsap/react";
import { useRef, type ReactNode } from "react";
import { getScrollTrigger } from "@/lib/scroll-trigger";

/**
 * DEL-ABOUT-A — Inside Our Imagination reveal.
 *
 * One `once` ScrollTrigger draws the coral line, settles the optical ring and
 * introduces the story and the five practice rows. Reduced motion removes the
 * trigger and asserts the final state. The wrapper is the only client boundary
 * in the story; the copy itself stays server-rendered.
 */

export function AboutStoryMotion({ children }: { children: ReactNode }) {
  const scope = useRef<HTMLDivElement>(null);

  useGSAP(
    () => {
      const root = scope.current;
      if (!root) return;
      const q = gsap.utils.selector(root);

      const lines = q("[data-about-story-line]");
      const ring = q("[data-about-story-ring]");
      const intro = q("[data-about-story-intro]");
      const practices = q("[data-about-practice]");

      const mm = gsap.matchMedia();

      mm.add("(prefers-reduced-motion: no-preference)", () => {
        // Register the plugin before the first scrollTrigger config is read.
        getScrollTrigger();

        const tl = gsap.timeline({
          scrollTrigger: {
            trigger: root,
            start: "top 78%",
            once: true,
          },
          defaults: { ease: "power3.out" },
        });

        tl.fromTo(
          lines,
          { strokeDashoffset: 1 },
          { strokeDashoffset: 0, duration: 1.1, stagger: 0.12 },
          0,
        )
          .fromTo(
            ring,
            { scale: 0.6, opacity: 0, svgOrigin: "600 70" },
            { scale: 1, opacity: 1, duration: 0.9, ease: "back.out(1.4)" },
            0.2,
          )
          .fromTo(
            intro,
            { opacity: 0, y: 22 },
            { opacity: 1, y: 0, duration: 0.8 },
            0.15,
          )
          .fromTo(
            practices,
            { opacity: 0, y: 18 },
            { opacity: 1, y: 0, duration: 0.6, stagger: 0.07 },
            0.45,
          );

        return () => {
          tl.scrollTrigger?.kill();
          tl.kill();
        };
      });

      mm.add("(prefers-reduced-motion: reduce)", () => {
        gsap.set(lines, { strokeDashoffset: 0 });
        gsap.set(ring, { scale: 1, opacity: 1, svgOrigin: "600 70" });
        gsap.set([intro, practices], { opacity: 1, y: 0 });
      });

      return () => mm.revert();
    },
    { scope },
  );

  return (
    <div ref={scope} data-about-story-motion>
      {children}
    </div>
  );
}
