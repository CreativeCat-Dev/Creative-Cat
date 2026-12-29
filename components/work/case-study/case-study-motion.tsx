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
 *
 * CC-FIX-001: ScrollTrigger 3.15.1 can throw
 * `TypeError: Cannot read properties of undefined (reading 'end')` inside its
 * internal `_triggers` reverse loop (ScrollTrigger.js:1374) when a `once: true`
 * trigger fires and calls `self.kill()` synchronously while another trigger is
 * being initialized or refreshed during client-side navigation. To eliminate
 * `_triggers` mutation during refresh, every reveal plays a paused animation
 * guarded by a local `played` flag instead of `once: true` self-destruction;
 * all triggers are still strictly owned by `gsap.matchMedia()` and reverted
 * cleanly on unmount and project slug changes.
 */
export function CaseStudyMotion({
  projectKey,
  children,
}: {
  projectKey?: string;
  children: ReactNode;
}) {
  const scope = useRef<HTMLDivElement>(null);

  useGSAP(
    () => {
      const root = scope.current;
      if (!root) return;

      const ScrollTrigger = getScrollTrigger();
      const mm = gsap.matchMedia();
      let refreshRaf = 0;

      const revealOnce = (
        trigger: Element,
        start: string,
        anim: gsap.core.Animation,
      ) => {
        if (!trigger.isConnected) return;
        let played = false;
        const play = () => {
          if (played) return;
          played = true;
          anim.play();
        };
        ScrollTrigger.create({
          trigger,
          start,
          onEnter: play,
          onEnterBack: play,
        });
      };

      mm.add("(prefers-reduced-motion: no-preference)", () => {
        const targets = gsap.utils.toArray<HTMLElement>(
          "[data-case-reveal]",
          root,
        );

        // Hero cover: slow settle from a slight zoom.
        const heroImg = root.querySelector("[data-case-hero-frame] img");
        if (heroImg?.isConnected) {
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
            if (!stage.isConnected) return;
            const frames = stage.querySelectorAll("[data-case-media-frame]");
            const caps = stage.querySelectorAll("figcaption");
            const tl = gsap.timeline({ paused: true });
            tl.from(stage, {
              clipPath: "inset(0 0 100% 0 round 16px)",
              duration: 0.9,
              ease: "power3.inOut",
            });
            if (frames.length) {
              tl.from(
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
              );
            }
            if (caps.length) {
              tl.from(
                caps,
                { y: 10, autoAlpha: 0, duration: 0.5, stagger: 0.1 },
                "-=0.4",
              );
            }
            revealOnce(stage, "top 86%", tl);
          });

        // Palette swatches.
        const sw = root.querySelector("[data-case-palette-grid]");
        if (sw?.isConnected) {
          const swatches = Array.from(sw.children);
          if (swatches.length > 0) {
            const tween = gsap.from(swatches, {
              y: 30,
              autoAlpha: 0,
              duration: 0.7,
              ease: "power3.out",
              stagger: 0.09,
              paused: true,
            });
            revealOnce(sw, "top 86%", tween);
          }
        }

        // Video stage and cards.
        root.querySelectorAll("[data-case-video]").forEach((vid) => {
          if (!vid.isConnected) return;
          const tween = gsap.from(vid, {
            scale: 0.94,
            autoAlpha: 0,
            duration: 0.9,
            ease: "power3.out",
            paused: true,
          });
          revealOnce(vid, "top 86%", tween);
        });

        // Generic section reveals.
        targets.forEach((target) => {
          if (!target.isConnected) return;
          const tween = gsap.from(target, {
            y: 28,
            autoAlpha: 0,
            duration: 0.65,
            ease: "power3.out",
            paused: true,
          });
          revealOnce(target, "top 92%", tween);
        });

        // One batched refresh after the route layout commits (canceled on unmount/navigation).
        refreshRaf = requestAnimationFrame(() => {
          refreshRaf = 0;
          if (root.isConnected) ScrollTrigger.refresh();
        });
      });

      return () => {
        if (refreshRaf) {
          cancelAnimationFrame(refreshRaf);
          refreshRaf = 0;
        }
        mm.revert();
      };
    },
    { scope, dependencies: [projectKey], revertOnUpdate: true },
  );

  return (
    <div ref={scope} data-case-motion>
      {children}
    </div>
  );
}
