"use client";

import gsap from "gsap";
import { useGSAP } from "@gsap/react";
import { useRef, type ReactNode } from "react";
import { getScrollTrigger, scheduleRefresh } from "@/lib/scroll-trigger";

/**
 * DEL-SVC-A4.2 — one scoped entrance timeline for Expertise in Action.
 *
 * The section is static-first: nothing is hidden by CSS, so the complete
 * composition exists before hydration, without JavaScript and under reduced
 * motion. The timeline only adds an arrival:
 *
 * - the eyebrow, heading and supporting line rise and fade in;
 * - each artwork frame wipes open from its own direction;
 * - the artwork inside settles from a restrained 1.055 scale;
 * - each caption group follows with a short stagger;
 * - the closing link arrives last.
 *
 * One ScrollTrigger with `once`, no pin, no scrub, no second Lenis instance and
 * no continuous loop. If the section is already inside the trigger zone at
 * mount (a restored scroll position or a direct anchor), the timeline is not
 * created at all rather than rewinding visible content, and any focus landing
 * inside the section completes the timeline immediately so a keyboard visitor
 * can never reach a hidden link.
 *
 * Transform ownership is split so hover and entrance never fight: GSAP settles
 * `[data-proof-settle]`, while CSS owns the `[data-proof-image]` hover scale and
 * the stationary frame. No target is written by two systems.
 */

type ProofDirection = "left" | "right" | "bottom";

const ENTER_FROM: Record<ProofDirection, string> = {
  left: "inset(0% 100% 0% 0%)",
  right: "inset(0% 0% 0% 100%)",
  bottom: "inset(100% 0% 0% 0%)",
};

const TRIGGER_START = 0.84;

declare global {
  interface Window {
    __serviceProof?: {
      triggers: () => number;
      total: () => number;
      clip: (slug: string) => string | null;
    };
  }
}

export function ServiceProofMotion({ children }: { children: ReactNode }) {
  const scope = useRef<HTMLDivElement>(null);

  useGSAP(
    () => {
      const root = scope.current;
      if (!root) return;

      const ScrollTrigger = getScrollTrigger();
      const grid = root.querySelector<HTMLElement>("[data-proof-grid]");
      const items = Array.from(
        root.querySelectorAll<HTMLElement>("[data-proof-item]"),
      );
      const frames = items
        .map((item) => item.querySelector<HTMLElement>("[data-proof-frame]"))
        .filter((frame): frame is HTMLElement => Boolean(frame));
      const settles = items
        .map((item) => item.querySelector<HTMLElement>("[data-proof-settle]"))
        .filter((settle): settle is HTMLElement => Boolean(settle));
      const metas = Array.from(
        root.querySelectorAll<HTMLElement>("[data-proof-meta]"),
      );
      const text = Array.from(
        root.querySelectorAll<HTMLElement>("[data-proof-reveal]"),
      );
      const cta = root.querySelector<HTMLElement>("[data-proof-cta]");

      if (!grid || frames.length === 0) return;

      const mm = gsap.matchMedia();

      mm.add("(prefers-reduced-motion: no-preference)", () => {
        // Never rewind a section the visitor can already see.
        if (
          root.getBoundingClientRect().top <
          window.innerHeight * TRIGGER_START
        ) {
          return;
        }

        const clear = () => {
          gsap.set([...frames, ...settles, ...metas, ...text, cta].filter(Boolean), {
            clearProps:
              "clipPath,transform,opacity,visibility,scale,translate",
          });
        };

        const timeline = gsap.timeline({
          defaults: { ease: "power3.out" },
          scrollTrigger: {
            trigger: root,
            start: `top ${Math.round(TRIGGER_START * 100)}%`,
            once: true,
          },
          onComplete: clear,
        });

        timeline.from(
          text,
          { y: 24, opacity: 0, duration: 0.58, stagger: 0.07 },
          0,
        );

        frames.forEach((frame, index) => {
          const direction =
            (items[index]?.dataset.proofDirection as ProofDirection) ??
            "bottom";
          timeline.fromTo(
            frame,
            { clipPath: ENTER_FROM[direction] ?? ENTER_FROM.bottom },
            {
              clipPath: "inset(0% 0% 0% 0%)",
              duration: 0.88,
              ease: "power4.inOut",
            },
            0.08 + index * 0.08,
          );
        });

        settles.forEach((settle, index) => {
          timeline.fromTo(
            settle,
            { scale: 1.055 },
            { scale: 1, duration: 0.95, ease: "power3.out" },
            0.1 + index * 0.08,
          );
        });

        timeline.from(
          metas,
          { y: 22, opacity: 0, duration: 0.55, stagger: 0.08 },
          0.36,
        );

        if (cta) {
          timeline.from(
            cta,
            { y: 18, opacity: 0, duration: 0.5 },
            0.54,
          );
        }

        // A keyboard visitor can reach the section before its trigger fires.
        const revealNow = () => timeline.progress(1);
        root.addEventListener("focusin", revealNow);

        return () => {
          root.removeEventListener("focusin", revealNow);
          timeline.scrollTrigger?.kill();
          timeline.kill();
          clear();
          scheduleRefresh();
        };
      });

      document.fonts?.ready.then(() => scheduleRefresh()).catch(() => {});

      if (process.env.NODE_ENV !== "production") {
        window.__serviceProof = {
          triggers: () =>
            ScrollTrigger.getAll().filter((trigger) => {
              const element = trigger.trigger;
              return element instanceof Element && root.contains(element);
            }).length,
          total: () => ScrollTrigger.getAll().length,
          clip: (slug: string) => {
            const frame = root.querySelector<HTMLElement>(
              `[data-proof-slug="${slug}"] [data-proof-frame]`,
            );
            return frame ? getComputedStyle(frame).clipPath : null;
          },
        };
      }

      return () => {
        mm.revert();
        if (process.env.NODE_ENV !== "production") {
          delete window.__serviceProof;
        }
      };
    },
    { scope },
  );

  return (
    <div ref={scope} data-proof-motion>
      {children}
    </div>
  );
}
