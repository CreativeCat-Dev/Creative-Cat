"use client";

import gsap from "gsap";
import { useEffect, useRef } from "react";
import "./custom-cursor.css";

export type CustomCursorProps = {
  /** Ring squash scale while pointer button is held down. */
  pressScale?: number;
  /** CSS selectors that the cursor ring smoothly wraps around on hover. */
  targets?: readonly string[];
  /** Gap in px between a hovered target and the wrapping ring. */
  targetPadding?: number;
  /** How far the wrapped ring leans toward the pointer inside a target (0–1). */
  targetLean?: number;
  /** Hide the native system cursor while active (keeps native text caret in inputs). */
  hideCursor?: boolean;
  /** Stacking layer order. */
  zIndex?: number;
};

const DEFAULT_TARGETS: readonly string[] = [
  "[data-cursor='hover']",
  "a",
  "button",
  "[role='button']",
];

const TEXT_FIELD_SELECTOR =
  "input:not([type='button']):not([type='submit']):not([type='reset']):not([type='checkbox']):not([type='radio']):not([type='range']), textarea, select, [contenteditable=''], [contenteditable='true']";

const RING_SIZE = 34;

export function CustomCursor({
  pressScale = 0.82,
  targets = DEFAULT_TARGETS,
  targetPadding = 6,
  targetLean = 0.1,
  hideCursor = true,
  zIndex = 9999,
}: CustomCursorProps) {
  const ringRef = useRef<HTMLDivElement>(null);
  const dotRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const ring = ringRef.current;
    const dot = dotRef.current;
    if (!ring || !dot) return;

    const pointerFine = window.matchMedia("(hover: hover) and (pointer: fine)");
    const reducedMotion = window.matchMedia("(prefers-reduced-motion: reduce)");
    if (!pointerFine.matches || reducedMotion.matches) return;

    const rootEl = document.documentElement;
    if (hideCursor) rootEl.setAttribute("data-cc-cursor-active", "true");

    let pointerX = -100;
    let pointerY = -100;
    let isVisible = false;
    let isPressed = false;
    let inTextField = false;
    let activeTarget: HTMLElement | null = null;
    const targetSelector = targets.join(", ");

    // Center both elements on the pointer via GSAP so quickTo x/y never overrides centering
    gsap.set([ring, dot], { xPercent: -50, yPercent: -50 });

    // Fast GSAP setters for 60fps pointer tracking
    const setDotX = gsap.quickTo(dot, "x", { duration: 0.08, ease: "power3.out" });
    const setDotY = gsap.quickTo(dot, "y", { duration: 0.08, ease: "power3.out" });
    const setRingX = gsap.quickTo(ring, "x", { duration: 0.24, ease: "power3.out" });
    const setRingY = gsap.quickTo(ring, "y", { duration: 0.24, ease: "power3.out" });
    const setRingW = gsap.quickTo(ring, "width", { duration: 0.26, ease: "power3.out" });
    const setRingH = gsap.quickTo(ring, "height", { duration: 0.26, ease: "power3.out" });

    let currentRadius = -1;
    const setRingR = (r: number) => {
      if (r === currentRadius) return;
      currentRadius = r;
      gsap.to(ring, {
        borderTopLeftRadius: r,
        borderTopRightRadius: r,
        borderBottomRightRadius: r,
        borderBottomLeftRadius: r,
        duration: 0.26,
        ease: "power3.out",
        overwrite: "auto",
      });
    };

    const show = () => {
      if (isVisible) return;
      isVisible = true;
      gsap.to([ring, dot], { opacity: 1, duration: 0.2, ease: "power2.out" });
    };

    const hide = () => {
      isVisible = false;
      gsap.to([ring, dot], { opacity: 0, duration: 0.2, ease: "power2.out" });
    };

    const updateRing = () => {
      if (inTextField) {
        ring.setAttribute("data-state", "text");
        dot.setAttribute("data-state", "text");
        return;
      }

      if (activeTarget && activeTarget.isConnected) {
        const rect = activeTarget.getBoundingClientRect();
        // Skip wrapping massive containers (e.g. full-page cards or sections)
        const canWrap =
          rect.width >= 16 &&
          rect.height >= 16 &&
          rect.width <= 360 &&
          rect.height <= 120;

        if (canWrap) {
          const cx = rect.left + rect.width / 2;
          const cy = rect.top + rect.height / 2;
          const leanX = (pointerX - cx) * targetLean;
          const leanY = (pointerY - cy) * targetLean;
          const computed = window.getComputedStyle(activeTarget);
          const rawRadius = Number.parseFloat(computed.borderTopLeftRadius) || 0;
          const maxRadius = Math.min(rect.width, rect.height) / 2 + targetPadding;
          const radius = Math.min(rawRadius + targetPadding * 0.5, maxRadius);

          ring.setAttribute("data-state", "hover");
          dot.setAttribute("data-state", "hover");
          setRingX(cx + leanX);
          setRingY(cy + leanY);
          setRingW(rect.width + targetPadding * 2);
          setRingH(rect.height + targetPadding * 2);
          setRingR(radius);
          return;
        }

        // For larger clickable targets, expand the circular ring softly
        ring.setAttribute("data-state", "hover");
        dot.setAttribute("data-state", "hover");
        setRingX(pointerX);
        setRingY(pointerY);
        setRingW(RING_SIZE * 1.55);
        setRingH(RING_SIZE * 1.55);
        setRingR(999);
        return;
      }

      ring.setAttribute("data-state", "default");
      dot.setAttribute("data-state", "default");
      setRingX(pointerX);
      setRingY(pointerY);
      setRingW(RING_SIZE);
      setRingH(RING_SIZE);
      setRingR(999);
    };

    const resolveTarget = (node: EventTarget | null) => {
      if (!(node instanceof Element)) {
        inTextField = false;
        activeTarget = null;
        return;
      }
      inTextField = Boolean(node.closest(TEXT_FIELD_SELECTOR));
      if (inTextField) {
        activeTarget = null;
        return;
      }
      const match = targetSelector ? node.closest<HTMLElement>(targetSelector) : null;
      activeTarget = match && match.getAttribute("aria-disabled") !== "true" ? match : null;
    };

    const onPointerMove = (e: PointerEvent) => {
      if (e.pointerType !== "mouse") return;
      pointerX = e.clientX;
      pointerY = e.clientY;
      setDotX(pointerX);
      setDotY(pointerY);
      resolveTarget(e.target);
      updateRing();
      show();
    };

    const onPointerDown = (e: PointerEvent) => {
      if (e.pointerType !== "mouse") return;
      isPressed = true;
      gsap.to(ring, { scale: pressScale, duration: 0.14, ease: "power2.out" });
      gsap.to(dot, { scale: 0.72, duration: 0.12, ease: "power2.out" });
    };

    const onPointerUp = () => {
      if (!isPressed) return;
      isPressed = false;
      gsap.to(ring, { scale: 1, duration: 0.36, ease: "back.out(2.2)" });
      gsap.to(dot, { scale: 1, duration: 0.28, ease: "back.out(2)" });
    };

    const onScroll = () => {
      if (!isVisible || !activeTarget) return;
      updateRing();
    };

    const onDocumentLeave = () => hide();
    const onDocumentEnter = () => show();

    window.addEventListener("pointermove", onPointerMove, { passive: true });
    window.addEventListener("pointerdown", onPointerDown, { passive: true });
    window.addEventListener("pointerup", onPointerUp, { passive: true });
    window.addEventListener("scroll", onScroll, { passive: true, capture: true });
    document.addEventListener("mouseleave", onDocumentLeave);
    document.addEventListener("mouseenter", onDocumentEnter);

    return () => {
      if (hideCursor) rootEl.removeAttribute("data-cc-cursor-active");
      window.removeEventListener("pointermove", onPointerMove);
      window.removeEventListener("pointerdown", onPointerDown);
      window.removeEventListener("pointerup", onPointerUp);
      window.removeEventListener("scroll", onScroll, { capture: true });
      document.removeEventListener("mouseleave", onDocumentLeave);
      document.removeEventListener("mouseenter", onDocumentEnter);
      gsap.killTweensOf([ring, dot]);
    };
  }, [hideCursor, pressScale, targetLean, targetPadding, targets]);

  return (
    <>
      <div
        ref={ringRef}
        aria-hidden="true"
        data-cc-cursor-ring
        data-state="default"
        style={{ zIndex }}
      />
      <div
        ref={dotRef}
        aria-hidden="true"
        data-cc-cursor-dot
        data-state="default"
        style={{ zIndex: zIndex + 1 }}
      />
    </>
  );
}
