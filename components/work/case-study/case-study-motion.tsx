"use client";

import gsap from "gsap";
import { useGSAP } from "@gsap/react";
import { useRef, type ReactNode } from "react";
import { getScrollTrigger } from "@/lib/scroll-trigger";

/**
 * DEL-02 — restrained case-study entrance.
 *
 * Headings, media and the next-project block rise 28px and fade once as they
 * first enter the viewport. This reuses the existing GSAP/ScrollTrigger
 * lifecycle and the root Lenis instance; there is no pin, no extra runways and
 * no second RAF loop. Reduced motion creates no triggers, and without
 * JavaScript the server markup is already complete and untransformed.
 */
export function CaseStudyMotion({ children }: { children: ReactNode }) {
  const scope = useRef<HTMLDivElement>(null);

  useGSAP(
    () => {
      const root = scope.current;
      if (!root) return;

      const mm = gsap.matchMedia();

      mm.add("(prefers-reduced-motion: no-preference)", () => {
        getScrollTrigger();
        const targets = gsap.utils.toArray<HTMLElement>(
          "[data-case-reveal]",
          root,
        );


        const st = (el: Element, start = "top 86%") => ({
          trigger: el,
          start,
          once: true,
        });

        // Hero cover: slow settle from a slight zoom.
        const heroImg = root.querySelector("[data-case-hero-frame] img");
        if (heroImg) {
          gsap.fromTo(
            heroImg,
            { scale: 1.12 },
            { scale: 1, duration: 1.6, ease: "power3.out" },
          );
        }

        // Sidebar rows glide in one after another.
        const rows = gsap.utils.toArray<HTMLElement>(
          "[data-case-sticky] dl > div, [data-case-toc] li",
          root,
        );
        if (rows.length) {
          gsap.from(rows, {
            x: -14,
            autoAlpha: 0,
            duration: 0.6,
            ease: "power3.out",
            stagger: 0.05,
            delay: 0.25,
          });
        }

        // Gallery stages: panel wipes open, media rises and settles, captions follow.
        gsap.utils
          .toArray<HTMLElement>("[data-case-media-grid]", root)
          .forEach((stage) => {
            const frames = stage.querySelectorAll("[data-case-media-frame]");
            const caps = stage.querySelectorAll("figcaption");
            const tl = gsap.timeline({ scrollTrigger: st(stage) });
            tl.from(stage, {
              clipPath: "inset(0 0 100% 0 round 16px)",
              duration: 0.9,
              ease: "power3.inOut",
            })
              .from(
                frames,
                {
                  y: 42,
                  scale: 0.92,
                  autoAlpha: 0,
                  duration: 0.9,
                  ease: "power3.out",
                  stagger: 0.14,
                },
                "-=0.45",
              )
              .from(
                caps,
                { y: 10, autoAlpha: 0, duration: 0.5, stagger: 0.1 },
                "-=0.4",
              );
          });

        // Palette swatches and video frame.
        const sw = root.querySelector("[data-case-palette-grid]");
        if (sw) {
          gsap.from(sw.children, {
            y: 30,
            autoAlpha: 0,
            duration: 0.7,
            ease: "power3.out",
            stagger: 0.09,
            scrollTrigger: st(sw),
          });
        }
        const vid = root.querySelector("[data-case-video]");
        if (vid) {
          gsap.from(vid, {
            scale: 0.94,
            autoAlpha: 0,
            duration: 0.9,
            ease: "power3.out",
            scrollTrigger: st(vid),
          });
        }

        targets.forEach((target) => {
          gsap.from(target, {
            y: 28,
            autoAlpha: 0,
            duration: 0.65,
            ease: "power3.out",
            scrollTrigger: {
              trigger: target,
              start: "top 92%",
              once: true,
            },
          });
        });
      });

      return () => mm.revert();
    },
    { scope },
  );

  return (
    <div ref={scope} data-case-motion>
      {children}
    </div>
  );
}
