"use client";

import Image from "next/image";
import { useId, useRef, useState } from "react";
import gsap from "gsap";
import { useGSAP } from "@gsap/react";
import { scheduleRefresh } from "@/lib/scroll-trigger";
import { focusRing } from "@/lib/ui";
import type { Capability } from "./capabilities.data";

/**
 * DEL-03 — one independently reversible capability card.
 *
 * DOM ownership (the rotation and the scroll entrance never share an element):
 *
 *   li[data-cap-card]                 scroll entrance target
 *     div[data-cap-perspective]       stable perspective + pointer surface
 *       div[data-cap-rotator]         GSAP rotationY owner
 *         front face / reverse face
 *       button[data-cap-control]      stable keyboard/touch control
 *
 * Hover is only a preview: `expanded` is the explicit state and always wins.
 * When an explicit collapse happens while the pointer is still inside, hover is
 * suppressed until the pointer leaves, so the card cannot immediately re-open.
 * Touch and keyboard use the stable control, which never rotates with the card.
 *
 * Static-first: the server HTML and CSS present the artwork with its complete
 * reverse copy below it. The section only promotes cards to the 3D flip when
 * motion is allowed, and a card whose reverse copy cannot fit its 4:5 face
 * falls back to that natural-flow presentation instead of clipping text.
 */

const FLIP_DURATION = 0.65;
const FLIP_EASE = "power3.inOut";
const FINE_POINTER = "(hover: hover) and (pointer: fine)";
const REDUCED_MOTION = "(prefers-reduced-motion: reduce)";
const CARD_ASPECT = 5 / 4;

type CardState = {
  hovered: boolean;
  suppressHover: boolean;
  expanded: boolean;
  flow: boolean;
  tween: gsap.core.Tween | null;
};

