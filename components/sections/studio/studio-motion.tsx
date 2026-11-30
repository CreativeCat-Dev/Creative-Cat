"use client";

import gsap from "gsap";
import { useGSAP } from "@gsap/react";
import type { RefObject } from "react";
import { getScrollTrigger } from "@/lib/scroll-trigger";

/**
 * DEL-STUDIO-B — one section-local ScrollTrigger and one scrubbed composition
 * timeline.
 *
 * The final CSS grid is the layout source of truth. The timeline never changes
 * layout widths: it only transforms the five cards from a loose central cluster
 * into a tight stack, then spreads them to their measured grid positions. Type
 * and sculpture settle in the opening phase. Reverse scrolling reverses every
 * tween because the whole composition is one scrubbed timeline.
 *
 * Enhanced mode exists only when motion is allowed, the viewport is a desktop
 * width and height, and the root text size is not enlarged. Otherwise the
 * section stays in natural document flow with all five cards visible. No second
 * ScrollTrigger, pin, Lenis instance or React state per frame is created.
 */

const ENHANCED = {
  motion: "(prefers-reduced-motion: no-preference)",
  desktop: "(min-width: 1024px)",
  tall: "(min-height: 720px)",
} as const;

type StackState = {
  x: number;
  y: number;
  rotate: number;
  scale: number;
  autoAlpha: number;
};

export function useStudioMotion(rootRef: RefObject<HTMLElement | null>) {
  useGSAP(
    () => {
      const root = rootRef.current;
      if (!root) return;

      const ScrollTrigger = getScrollTrigger();
      const mm = gsap.matchMedia();
      let cancelled = false;

      // Natural flow is the default. Only the matching enhanced branch turns
      // the sticky runway on.
      root.dataset.studioMotion = "off";

      mm.add(ENHANCED, (context) => {
        if (
          !context.conditions?.motion ||
          !context.conditions?.desktop ||
          !context.conditions?.tall
        ) {
          return;
        }

        // Enlarged browser text is a documented natural-flow fallback. The
        // section must not force a sticky stage when the composition no longer
        // fits the viewport.
        const rootFont = Number.parseFloat(
          getComputedStyle(document.documentElement).fontSize,
        );
        if (Number.isFinite(rootFont) && rootFont > 20) {
          return;
        }

        const stage = root.querySelector<HTMLElement>("[data-studio-stage]");
        const cardsLayer = root.querySelector<HTMLElement>(
          "[data-studio-cards]",
        );
        const cards = Array.from(
          root.querySelectorAll<HTMLElement>("[data-studio-card]"),
        );
        const words = Array.from(
          root.querySelectorAll<HTMLElement>("[data-studio-word]"),
        );
        const sculpture = root.querySelector<HTMLElement>(
          "[data-studio-sculpture-motion]",
        );

        if (!stage || !cardsLayer || cards.length !== 5) return;

        root.dataset.studioMotion = "on";
        root.dataset.studioProgress = "0";

        // Measure layout positions, not current transform positions, so a
        // ScrollTrigger refresh can never read its own in-flight transform.
        const stackX = (index: number) => {
          const card = cards[index];
          if (!card) return 0;
          return (
            cardsLayer.clientWidth / 2 -
            (card.offsetLeft + card.offsetWidth / 2)
          );
        };

        const loose: StackState = {
          x: 0,
          y: 0,
          rotate: 0,
          scale: 0.94,
          autoAlpha: 1,
        };
        const tight: StackState = {
          x: 0,
          y: 0,
          rotate: 0,
          scale: 0.94,
          autoAlpha: 1,
        };

        const stackState = () => ({
          x: (index: number) => stackX(index) + (index - 2) * 12,
          y: (index: number) => (index - 2) * 6,
          rotate: (index: number) => (index - 2) * 1,
          scale: loose.scale,
          autoAlpha: loose.autoAlpha,
          transformOrigin: "50% 50%",
        });

        // Apply the full opening state before the timeline is created. A
        // staggered fromTo alone can leave later cards at their final grid
        // position until their segment begins.
        gsap.set(cards, stackState());

        const timeline = gsap.timeline({
          defaults: { ease: "none" },
          scrollTrigger: {
            trigger: root,
            start: "top top",
            end: "bottom bottom",
            scrub: 0.55,
            invalidateOnRefresh: true,
            onUpdate: (self) => {
              root.dataset.studioProgress = self.progress.toFixed(4);
            },
          },
        });

        const resetStack = () => {
          if ((timeline.scrollTrigger?.progress ?? 0) < 0.01) {
            gsap.set(cards, stackState());
          }
        };
        ScrollTrigger.addEventListener("refreshInit", resetStack);

        // 0–0.15: establish the typography and sculpture composition.
        if (words.length) {
          gsap.set(words, { yPercent: 14 });
          timeline.to(
            words,
            {
              yPercent: 0,
              duration: 0.15,
              ease: "power2.out",
              stagger: 0.03,
            },
            0,
          );
        }
        if (sculpture) {
          gsap.set(sculpture, { yPercent: 2.6, scale: 0.97 });
          timeline.to(
            sculpture,
            {
              yPercent: 0,
              scale: 1,
              duration: 0.15,
              ease: "power2.out",
            },
            0,
          );
        }

        // 0.02–0.31: a loose central cluster gathers into one stack.
        timeline.to(
          cards,
          {
            x: (index) => stackX(index) + (index - 2) * 4,
            y: (index) => (index - 2) * 3,
            rotate: (index) => (index - 2) * 0.8,
            scale: tight.scale,
            autoAlpha: tight.autoAlpha,
            duration: 0.26,
            stagger: 0.006,
            ease: "power2.out",
          },
          0.02,
        );

        // 0.32–0.82: the stack expands horizontally to the final grid.
        timeline.to(
          cards,
          {
            x: 0,
            y: 0,
            rotate: 0,
            scale: 1,
            autoAlpha: 1,
            duration: 0.46,
            stagger: 0.01,
            ease: "power1.inOut",
          },
          0.32,
        );

        // 0.82–1.00: the complete composition holds for reading while the
        // section finishes its natural sticky release. The dummy tween makes
        // the timeline duration exactly 1, so the scrubbed progress maps
        // directly to the phases above.
        timeline.to(
          { value: 0 },
          { value: 1, duration: 0.18, ease: "none" },
          0.82,
        );

        // Fonts can change the heading's height without changing the card grid;
        // refresh once they settle so the type settle keyframes stay aligned.
        document.fonts?.ready
          .then(() => {
            if (!cancelled) ScrollTrigger.refresh();
          })
          .catch(() => {});

        return () => {
          cancelled = true;
          ScrollTrigger.removeEventListener("refreshInit", resetStack);
          timeline.scrollTrigger?.kill();
          timeline.kill();
          root.dataset.studioMotion = "off";
          delete root.dataset.studioProgress;
          gsap.set(cards, { clearProps: "transform,opacity,visibility" });
          if (words.length) gsap.set(words, { clearProps: "transform" });
          if (sculpture) gsap.set(sculpture, { clearProps: "transform" });
        };
      });

      // Reduced motion is always the natural, fully readable composition.
      mm.add("(prefers-reduced-motion: reduce)", () => {
        root.dataset.studioMotion = "off";
        delete root.dataset.studioProgress;
      });

      return () => {
        cancelled = true;
        mm.revert();
        root.dataset.studioMotion = "off";
        delete root.dataset.studioProgress;
      };
    },
    { scope: rootRef },
  );
}
