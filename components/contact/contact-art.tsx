"use client";

import gsap from "gsap";
import Image from "next/image";
import { useEffect, useRef } from "react";

type EyeSpec = {
  id: string;
  left: string;
  top: string;
};

const CAT_EYES: readonly EyeSpec[] = [
  { id: "left", left: "42.1%", top: "36.0%" },
  { id: "right", left: "58.1%", top: "36.1%" },
];

/**
 * 2.5D layered photorealistic cat rig:
 * - Body & hoodie stay anchored flat to the bottom rule (no paper-sheet tilt).
 * - Head pivots naturally from inside the hoodie collar.
 * - Left & right ears add subtle counter-parallax and occasional twitches.
 * - Collar overlaps the base of the neck with slight depth lag.
 * - Eyes, vertical-slit pupils and blinking eyelids track the pointer live.
 */
export function ContactArt() {
  const stageRef = useRef<HTMLDivElement>(null);
  const bodyRef = useRef<HTMLDivElement>(null);
  const collarRef = useRef<HTMLDivElement>(null);
  const headRef = useRef<HTMLDivElement>(null);
  const earLeftRef = useRef<HTMLDivElement>(null);
  const earRightRef = useRef<HTMLDivElement>(null);
  const irisRefs = useRef<(HTMLSpanElement | null)[]>([]);
  const lidRefs = useRef<(HTMLSpanElement | null)[]>([]);

  useEffect(() => {
    const stage = stageRef.current;
    const body = bodyRef.current;
    const collar = collarRef.current;
    const head = headRef.current;
    const earL = earLeftRef.current;
    const earR = earRightRef.current;
    if (!stage || !body || !collar || !head || !earL || !earR) return;

    const reducedMotion = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    if (reducedMotion) return;

    const irisEls = irisRefs.current.filter((el): el is HTMLSpanElement => Boolean(el));
    const lidEls = lidRefs.current.filter((el): el is HTMLSpanElement => Boolean(el));

    // Head pivots naturally from inside the neck opening (no whole-card tilt!)
    const setHeadX = gsap.quickTo(head, "x", { duration: 0.52, ease: "power3.out" });
    const setHeadY = gsap.quickTo(head, "y", { duration: 0.52, ease: "power3.out" });
    const setHeadRot = gsap.quickTo(head, "rotation", { duration: 0.62, ease: "power3.out" });
    const setHeadScaleX = gsap.quickTo(head, "scaleX", { duration: 0.58, ease: "power3.out" });

    // Subtle ear counter-parallax (adds convincing skull depth)
    const setEarLX = gsap.quickTo(earL, "x", { duration: 0.68, ease: "power3.out" });
    const setEarRX = gsap.quickTo(earR, "x", { duration: 0.68, ease: "power3.out" });
    const setEarLY = gsap.quickTo(earL, "y", { duration: 0.68, ease: "power3.out" });
    const setEarRY = gsap.quickTo(earR, "y", { duration: 0.68, ease: "power3.out" });

    // Crisp eye-iris tracking inside each eyelid
    const eyeSetters = irisEls.map((el) => ({
      x: gsap.quickTo(el, "x", { duration: 0.2, ease: "power2.out" }),
      y: gsap.quickTo(el, "y", { duration: 0.2, ease: "power2.out" }),
    }));

    // Subtle chest breathing anchored at the bottom edge so hoodie never lifts
    const breathTween = gsap.to(body, {
      scaleY: 1.008,
      duration: 3.4,
      ease: "sine.inOut",
      yoyo: true,
      repeat: -1,
      transformOrigin: "50% 100%",
    });

    const collarBreathTween = gsap.to(collar, {
      scaleY: 1.006,
      duration: 3.4,
      ease: "sine.inOut",
      yoyo: true,
      repeat: -1,
      transformOrigin: "50% 100%",
    });

    // Organic blinking loop
    let blinkTimer: number | null = null;
    const scheduleBlink = () => {
      const delay = 2800 + Math.random() * 4000;
      blinkTimer = window.setTimeout(() => {
        if (lidEls.length) {
          gsap
            .timeline()
            .to(lidEls, { scaleY: 1, duration: 0.08, ease: "power2.in" })
            .to(lidEls, { scaleY: 0, duration: 0.14, ease: "power2.out", delay: 0.03 });
        }
        scheduleBlink();
      }, delay);
    };
    scheduleBlink();

    // Occasional subtle ear twitch
    let earTimer: number | null = null;
    const scheduleEarTwitch = () => {
      const delay = 4500 + Math.random() * 5500;
      earTimer = window.setTimeout(() => {
        const isLeft = Math.random() > 0.5;
        const ear = isLeft ? earL : earR;
        const dir = isLeft ? -1 : 1;
        gsap
          .timeline()
          .to(ear, { rotation: dir * 5.5, duration: 0.09, ease: "power2.out" })
          .to(ear, { rotation: 0, duration: 0.28, ease: "elastic.out(1.2, 0.5)" });
        scheduleEarTwitch();
      }, delay);
    };
    scheduleEarTwitch();

    const clamp = (v: number, min: number, max: number) => Math.max(min, Math.min(max, v));

    const onPointerMove = (e: PointerEvent) => {
      const rect = stage.getBoundingClientRect();
      if (!rect.width || !rect.height) return;

      const eyeCenterX = rect.left + rect.width * 0.5;
      const eyeCenterY = rect.top + rect.height * 0.36;

      const nx = clamp((e.clientX - eyeCenterX) / (window.innerWidth * 0.42), -1, 1);
      const ny = clamp((e.clientY - eyeCenterY) / (window.innerHeight * 0.42), -1, 1);

      // Head shifts & tilts naturally inside the collar; subtle squash simulates slight yaw turn
      setHeadX(nx * 7);
      setHeadY(ny * 4);
      setHeadRot(nx * 3.8);
      setHeadScaleX(1 - Math.abs(nx) * 0.025);

      // Ears counter-shift slightly so the skull reads as 3D
      setEarLX(-nx * 2.4);
      setEarRX(-nx * 2.4);
      setEarLY(-ny * 1.5);
      setEarRY(-ny * 1.5);

      // Irises track cleanly inside the almond eyelids
      const maxEyeX = Math.max(2.6, rect.width * 0.0085);
      const maxEyeY = Math.max(1.8, rect.height * 0.0058);
      eyeSetters.forEach((setter) => {
        setter.x(nx * maxEyeX);
        setter.y(ny * maxEyeY);
      });
    };

    const onMouseLeave = () => {
      setHeadX(0);
      setHeadY(0);
      setHeadRot(0);
      setHeadScaleX(1);
      setEarLX(0);
      setEarRX(0);
      setEarLY(0);
      setEarRY(0);
      eyeSetters.forEach((setter) => {
        setter.x(0);
        setter.y(0);
      });
    };

    window.addEventListener("pointermove", onPointerMove, { passive: true });
    document.addEventListener("mouseleave", onMouseLeave);

    return () => {
      breathTween.kill();
      collarBreathTween.kill();
      if (blinkTimer !== null) window.clearTimeout(blinkTimer);
      if (earTimer !== null) window.clearTimeout(earTimer);
      window.removeEventListener("pointermove", onPointerMove);
      document.removeEventListener("mouseleave", onMouseLeave);
      gsap.killTweensOf([body, collar, head, earL, earR, ...irisEls, ...lidEls]);
    };
  }, []);

  return (
    <div ref={stageRef} data-contact-cat-stage>
      {/* Layer 1: Body & clothing — anchored flat to the bottom rule */}
      <div ref={bodyRef} data-contact-cat-layer="body">
        <Image
          src="/contact/layers/body-v3.webp"
          alt="Creative Cat — ginger tabby cat in a dark charcoal hoodie"
          fill
          priority
          sizes="(min-width: 901px) 460px, 90vw"
          data-contact-cat-img
        />
      </div>

      {/* Layer 2: Head, ears, facial features & eyes — pivots from neck */}
      <div ref={headRef} data-contact-cat-layer="head">
        {/* Independent ear depth planes */}
        <div ref={earLeftRef} data-contact-cat-layer="ear-left" aria-hidden="true">
          <Image
            src="/contact/layers/ear-left.webp"
            alt=""
            fill
            priority
            sizes="(min-width: 901px) 460px, 90vw"
            data-contact-cat-img
          />
        </div>
        <div ref={earRightRef} data-contact-cat-layer="ear-right" aria-hidden="true">
          <Image
            src="/contact/layers/ear-right.webp"
            alt=""
            fill
            priority
            sizes="(min-width: 901px) 460px, 90vw"
            data-contact-cat-img
          />
        </div>

        {/* Face & whiskers */}
        <Image
          src="/contact/layers/head-v2.webp"
          alt=""
          fill
          priority
          sizes="(min-width: 901px) 460px, 90vw"
          data-contact-cat-img
        />

        {/* Layer 3: Eyes, vertical-slit pupils & blinking eyelids */}
        {CAT_EYES.map((eye, idx) => (
          <span
            key={eye.id}
            aria-hidden="true"
            data-contact-cat-eye={eye.id}
            style={{ left: eye.left, top: eye.top }}
          >
            <span
              ref={(el) => {
                irisRefs.current[idx] = el;
              }}
              data-contact-cat-iris
            >
              <span data-contact-cat-pupil />
              <span data-contact-cat-glint />
            </span>
            <span
              ref={(el) => {
                lidRefs.current[idx] = el;
              }}
              data-contact-cat-lid
            />
          </span>
        ))}
      </div>

      {/* Layer 4: Hoodie collar overlapping neck base */}
      <div ref={collarRef} data-contact-cat-layer="collar" aria-hidden="true">
        <Image
          src="/contact/layers/collar-v2.webp"
          alt=""
          fill
          priority
          sizes="(min-width: 901px) 460px, 90vw"
          data-contact-cat-img
        />
      </div>
    </div>
  );
}
