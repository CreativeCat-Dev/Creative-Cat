"use client";

import gsap from "gsap";
import { useGSAP } from "@gsap/react";
import {
  useEffect,
  useRef,
  type Dispatch,
  type RefObject,
  type SetStateAction,
} from "react";
import { getScrollTrigger, scheduleRefresh } from "@/lib/scroll-trigger";
import { PROCESS_STAGES } from "./service-process.data";

/**
 * DEL-SVC-A4.1 — section-local Creative Thread motion.
 *
 * One ScrollTrigger owns the scrubbed thread progression. It maps the section's
 * 0→1 progress to the five stage states and writes the coral path's
 * `stroke-dashoffset` directly; no React state is written per frame. Panel and
 * illustration entrances are two separate, overwrite-protected GSAP tweens that
 * run only when the derived stage changes, so rapid selection cannot leave a
 * stale panel or overlap timelines.
 *
 * Interaction ownership: a manual selection keeps the chosen stage and thread
 * position until the scroll position crosses a *different* stage boundary. A
 * tiny scroll inside the same stage never overwrites the choice; crossing into
 * another stage releases manual control back to scroll. Reduced motion removes
 * the ScrollTrigger entirely, keeps the thread complete and applies stage
 * changes immediately.
 */

const STAGE_COUNT = PROCESS_STAGES.length;
const LAST_INDEX = STAGE_COUNT - 1;

declare global {
  interface Window {
    __serviceProcess?: {
      stage: () => number;
      progress: () => number;
      triggers: () => number;
      total: () => number;
      select: (index: number) => void;
    };
  }
}

type ServiceProcessMotionArgs = {
  rootRef: RefObject<HTMLDivElement | null>;
  threadRef: RefObject<HTMLDivElement | null>;
  activePathRef: RefObject<SVGPathElement | null>;
  tablistRef: RefObject<HTMLDivElement | null>;
  stageRef: RefObject<HTMLDivElement | null>;
  visualRef: RefObject<HTMLDivElement | null>;
  activeIndex: number;
  setActiveIndex: Dispatch<SetStateAction<number>>;
};

