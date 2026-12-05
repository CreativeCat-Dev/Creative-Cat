"use client";

import gsap from "gsap";
import { useGSAP } from "@gsap/react";
import type { RefObject } from "react";
import { getScrollTrigger } from "@/lib/scroll-trigger";

/**
 * DEL-STUDIO-B.1 — one section-local ScrollTrigger and one scrubbed composition
 * timeline.
 *
 * The owner's corrected order is Sculpture -> Typography -> Cards -> Expansion.
 * The timeline therefore holds an empty introductory composition open long enough
 * to read the sculpture, reveals the headings next, holds the complete
 * sculpture-and-type composition, and only then brings the five cards in as a
 * central stack before reusing the existing horizontal expansion.
 *
 * The final CSS grid is the layout source of truth. The timeline never changes
 * layout widths: it only transforms the five cards from hidden into the tight
 * central stack, then spreads them to their measured grid positions. Reverse
 * scrolling reverses every tween because the whole composition is one scrubbed
 * timeline, and the sculpture's own clock is never seeked.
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

        const stackScale = 0.94;
        const arrivalLift = 30;

        // The tight central stack keeps the existing stacked appearance and the
        // measured 15.7px spread; only its arrival timing is new.
        // The sculpture-only and sculpture-plus-type phases must show no cards.
        // They wait just below the stack, fully transparent, so the arrival is
        // restrained opacity plus a short vertical settle.
        //
        // Opacity only: `visibility: hidden` (autoAlpha) removed the five
        // headings and descriptions from the accessibility tree before the
        // reveal. The cards keep their entrance geometry; the cards layer
        // withdraws pointer events while they are transparent so the sculpture
        // stays interactive during the opening phases.
        const hiddenState = () => ({
          x: (index: number) => stackX(index) + (index - 2) * 4,
          y: (index: number) => (index - 2) * 3 + arrivalLift,
          rotate: (index: number) => (index - 2) * 0.8,
          scale: stackScale,
          opacity: 0,
          transformOrigin: "50% 50%",
        });

        const setCardsInteractive = (interactive: boolean) => {
          const value = interactive ? "true" : "false";
          if (cardsLayer.dataset.studioInteractive !== value) {
            cardsLayer.dataset.studioInteractive = value;
          }
        };
        setCardsInteractive(false);

        // Apply the full opening state before the timeline is created. A
        // staggered fromTo alone can leave later cards at their final grid
        // position until their segment begins.
        gsap.set(cards, hiddenState());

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
              setCardsInteractive(self.progress >= 0.4);
            },
          },
        });

        const resetStack = () => {
          if ((timeline.scrollTrigger?.progress ?? 0) < 0.01) {
            gsap.set(cards, hiddenState());
            setCardsInteractive(false);
            if (words.length) {
              gsap.set(words, { opacity: 0, yPercent: 14 });
            }
            if (sculpture) {
              gsap.set(sculpture, { yPercent: 2.6, scale: 0.97 });
            }
          }
        };
        ScrollTrigger.addEventListener("refreshInit", resetStack);

        // Phase 1 (0–0.15): sculpture introduction. Type stays unrevealed and
        // all five cards stay hidden. The sculpture's own ticker keeps moving.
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

        // Phase 2 (0.15–0.30): reveal We are / Creative Cat at their fixed
        // positions. Only opacity and a small settle change; geometry is
        // untouched. Cards remain transparent.
        if (words.length) {
          gsap.set(words, { opacity: 0, yPercent: 14 });
          timeline.to(
            words,
            {
              opacity: 1,
              yPercent: 0,
              duration: 0.15,
              ease: "power2.out",
              stagger: 0.03,
            },
            0.15,
          );
        }

        // Phase 3 (0.30–0.40) is a deliberate hold: the complete typography and
        // animated sculpture with no cards. The gap before the next tween keeps
        // that reading window.

        // Phase 4 (0.40–0.50): the five cards arrive into their existing central
        // stacked arrangement with restrained opacity and vertical movement.
        // The per-card duration and stagger end before 0.50 so the expansion
        // still begins on the phase boundary.
        timeline.to(
          cards,
          {
            x: (index) => stackX(index) + (index - 2) * 4,
            y: (index) => (index - 2) * 3,
            rotate: (index) => (index - 2) * 0.8,
            scale: stackScale,
            opacity: 1,
            duration: 0.085,
            stagger: 0.003,
            ease: "power2.out",
          },
          0.4,
        );

        // Phase 5 (0.50–0.82): reuse the completed horizontal expansion. Only
        // the duration is retimed so the final card lands on the 0.82 boundary;
        // the transform targets, stagger and easing character are unchanged.
        timeline.to(
          cards,
          {
            x: 0,
            y: 0,
            rotate: 0,
            scale: 1,
            opacity: 1,
            duration: 0.28,
            stagger: 0.01,
            ease: "power1.inOut",
          },
          0.5,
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
          delete cardsLayer.dataset.studioInteractive;
          gsap.set(cards, { clearProps: "transform,opacity,visibility" });
          if (words.length) {
            gsap.set(words, {
              clearProps: "transform,opacity,visibility",
            });
          }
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