export function CapabilityCard({ capability }: { capability: Capability }) {
  const cardRef = useRef<HTMLLIElement>(null);
  const perspectiveRef = useRef<HTMLDivElement>(null);
  const rotatorRef = useRef<HTMLDivElement>(null);
  const backRef = useRef<HTMLDivElement>(null);
  const buttonRef = useRef<HTMLButtonElement>(null);
  const [isExpanded, setIsExpanded] = useState(false);
  const stateRef = useRef<CardState>({
    hovered: false,
    suppressHover: false,
    expanded: false,
    flow: false,
    tween: null,
  });
  const backId = useId();

  useGSAP(
    () => {
      const card = cardRef.current;
      const perspective = perspectiveRef.current;
      const rotator = rotatorRef.current;
      const back = backRef.current;
      const button = buttonRef.current;
      if (!card || !perspective || !rotator || !back || !button) return;

      const front = card.querySelector<HTMLElement>('[data-cap-face="front"]');
      const frontTitle = card.querySelector<HTMLElement>("[data-cap-front-title]");

      const section = card.closest<HTMLElement>("[data-capabilities]");
      const motionQuery = window.matchMedia(REDUCED_MOTION);
      const pointerQuery = window.matchMedia(FINE_POINTER);
      const state = stateRef.current;

      let frame = 0;
      let pointerAttached = false;

      const isEnhanced = () =>
        section?.dataset.capEnhanced === "true" && !motionQuery.matches;

      const effectiveOpen = () =>
        state.expanded || (state.hovered && !state.suppressHover);

      const setButtonState = (open: boolean) => {
        button.setAttribute("aria-expanded", String(open));
        button.setAttribute(
          "aria-label",
          `${open ? "Hide" : "Show"} ${capability.title} details`,
        );
      };

      const apply = (open: boolean, immediate = false) => {
        if (!isEnhanced() || state.flow) {
          state.tween?.kill();
          state.tween = null;
          gsap.set(rotator, { rotationY: 0 });
          setButtonState(false);
          return;
        }

        state.tween?.kill();
        if (immediate) {
          gsap.set(rotator, { rotationY: open ? 180 : 0 });
          state.tween = null;
        } else {
          state.tween = gsap.to(rotator, {
            rotationY: open ? 180 : 0,
            duration: FLIP_DURATION,
            ease: FLIP_EASE,
            overwrite: true,
          });
        }
        setButtonState(open);
      };

      const commit = (next: boolean) => {
        state.expanded = next;
        setIsExpanded(next);
        if (next) state.suppressHover = false;
        else if (state.hovered) state.suppressHover = true;
        apply(effectiveOpen());
      };

      const toggle = () => commit(!effectiveOpen());

      const onEnter = (event: PointerEvent) => {
        if (event.pointerType === "touch") return;
        state.hovered = true;
        if (!state.suppressHover) apply(true);
      };

      const onLeave = () => {
        state.hovered = false;
        state.suppressHover = false;
        apply(state.expanded);
      };

      const syncPointer = () => {
        const shouldAttach = pointerQuery.matches && !motionQuery.matches;
        if (shouldAttach && !pointerAttached) {
          perspective.addEventListener("pointerenter", onEnter);
          perspective.addEventListener("pointerleave", onLeave);
          perspective.addEventListener("pointercancel", onLeave);
          pointerAttached = true;
        } else if (!shouldAttach && pointerAttached) {
          perspective.removeEventListener("pointerenter", onEnter);
          perspective.removeEventListener("pointerleave", onLeave);
          perspective.removeEventListener("pointercancel", onLeave);
          pointerAttached = false;
        }
        if (!shouldAttach) {
          state.hovered = false;
          state.suppressHover = false;
        }
      };

      /**
       * The 4:5 box is the measured limit. Comparing against the box rather
       * than the current rotator height keeps the decision stable when the
       * card is already in natural flow.
       */
      const measure = () => {
        frame = 0;

        if (!isEnhanced()) {
          if (state.flow) {
            state.flow = false;
            card.removeAttribute("data-cap-flow");
            scheduleRefresh();
          }
          return;
        }

        const limit = rotator.clientWidth * CARD_ASPECT;
        const frontOverflow =
          front !== null &&
          frontTitle !== null &&
          frontTitle.offsetTop + frontTitle.offsetHeight + 18 > front.clientHeight;
        const overflow = back.scrollHeight > limit + 1 || frontOverflow;
        if (overflow === state.flow) return;

        state.flow = overflow;
        if (overflow) {
          card.dataset.capFlow = "true";
          state.expanded = false;
          state.hovered = false;
          state.suppressHover = false;
          setIsExpanded(false);
          apply(false, true);
        } else {
          card.removeAttribute("data-cap-flow");
          apply(state.expanded, true);
        }
        scheduleRefresh();
      };

      const scheduleMeasure = () => {
        if (frame) return;
        frame = requestAnimationFrame(measure);
      };

      const onMotionChange = () => {
        requestAnimationFrame(() => {
          syncPointer();
          scheduleMeasure();
          apply(state.expanded, true);
        });
      };

      const onPointerChange = () => syncPointer();

      const observer =
        typeof ResizeObserver === "undefined"
          ? null
          : new ResizeObserver(scheduleMeasure);
      observer?.observe(card);
      observer?.observe(back);

      button.addEventListener("click", toggle);
      motionQuery.addEventListener("change", onMotionChange);
      pointerQuery.addEventListener("change", onPointerChange);
      window.addEventListener("resize", scheduleMeasure, { passive: true });
      document.fonts?.ready.then(scheduleMeasure).catch(() => {});

      syncPointer();
      scheduleMeasure();
      apply(false, true);

      return () => {
        if (frame) cancelAnimationFrame(frame);
        observer?.disconnect();
        button.removeEventListener("click", toggle);
        motionQuery.removeEventListener("change", onMotionChange);
        pointerQuery.removeEventListener("change", onPointerChange);
        window.removeEventListener("resize", scheduleMeasure);
        perspective.removeEventListener("pointerenter", onEnter);
        perspective.removeEventListener("pointerleave", onLeave);
        perspective.removeEventListener("pointercancel", onLeave);
        state.tween?.kill();
        state.tween = null;
        gsap.set(rotator, { clearProps: "transform" });
        card.removeAttribute("data-cap-flow");
      };
    },
    { scope: cardRef },
  );

  const number = String(capability.order).padStart(2, "0");
  const label = `${isExpanded ? "Hide" : "Show"} ${capability.title} details`;

  return (
    <li ref={cardRef} data-cap-card>
      <div ref={perspectiveRef} data-cap-perspective>
        <div ref={rotatorRef} data-cap-rotator>
          <div data-cap-face="front" aria-hidden="true">
            <Image
              src={capability.image.src}
              alt={capability.image.alt}
              width={capability.image.width}
              height={capability.image.height}
              sizes="(min-width: 1320px) 424px, (min-width: 1024px) 31vw, (min-width: 768px) 46vw, 92vw"
              className="cap-art"
            />
            <div data-cap-scrim />
            <div data-cap-front-copy>
              <span data-cap-number>{number}</span>
              <h3 data-cap-front-title>{capability.title}</h3>
            </div>
          </div>

          <div ref={backRef} id={backId} data-cap-face="back">
            <div data-cap-back-top>
              <p data-cap-back-label>Expertise</p>
              <h3 data-cap-back-title>{capability.title}</h3>
              <p data-cap-back-desc>{capability.description}</p>
            </div>
            <div data-cap-back-bottom>
              <hr data-cap-divider />
              <ul data-cap-list>
                {capability.capabilities.map((item) => (
                  <li key={item}>{item}</li>
                ))}
              </ul>
            </div>
            <span data-cap-back-index aria-hidden="true">
              {number}
            </span>
          </div>
        </div>

        <button
          ref={buttonRef}
          type="button"
          data-cap-control
          aria-controls={backId}
          aria-expanded={isExpanded}
          aria-label={label}
          className={focusRing}
        >
          <svg data-cap-icon viewBox="0 0 24 24" fill="none" aria-hidden="true">
            <path
              d="M7 8h9.5l-2.2-2.2M17 16H7.5l2.2 2.2"
              stroke="currentColor"
              strokeWidth="1.6"
              strokeLinecap="round"
              strokeLinejoin="round"
            />
          </svg>
        </button>
      </div>
    </li>
  );
}
