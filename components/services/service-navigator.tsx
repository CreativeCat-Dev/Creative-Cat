"use client";

import Image from "next/image";
import Link from "next/link";
import { useRef, useState } from "react";
import { gsap } from "gsap";
import { useGSAP } from "@gsap/react";
import { SPECTRUM } from "./service-spectrum";

/**
 * DEL-SVC-A1 — Interactive Expertise Navigator.
 *
 * A six-row editorial index beside one shared artwork surface. Hover and
 * keyboard focus move the preview; clicking a row opens the real service route.
 * Until DEL-SVC-A2/A3 add the chapter anchors, every destination is an existing
 * canonical `/services/<id>` page, so there is no dead hash and no fake button.
 *
 * The preview is a stacked set of six optimized covers whose opacity is owned by
 * one GSAP tween, not six animations. The server renders the first frame visible
 * through CSS, so no-JavaScript visitors see the correct artwork and never a
 * flash of the sixth. On phones the preview is withdrawn: touch navigation is a
 * single tap on the row and must not depend on hover.
 */

const pad2 = (value: number) => String(value).padStart(2, "0");

function Arrow() {
  return (
    <svg viewBox="0 0 10 10" aria-hidden className="svc-nav-arrow-glyph">
      <path
        d="M1 9 9 1M3.5 1H9v5.5"
        fill="none"
        stroke="currentColor"
        strokeWidth="1.2"
        strokeLinecap="square"
      />
    </svg>
  );
}

export function ServiceNavigator() {
  const rootRef = useRef<HTMLElement>(null);
  const [active, setActive] = useState(0);

  useGSAP(
    () => {
      const layers = gsap.utils.toArray<HTMLElement>(
        "[data-svc-nav-frame]",
        rootRef.current,
      );
      if (layers.length !== SPECTRUM.length) return;

      const reduced =
        typeof window !== "undefined" &&
        window.matchMedia("(prefers-reduced-motion: reduce)").matches;

      gsap.to(layers, {
        autoAlpha: (index: number) => (index === active ? 1 : 0),
        duration: reduced ? 0 : 0.45,
        ease: "power2.out",
        overwrite: true,
      });
    },
    { scope: rootRef, dependencies: [active] },
  );

  return (
    <section data-svc-navigator aria-labelledby="svc-nav-title" ref={rootRef}>
      <div data-svc-shell>
        <header data-svc-nav-head>
          <h2 id="svc-nav-title" data-svc-nav-label>
            Our expertise
          </h2>
          <p data-svc-nav-range aria-hidden>
            01 — {pad2(SPECTRUM.length)}
          </p>
        </header>

        <div data-svc-nav-body>
          <ul data-svc-nav-list>
            {SPECTRUM.map((service, index) => (
              <li key={service.id}>
                <Link
                  href={service.href}
                  data-svc-nav-link
                  data-svc-nav-item
                  data-active={index === active}
                  onPointerEnter={() => setActive(index)}
                  onFocus={() => setActive(index)}
                >
                  <span data-svc-nav-index aria-hidden>
                    {pad2(index + 1)}
                  </span>
                  <span data-svc-nav-title>{service.title}</span>
                  <span data-svc-nav-arrow aria-hidden>
                    <Arrow />
                  </span>
                </Link>
              </li>
            ))}
          </ul>

          <div data-svc-nav-preview aria-hidden>
            <div data-svc-nav-frames>
              {SPECTRUM.map((service, index) => (
                <div
                  key={service.id}
                  data-svc-nav-frame
                  data-active={index === active}
                >
                  <Image
                    src={service.image.src}
                    alt=""
                    width={service.image.width}
                    height={service.image.height}
                    sizes="(min-width: 1280px) 420px, (min-width: 768px) 34vw, 88vw"
                    loading="lazy"
                  />
                </div>
              ))}
            </div>

            <p data-svc-nav-caption aria-hidden>
              <span>{pad2(active + 1)}</span>
              <span>{SPECTRUM[active].title}</span>
            </p>
          </div>
        </div>
      </div>
    </section>
  );
}
