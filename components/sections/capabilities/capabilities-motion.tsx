"use client";

import gsap from "gsap";
import { useGSAP } from "@gsap/react";
import type { RefObject } from "react";
import { getScrollTrigger, scheduleRefresh } from "@/lib/scroll-trigger";

/**
 * DEL-03 — section entrance and enhanced-mode promotion.
 *
 * The entrance is one ScrollTrigger timeline: the introduction reveals first,
 * then the six cards rise 48px in a 100ms stagger. `once` keeps the section
 * from replaying on the way back up. The entrance transform lives on the grid
 * item (`[data-cap-card]`); the flip owns `rotationY` on
 * `[data-cap-rotator]`, so the two systems never write the same transform.
 *
 * `data-cap-enhanced` is the only switch between the static, no-JS/reduced
 * presentation and the 3D cards. It is set only while motion is allowed; the
 * CSS therefore keeps every service description and capability readable when
 * the 3D layer is unavailable.
 */
export function useCapabilitiesMotion(rootRef: RefObject<HTMLElement | null>) {
  useGSAP(
    () => {
      const root = rootRef.current;
      if (!root) return;

      getScrollTrigger();

      const introItems = () =>
        [
          root.querySelector<HTMLElement>("[data-cap-eyebrow]"),
          root.querySelector<HTMLElement>("[data-cap-title]"),
          root.querySelector<HTMLElement>("[data-cap-support]"),
        ].filter((element): element is HTMLElement => element !== null);

      const mm = gsap.matchMedia();

      mm.add("(prefers-reduced-motion: no-preference)", () => {
        root.dataset.capEnhanced = "true";
        root.dataset.capMotion = "on";

        const intro = introItems();
        const cards = gsap.utils.toArray<HTMLElement>("[data-cap-card]", root);

        const timeline = gsap.timeline({
          scrollTrigger: {
            trigger: root,
            start: "top 80%",
            once: true,
          },
        });

        // The entrance stages the semantic content with opacity only. The
        // heading, support copy and every service control stay in the
        // accessibility tree and the Tab order before the section is revealed;
        // `visibility: hidden` (autoAlpha) removed them until a manual scroll.
        timeline
          .from(intro, {
            y: 24,
            opacity: 0,
            duration: 0.6,
            stagger: 0.08,
            ease: "power3.out",
          })
          .from(
            cards,
            {
              y: 48,
              opacity: 0,
              duration: 0.7,
              stagger: 0.1,
              ease: "power3.out",
            },
            "-=0.18",
          );

        // A keyboard visitor can reach a service control before the scroll
        // entrance has run. Focusing it completes the entrance immediately
        // instead of leaving focus on an invisible control.
        const completeEntrance = () => {
          if (timeline.progress() < 1) timeline.progress(1);
        };
        root.addEventListener("focusin", completeEntrance);

        // The enhanced layout is shorter than the static fallback. Measure the
        // new height after the attribute has painted.
        requestAnimationFrame(() => scheduleRefresh());
        document.fonts?.ready.then(() => scheduleRefresh()).catch(() => {});

        return () => {
          root.removeEventListener("focusin", completeEntrance);
          timeline.scrollTrigger?.kill();
          timeline.kill();
          gsap.set([...intro, ...cards], {
            clearProps: "opacity,visibility,transform",
          });
          delete root.dataset.capEnhanced;
          delete root.dataset.capMotion;
          scheduleRefresh();
        };
      });

      mm.add("(prefers-reduced-motion: reduce)", () => {
        delete root.dataset.capEnhanced;
        root.dataset.capMotion = "off";

        gsap.set(
          [...introItems(), ...gsap.utils.toArray<HTMLElement>("[data-cap-card]", root)],
          { clearProps: "opacity,visibility,transform" },
        );

        return () => {
          delete root.dataset.capMotion;
        };
      });

      return () => mm.revert();
    },
    { scope: rootRef },
  );
}
