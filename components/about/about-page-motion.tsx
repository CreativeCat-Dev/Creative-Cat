"use client";

import gsap from "gsap";
import { useGSAP } from "@gsap/react";
import { useRef, type ReactNode } from "react";
import { getScrollTrigger } from "@/lib/scroll-trigger";

/**
 * About page — second motion layer for everything below the hero film.
 *
 * The section components already own opacity/y entrances on their wrappers.
 * This layer only touches properties they do not: clip-path wipes on headings
 * and gallery frames, transforms on inner children (indexes, titles, rules,
 * quote) and a gentle scrubbed drift on the section headings. Every tween is
 * created in a reduced-motion-gated matchMedia and reverted on unmount; the
 * server markup is complete without JavaScript.
 */
export function AboutPageMotion({ children }: { children: ReactNode }) {
  const scope = useRef<HTMLDivElement>(null);

  useGSAP(
    () => {
      const root = scope.current;
      if (!root) return;
      const all = <T extends Element = HTMLElement>(sel: string) =>
        gsap.utils.toArray<T>(sel, root);

      const mm = gsap.matchMedia();
      mm.add("(prefers-reduced-motion: no-preference)", () => {
        getScrollTrigger();
        const once = (trigger: Element, start = "top 85%") => ({
          trigger,
          start,
          once: true,
        });

        // Headings and eyebrows wipe open left to right.
        all(
          "[data-about-story-heading], [data-about-principles-heading], [data-about-gallery-title]",
        ).forEach((el) => {
          gsap.from(el, {
            clipPath: "inset(0 100% 0 0)",
            duration: 1.1,
            ease: "power3.inOut",
            scrollTrigger: once(el),
          });
        });
        all("[data-about-eyebrow]").forEach((el) => {
          gsap.from(el, {
            clipPath: "inset(0 100% 0 0)",
            x: -10,
            duration: 0.8,
            ease: "power3.out",
            scrollTrigger: once(el, "top 90%"),
          });
        });

        // Story: paragraphs follow one another, the quote settles last.
        const prose = all("[data-about-story-prose] > p");
        if (prose.length) {
          gsap.from(prose, {
            y: 26,
            autoAlpha: 0,
            duration: 0.8,
            ease: "power3.out",
            stagger: 0.14,
            scrollTrigger: once(prose[0], "top 88%"),
          });
        }
        all("[data-about-story-quote]").forEach((el) => {
          gsap.from(el, {
            clipPath: "inset(0 0 100% 0)",
            y: 20,
            duration: 1,
            ease: "power3.out",
            scrollTrigger: once(el, "top 90%"),
          });
        });

        // Practices: indexes slide in from the margin.
        all("[data-about-practice-index]").forEach((el) => {
          gsap.from(el, {
            x: -16,
            autoAlpha: 0,
            duration: 0.7,
            ease: "power3.out",
            scrollTrigger: once(el, "top 92%"),
          });
        });

        // Principles: the coral index pops, the title slides under it.
        all("[data-about-principle]").forEach((el, i) => {
          const idx = el.querySelector("[data-about-principle-index]");
          const title = el.querySelector("[data-about-principle-title]");
          const tl = gsap.timeline({
            scrollTrigger: once(el, "top 88%"),
            delay: i * 0.08,
          });
          if (idx) {
            tl.from(
              idx,
              { scale: 0.4, rotate: -12, transformOrigin: "0% 50%", duration: 0.8, ease: "back.out(2)" },
              0,
            );
          }
          if (title) {
            tl.from(title, { x: -18, duration: 0.8, ease: "power3.out" }, 0.1);
          }
        });

        // Gallery frames reveal like a shutter lifting; captions follow.
        all("[data-about-gallery-frame]").forEach((el) => {
          gsap.from(el, {
            clipPath: "inset(100% 0 0 0)",
            duration: 1.1,
            ease: "power3.inOut",
            scrollTrigger: once(el, "top 92%"),
          });
        });
        all("[data-about-gallery-caption]").forEach((el) => {
          gsap.from(el, {
            y: 16,
            autoAlpha: 0,
            duration: 0.7,
            ease: "power3.out",
            scrollTrigger: once(el, "top 96%"),
          });
        });

        // Section headings drift slightly slower than the page.
        all(
          "[data-about-story-heading], [data-about-principles-heading]",
        ).forEach((el) => {
          gsap.fromTo(
            el,
            { yPercent: 8 },
            {
              yPercent: -8,
              ease: "none",
              scrollTrigger: {
                trigger: el,
                start: "top bottom",
                end: "bottom top",
                scrub: 0.6,
              },
            },
          );
        });
      });

      return () => mm.revert();
    },
    { scope },
  );

  return (
    <div ref={scope} data-about-page-motion style={{ display: "contents" }}>
      {children}
    </div>
  );
}
