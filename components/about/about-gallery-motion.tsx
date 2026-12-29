"use client";

import gsap from "gsap";
import { useGSAP } from "@gsap/react";
import { useRef, type ReactNode } from "react";
import { getScrollTrigger } from "@/lib/scroll-trigger";

/**
 * DEL-ABOUT-B — gallery motion.
 *
 * One scoped system with three non-overlapping transform owners:
 *
 * - `[data-about-gallery-item]` keeps its static CSS layout rotation;
 * - `[data-about-gallery-scroll]` receives the scroll drift (y only);
 * - `[data-about-gallery-tilt]` receives the pointer tilt (rotateX/rotateY only).
 *
 * The scroll drift is a single scrubbed ScrollTrigger whose per-panel offsets
 * move in the same direction at different rates, so neighbouring panels never
 * close the negative space hard enough to overlap or block a link.
 *
 * Pointer tilt is attached only on a fine pointer at desktop width and is fully
 * event-driven: no independent RAF loop, no idle rotation. Reduced motion and
 * coarse pointers create no scroll trigger and no pointer listeners, leaving
 * the static composition untouched. `useGSAP` disposes the context on route
 * navigation.
 */

const DRIFT = [14, 20, 12, 22, 16] as const;

const DESKTOP_MOTION =
  "(prefers-reduced-motion: no-preference) and (hover: hover) and " +
  "(pointer: fine) and (min-width: 1200px)";

export function AboutGalleryMotion({ children }: { children: ReactNode }) {
  const scope = useRef<HTMLDivElement>(null);

  useGSAP(
    () => {
      const root = scope.current;
      if (!root) return;
      const q = gsap.utils.selector(root);

      const items = q("[data-about-gallery-item]");
      const drift = q("[data-about-gallery-scroll]");
      const tilts = q("[data-about-gallery-tilt]");

      const mm = gsap.matchMedia();

      mm.add(DESKTOP_MOTION, () => {
        // Register the plugin before the first scrollTrigger config is read.
        getScrollTrigger();

        const tween = gsap.fromTo(
          drift,
          { y: (index) => DRIFT[index] ?? 0 },
          {
            y: (index) => -(DRIFT[index] ?? 0),
            ease: "none",
            scrollTrigger: {
              trigger: root,
              start: "top bottom",
              end: "bottom top",
              scrub: 0.6,
              invalidateOnRefresh: true,
            },
          },
        );

        const detach: Array<() => void> = [];

        items.forEach((item, index) => {
          const link = item.querySelector<HTMLElement>(
            "[data-about-gallery-link]",
          );
          const tilt = tilts[index];
          if (!link || !tilt) return;

          const onMove = (event: PointerEvent) => {
            const rect = link.getBoundingClientRect();
            const nx = (event.clientX - rect.left) / rect.width - 0.5;
            const ny = (event.clientY - rect.top) / rect.height - 0.5;

            gsap.to(tilt, {
              rotateY: nx * 6,
              rotateX: -ny * 6,
              duration: 0.45,
              ease: "power2.out",
              overwrite: "auto",
            });
          };

          const reset = () => {
            gsap.to(tilt, {
              rotateX: 0,
              rotateY: 0,
              duration: 0.6,
              ease: "power3.out",
              overwrite: "auto",
            });
          };

          link.addEventListener("pointermove", onMove);
          link.addEventListener("pointerleave", reset);
          detach.push(() => {
            link.removeEventListener("pointermove", onMove);
            link.removeEventListener("pointerleave", reset);
          });
        });

        return () => {
          tween.scrollTrigger?.kill();
          tween.kill();
          detach.forEach((fn) => fn());
        };
      });

      mm.add("(prefers-reduced-motion: reduce)", () => {
        gsap.set(drift, { y: 0 });
        gsap.set(tilts, { rotateX: 0, rotateY: 0 });
      });

      return () => mm.revert();
    },
    { scope },
  );

  return (
    <div ref={scope} data-about-gallery-motion>
      {children}
    </div>
  );
}
