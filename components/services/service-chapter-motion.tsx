"use client";

import gsap from "gsap";
import { useGSAP } from "@gsap/react";
import { useRef, type ReactNode } from "react";
import { getScrollTrigger, scheduleRefresh } from "@/lib/scroll-trigger";

/**
 * DEL-SVC-A2/A3 — scoped chapter entrance and artwork feedback.
 *
 * Three layers own three different properties, so nothing overwrites anything:
 *
 * 1. `[data-svc-chapter-frame]` — GSAP clip-path reveal, direction follows the
 *    artwork side.
 * 2. `[data-svc-chapter-media]` — CSS-only pointer tilt and 1.035 hover scale,
 *    driven by custom properties (no React state, no per-frame work here).
 * 3. `img` — GSAP settles the initial 1.06 scale to 1 and clears itself.
 *
 * One timeline per chapter, one ScrollTrigger with `once`, no pin, no scrub, no
 * second ticker. Chapters already inside the trigger zone at mount are left
 * alone instead of being rewound after paint, and any focus inside a chapter
 * completes its timeline so keyboard users never land on hidden content.
 *
 * The staged elements animate opacity, not `visibility`: a keyboard visitor can
 * still focus the chapter link and capability buttons before the reveal fires,
 * and that `focusin` completes the timeline immediately. Hiding focusable
 * content with `visibility: hidden` would make below-fold chapters unreachable
 * by Tab.
 */

type ServiceChapterMotionProps = {
  artwork: "left" | "right";
  children: ReactNode;
};

const TRIGGER_START = 0.86;

export function ServiceChapterMotion({
  artwork,
  children,
}: ServiceChapterMotionProps) {
  const scope = useRef<HTMLDivElement>(null);

  useGSAP(
    () => {
      const root = scope.current;
      if (!root) return;

      getScrollTrigger();

      const section = root.querySelector<HTMLElement>("[data-svc-chapter]");
      const frame = root.querySelector<HTMLElement>("[data-svc-chapter-frame]");
      const image = root.querySelector<HTMLElement>(
        "[data-svc-chapter-media] img",
      );
      if (!section) return;

      // Compact subsections have no artwork layer (DEL-SVC-A5). Their copy still
      // enters with the same scoped timeline; only the clip-path/scale stage is
      // omitted.
      const artworkNodes = frame && image ? [frame, image] : [];

      const mm = gsap.matchMedia();

      mm.add("(prefers-reduced-motion: no-preference)", () => {
        // Never rewind a chapter the visitor can already see.
        if (
          section.getBoundingClientRect().top <
          window.innerHeight * TRIGGER_START
        ) {
          return;
        }

        const q = gsap.utils.selector(root);
        const capItems = q("[data-svc-cap-item]");
        const hidden = [
          ...q("[data-svc-chapter-head]"),
          ...q("[data-svc-chapter-title]"),
          ...q("[data-svc-chapter-intro]"),
          ...capItems,
          ...q("[data-svc-chapter-link]"),
        ];

        const timeline = gsap.timeline({
          defaults: { ease: "power3.out" },
          scrollTrigger: {
            trigger: section,
            start: "top 86%",
            once: true,
          },
          onComplete: () => {
            // Leave no clip, transform or inline opacity behind once the
            // chapter is fully revealed.
            gsap.set([...artworkNodes, ...hidden], {
              clearProps: "clipPath,opacity,visibility,transform",
            });
          },
        });

        if (frame && image) {
          timeline
            .fromTo(
              frame,
              {
                clipPath:
                  artwork === "left"
                    ? "inset(0% 100% 0% 0%)"
                    : "inset(0% 0% 0% 100%)",
              },
              {
                clipPath: "inset(0% 0% 0% 0%)",
                duration: 1,
                ease: "power4.inOut",
              },
              0,
            )
            .fromTo(image, { scale: 1.06 }, { scale: 1, duration: 1.05 }, 0.05);
        }

        timeline
          .from(
            q("[data-svc-chapter-head]"),
            { y: 20, opacity: 0, duration: 0.55 },
            0.08,
          )
          .from(
            q("[data-svc-chapter-title]"),
            { y: 26, opacity: 0, duration: 0.72 },
            0.14,
          )
          .from(
            q("[data-svc-chapter-intro]"),
            { y: 22, opacity: 0, duration: 0.66 },
            0.22,
          )
          .from(
            q("[data-svc-chapter-link]"),
            { y: 20, opacity: 0, duration: 0.55 },
            0.36,
          );

        // The Mobile chapter has no published capabilities; do not hand GSAP an
        // empty target list (it would warn "target not found").
        if (capItems.length > 0) {
          timeline.from(
            capItems,
            { y: 24, opacity: 0, duration: 0.55, stagger: 0.055 },
            0.3,
          );
        }

        // A keyboard visitor can reach a chapter before its trigger fires.
        const revealNow = () => timeline.progress(1);
        section.addEventListener("focusin", revealNow);

        return () => {
          section.removeEventListener("focusin", revealNow);
          timeline.scrollTrigger?.kill();
          timeline.kill();
          gsap.set([...artworkNodes, ...hidden], {
            clearProps: "clipPath,opacity,visibility,transform",
          });
          scheduleRefresh();
        };
      });

      mm.add("(prefers-reduced-motion: reduce)", () => {
        if (artworkNodes.length > 0) {
          gsap.set(artworkNodes, { clearProps: "clipPath,transform" });
        }
      });

      // Pointer response is separate from the entrance and only exists where a
      // fine pointer can actually hover.
      const figure = root.querySelector<HTMLElement>(
        "[data-svc-chapter-figure]",
      );
      const media = root.querySelector<HTMLElement>("[data-svc-chapter-media]");
      const hoverQuery = window.matchMedia(
        "(hover: hover) and (pointer: fine)",
      );
      let detachPointer: (() => void) | null = null;

      const attachPointer = () => {
        if (!figure || !media || detachPointer) return;

        const reset = () => {
          media.style.setProperty("--svc-tilt-x", "0deg");
          media.style.setProperty("--svc-tilt-y", "0deg");
        };

        const onMove = (event: PointerEvent) => {
          const box = figure.getBoundingClientRect();
          if (box.width === 0 || box.height === 0) return;
          const x = ((event.clientX - box.left) / box.width) * 2 - 1;
          const y = ((event.clientY - box.top) / box.height) * 2 - 1;
          media.style.setProperty(
            "--svc-tilt-x",
            `${(-y * 2.4).toFixed(2)}deg`,
          );
          media.style.setProperty("--svc-tilt-y", `${(x * 2.4).toFixed(2)}deg`);
        };

        figure.addEventListener("pointermove", onMove, { passive: true });
        figure.addEventListener("pointerleave", reset, { passive: true });
        detachPointer = () => {
          figure.removeEventListener("pointermove", onMove);
          figure.removeEventListener("pointerleave", reset);
          reset();
          detachPointer = null;
        };
      };

      if (hoverQuery.matches) attachPointer();
      const syncPointer = () => {
        if (hoverQuery.matches) attachPointer();
        else detachPointer?.();
      };
      hoverQuery.addEventListener("change", syncPointer);

      document.fonts?.ready.then(() => scheduleRefresh()).catch(() => {});

      return () => {
        detachPointer?.();
        hoverQuery.removeEventListener("change", syncPointer);
        mm.revert();
      };
    },
    { scope },
  );

  return (
    <div ref={scope} data-svc-chapter-motion>
      {children}
    </div>
  );
}
