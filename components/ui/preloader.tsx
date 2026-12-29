"use client";

import gsap from "gsap";
import Image from "next/image";
import { useEffect, useRef, useState } from "react";
import "./preloader.css";

const MAX_PERCENT = 200;

// Ensures client-side navigations back to "/" during the same page load don't replay the curtain,
// while every fresh document load / refresh of "/" shows the full entrance.
let hasPlayedThisLoad = false;

export function Preloader() {
  const [done, setDone] = useState(hasPlayedThisLoad);
  const rootRef = useRef<HTMLDivElement>(null);
  const leftRef = useRef<HTMLDivElement>(null);
  const rightRef = useRef<HTMLDivElement>(null);
  const fillRefs = useRef<(HTMLDivElement | null)[]>([]);
  const countRefs = useRef<(HTMLSpanElement | null)[]>([]);
  const copyRefs = useRef<(HTMLDivElement | null)[]>([]);

  useEffect(() => {
    if (done) return;

    const reducedMotion = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    if (reducedMotion) {
      hasPlayedThisLoad = true;
      return;
    }

    const root = rootRef.current;
    const left = leftRef.current;
    const right = rightRef.current;
    if (!root || !left || !right) return;

    const fills = fillRefs.current.filter((el): el is HTMLDivElement => Boolean(el));
    const counts = countRefs.current.filter((el): el is HTMLSpanElement => Boolean(el));
    const copyChildren = copyRefs.current
      .filter((el): el is HTMLDivElement => Boolean(el))
      .flatMap((el) => Array.from(el.children));

    hasPlayedThisLoad = true;

    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";

    const counter = { value: 0 };
    let exitTl: gsap.core.Timeline | null = null;

    const introTl = gsap.timeline({
      onComplete: () => {
        root.style.pointerEvents = "none";

        // Synchronized horizontal split reveal:
        // - Horizontal slide & opacity use power3.inOut (smooth 1000ms curtain sweep).
        // - Edge feathering uses power4.out so a wide soft gradient opens immediately
        //   on frame 1 (preventing any narrow bright vertical slit in the first 50–300ms).
        // - Because both panels are full-viewport (inset: 0), total feather span across
        //   the center is 2 * maxFeather (scaled to 220–300px on desktop, smaller on mobile).
        const halfFeather = Math.min(150, Math.max(55, Math.round(window.innerWidth * 0.11)));
        exitTl = gsap.timeline({
          onComplete: () => {
            document.body.style.overflow = prevOverflow;
            setDone(true);
          },
        });

        exitTl.to(
          left,
          { xPercent: -100, opacity: 0, duration: 1, ease: "power3.inOut" },
          0,
        );
        exitTl.to(
          right,
          { xPercent: 100, opacity: 0, duration: 1, ease: "power3.inOut" },
          0,
        );
        exitTl.to(
          root,
          { "--edge-feather": `${halfFeather}px`, duration: 1, ease: "power4.out" },
          0,
        );
      },
    });

    // Entrance animation for headline & studio label (identical across both halves)
    introTl.fromTo(
      copyChildren,
      { y: 26, opacity: 0 },
      { y: 0, opacity: 1, duration: 0.75, ease: "power3.out" },
      0.08,
    );

    // Progress counter 0% -> 200% with synchronized bottom bar fill
    introTl.to(
      counter,
      {
        value: MAX_PERCENT,
        duration: 1.95,
        ease: "power2.inOut",
        onUpdate: () => {
          const pct = Math.round(counter.value);
          const scale = Math.min(1, counter.value / MAX_PERCENT);
          for (const count of counts) count.textContent = `${pct}%`;
          for (const fill of fills) fill.style.transform = `scaleX(${scale})`;
        },
      },
      0.1,
    );

    return () => {
      document.body.style.overflow = prevOverflow;
      introTl.kill();
      exitTl?.kill();
    };
  }, [done]);

  if (done) return null;

  const renderPanelContent = (idx: number) => (
    <div
      data-cc-preloader-composition={idx === 0 ? "left" : "right"}
      style={{ position: "absolute", inset: 0, width: "100%", height: "100%" }}
    >
      <Image
        src="/preloader/hooded-cat.webp"
        alt=""
        fill
        priority
        sizes="(min-width: 1024px) 100vh, 100vw"
        data-cc-preloader-img
      />
      <div data-cc-preloader-vignette />

      <div
        ref={(el) => {
          copyRefs.current[idx] = el;
        }}
        data-cc-preloader-copy
      >
        <p data-cc-preloader-eyebrow>
          <span aria-hidden="true" data-cc-preloader-dot />
          Independent Creative Studio
        </p>
        <p data-cc-preloader-title>
          Start <span>Curious</span>
        </p>
      </div>

      <div data-cc-preloader-progress>
        <div data-cc-preloader-progress-meta>
          <span>Loading Experience</span>
          <span
            ref={(el) => {
              countRefs.current[idx] = el;
            }}
            data-cc-preloader-count
          >
            0%
          </span>
        </div>
        <div data-cc-preloader-track>
          <div
            ref={(el) => {
              fillRefs.current[idx] = el;
            }}
            data-cc-preloader-fill
          />
        </div>
      </div>
    </div>
  );

  return (
    <div
      ref={rootRef}
      data-cc-preloader
      aria-label="Loading Creative Cat"
      role="status"
      aria-live="polite"
    >
      <div ref={leftRef} data-cc-preloader-half="left" aria-hidden="true">
        {renderPanelContent(0)}
      </div>

      <div ref={rightRef} data-cc-preloader-half="right" aria-hidden="true">
        {renderPanelContent(1)}
      </div>
    </div>
  );
}