export function useServiceProcessMotion({
  rootRef,
  threadRef,
  activePathRef,
  tablistRef,
  stageRef,
  visualRef,
  activeIndex,
  setActiveIndex,
}: ServiceProcessMotionArgs) {
  const activeIndexRef = useRef(activeIndex);
  const scrollIndexRef = useRef(0);
  const manualRef = useRef<{ index: number; scrollIndex: number } | null>(null);
  const reducedRef = useRef(false);
  const prevIndexRef = useRef(activeIndex);
  const firstPanelRef = useRef(true);

  useEffect(() => {
    activeIndexRef.current = activeIndex;
  }, [activeIndex]);

  /* ---------------------------------------------- stage text + illustration */

  useGSAP(
    () => {
      const stage = stageRef.current;
      const visual = visualRef.current;
      if (!stage || !visual) return;

      if (firstPanelRef.current) {
        firstPanelRef.current = false;
        prevIndexRef.current = activeIndex;
        return;
      }

      const previous = prevIndexRef.current;
      if (previous === activeIndex) return;
      const direction = activeIndex > previous ? 1 : -1;
      prevIndexRef.current = activeIndex;

      const panel = stage.querySelector<HTMLElement>(
        '[data-proc-panel][data-active="true"]',
      );
      const art = visual.querySelector<HTMLElement>(
        '[data-proc-art][data-active="true"]',
      );

      if (reducedRef.current) {
        gsap.set([panel, art].filter(Boolean), {
          clearProps: "opacity,visibility,transform",
        });
        return;
      }

      // Two owners, two tweens: text and illustration never fight over one
      // element, and `overwrite` makes the newest selection win.
      if (panel) {
        gsap.fromTo(
          panel,
          { y: direction * 18, autoAlpha: 0 },
          {
            y: 0,
            autoAlpha: 1,
            duration: 0.38,
            ease: "power3.out",
            overwrite: true,
          },
        );
      }

      if (art) {
        gsap.fromTo(
          art,
          { y: direction * 12, autoAlpha: 0, scale: 0.985 },
          {
            y: 0,
            autoAlpha: 1,
            scale: 1,
            duration: 0.42,
            ease: "power3.out",
            overwrite: true,
          },
        );
      }
    },
    { dependencies: [activeIndex], scope: rootRef },
  );

  /* ------------------------------------------------ scroll + interaction */

  useGSAP(
    () => {
      const root = rootRef.current;
      const thread = threadRef.current;
      const activePath = activePathRef.current;
      const tablist = tablistRef.current;
      if (!root || !thread || !activePath || !tablist) return;

      const ScrollTrigger = getScrollTrigger();
      const mm = gsap.matchMedia();
      const reducedQuery = window.matchMedia("(prefers-reduced-motion: reduce)");
      reducedRef.current = reducedQuery.matches;

      const onReducedChange = () => {
        reducedRef.current = reducedQuery.matches;
      };
      reducedQuery.addEventListener("change", onReducedChange);

      const tabs = Array.from(
        tablist.querySelectorAll<HTMLButtonElement>("[data-proc-tab]"),
      );

      const applyActive = (index: number) => {
        if (index === activeIndexRef.current) return;
        activeIndexRef.current = index;
        setActiveIndex(index);
      };

      const lineTarget = (index: number) => 1 - index / LAST_INDEX;
      const lineState = { value: 1 };
      let lineTween: gsap.core.Tween | null = null;

      const applyLine = () => {
        activePath.style.strokeDashoffset = String(lineState.value);
      };

      const stopLineTween = () => {
        lineTween?.kill();
        lineTween = null;
      };

      /*
       * GSAP's CSS end-value rounding is fine for whole-pixel properties but
       * would quantise the thread into 0/1. ScrollTrigger still owns the
       * progression; the value is written to the SVG style directly, and manual
       * selection animates a proxy object with GSAP and applies each frame.
       */
      const setLine = (offset: number, animate: boolean) => {
        if (reducedRef.current) {
          stopLineTween();
          lineState.value = 0;
          applyLine();
          return;
        }

        if (animate) {
          stopLineTween();
          lineTween = gsap.to(lineState, {
            value: offset,
            duration: 0.45,
            ease: "power3.out",
            overwrite: true,
            onUpdate: applyLine,
            onComplete: () => {
              lineTween = null;
            },
          });
        } else {
          stopLineTween();
          lineState.value = offset;
          applyLine();
        }
      };

      const commitManual = (index: number) => {
        manualRef.current = { index, scrollIndex: scrollIndexRef.current };
        applyActive(index);
        setLine(lineTarget(index), true);
      };

      const syncFromProgress = (progress: number) => {
        const nextIndex = Math.min(
          LAST_INDEX,
          Math.max(0, Math.round(progress * LAST_INDEX)),
        );
        scrollIndexRef.current = nextIndex;

        const manual = manualRef.current;
        if (manual && nextIndex !== manual.scrollIndex) {
          manualRef.current = null;
        }

        if (manualRef.current) return;

        setLine(1 - progress, false);
        applyActive(nextIndex);
      };

      const onTabClick = (event: MouseEvent) => {
        const target = event.target;
        if (!(target instanceof Element)) return;
        const tab = target.closest<HTMLButtonElement>("[data-proc-tab]");
        if (!tab) return;
        const index = Number(tab.dataset.procIndex);
        if (Number.isInteger(index) && index >= 0 && index < STAGE_COUNT) {
          commitManual(index);
        }
      };

      const onTabKeyDown = (event: KeyboardEvent) => {
        const target = event.target;
        if (!(target instanceof Element)) return;
        const tab = target.closest<HTMLButtonElement>("[data-proc-tab]");
        if (!tab) return;
        const index = Number(tab.dataset.procIndex);
        let next = -1;

        if (event.key === "ArrowRight" || event.key === "ArrowDown") {
          next = Math.min(LAST_INDEX, index + 1);
        } else if (event.key === "ArrowLeft" || event.key === "ArrowUp") {
          next = Math.max(0, index - 1);
        } else if (event.key === "Home") {
          next = 0;
        } else if (event.key === "End") {
          next = LAST_INDEX;
        } else if (event.key === " " || event.key === "Enter") {
          event.preventDefault();
          commitManual(index);
          return;
        } else {
          return;
        }

        event.preventDefault();
        tabs[next]?.focus();
        commitManual(next);
      };

      tablist.addEventListener("click", onTabClick);
      tablist.addEventListener("keydown", onTabKeyDown);

      // Reduced motion: complete thread, no scroll trigger, immediate changes.
      mm.add("(min-width: 768px) and (prefers-reduced-motion: reduce)", () => {
        setLine(0, false);
        return () => {
          stopLineTween();
        };
      });

      // The one authoritative scroll progression for the section.
      mm.add(
        "(min-width: 768px) and (prefers-reduced-motion: no-preference)",
        () => {
          const trigger = ScrollTrigger.create({
            trigger: root,
            start: "top 55%",
            end: "bottom 45%",
            scrub: 0.5,
            onRefresh: (self) => syncFromProgress(self.progress),
            onUpdate: (self) => syncFromProgress(self.progress),
          });

          // Initialise immediately, including a restored scroll position.
          syncFromProgress(trigger.progress);

          return () => {
            trigger.kill();
            stopLineTween();
          };
        },
      );

      document.fonts?.ready.then(() => scheduleRefresh()).catch(() => {});

      if (process.env.NODE_ENV !== "production") {
        window.__serviceProcess = {
          stage: () => activeIndexRef.current,
          progress: () => {
            const trigger = ScrollTrigger.getAll().find(
              (item) => item.trigger === root,
            );
            return trigger ? +trigger.progress.toFixed(3) : 0;
          },
          triggers: () =>
            ScrollTrigger.getAll().filter((trigger) => {
              const element = trigger.trigger;
              return element instanceof Element && root.contains(element);
            }).length,
          total: () => ScrollTrigger.getAll().length,
          select: (index: number) => {
            if (!Number.isInteger(index) || index < 0 || index >= STAGE_COUNT) {
              return;
            }
            commitManual(index);
          },
        };
      }

      return () => {
        reducedQuery.removeEventListener("change", onReducedChange);
        tablist.removeEventListener("click", onTabClick);
        tablist.removeEventListener("keydown", onTabKeyDown);
        stopLineTween();
        mm.revert();
        if (process.env.NODE_ENV !== "production") {
          delete window.__serviceProcess;
        }
      };
    },
    { scope: rootRef },
  );
}
