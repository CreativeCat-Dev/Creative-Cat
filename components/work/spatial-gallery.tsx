"use client";

import gsap from "gsap";
import { useGSAP } from "@gsap/react";
import Image from "next/image";
import Link from "next/link";
import { useMemo, useRef, useState } from "react";
import { getScrollTrigger } from "@/lib/scroll-trigger";
import type { WorkVariant } from "./work-archive.data";

/**
 * Spatial gallery for /work: a category filter and one composed row per
 * project, in four reusable variants (layered, floating, cinematic, collage).
 *
 * Motion ownership (GSAP + ScrollTrigger only; hover is CSS):
 * - plane   : scrubbed perspective. Rotates in from a tilt, sits flat while the
 *             row is centred (readable), then recedes to the opposite tilt.
 * - parallax: the image wrapper drifts independently of the plane; the depth
 *             plane and the text column drift at different rates.
 * - frame   : pointer tilt (fine pointers, >=1024px). A separate element from
 *             the plane so the two never fight over one transform.
 * - text    : name mask-reveal + staggered details, once per row.
 * - thread  : an SVG path through the row centres, drawn progressively by
 *             scroll progress. The dotted track is always visible.
 * Below 1024px the tilt and depth planes are off and only a short parallax and
 * the text reveal remain. Reduced motion creates no triggers: rows are
 * complete, flat and the thread is fully drawn. No scroll hijacking.
 */

export type SpatialItem = {
  slug: string;
  name: string;
  href: string;
  src: string;
  category: string | null;
  tags: readonly string[];
  description: string;
  variant: WorkVariant;
  width: number;
  height: number;
  objectPosition?: string;
};

const ALL = "All";
const pad = (n: number) => String(n).padStart(2, "0");

/** Frame ratio follows the artwork, clamped per variant so nothing crops hard. */
const RATIO_RANGE: Record<WorkVariant, readonly [number, number]> = {
  layered: [1, 1.6],
  floating: [0.9, 1.3],
  cinematic: [1.6, 2.2],
  collage: [1, 1.8],
};

function frameRatio(item: SpatialItem) {
  const [min, max] = RATIO_RANGE[item.variant];
  return Math.min(max, Math.max(min, item.width / item.height));
}

function ArrowIcon() {
  return (
    <svg viewBox="0 0 10 10" aria-hidden>
      <path
        d="M1.4 8.6 8.6 1.4M3.2 1.4h5.4v5.4"
        fill="none"
        stroke="currentColor"
        strokeWidth="1.25"
        strokeLinecap="square"
      />
    </svg>
  );
}

export function SpatialGallery({ items }: { items: readonly SpatialItem[] }) {
  const [filter, setFilter] = useState<string>(ALL);
  const scope = useRef<HTMLDivElement>(null);

  const categories = useMemo(() => {
    const counts = new Map<string, number>();
    for (const item of items) {
      if (!item.category) continue;
      counts.set(item.category, (counts.get(item.category) ?? 0) + 1);
    }
    return [...counts.entries()];
  }, [items]);

  const visible = useMemo(
    () => (filter === ALL ? items : items.filter((i) => i.category === filter)),
    [items, filter],
  );

  useGSAP(
    () => {
      const root = scope.current;
      if (!root) return;
      const ScrollTrigger = getScrollTrigger();
      const gallery = root.querySelector<HTMLElement>("[data-wk-gallery]");
      const svg = root.querySelector<SVGSVGElement>("[data-wk-thread]");
      const track = svg?.querySelector<SVGPathElement>("[data-wk-thread-track]");
      const line = svg?.querySelector<SVGPathElement>("[data-wk-thread-line]");
      const head = svg?.querySelector<SVGGElement>("[data-wk-thread-head]");
      if (!gallery || !svg || !track || !line || !head) return;

      const rows = gsap.utils.toArray<HTMLElement>("[data-wk-row]", root);
      const mm = gsap.matchMedia();

      /* ---------------------------------------------------------- thread */
      let length = 0;
      let targetY = 0; // gallery-space y the thread should have reached
      let reduced = false;

      /*
       * The path only ever moves downward, so its y grows monotonically with
       * length. Binary-search the length whose y matches the scroll position:
       * the head then tracks the viewport exactly, however the curves bend
       * (a plain progress ratio drifts because curve length is not height).
       */
      const draw = (y: number) => {
        targetY = y;
        if (!length) return;
        let lo = 0;
        let hi = length;
        for (let i = 0; i < 14; i += 1) {
          const mid = (lo + hi) / 2;
          if (line.getPointAtLength(mid).y < y) lo = mid;
          else hi = mid;
        }
        const at = reduced ? length : hi;
        line.style.strokeDashoffset = String(length - at);
        if (reduced) return;
        const pt = line.getPointAtLength(at);
        head.setAttribute("transform", `translate(${pt.x} ${pt.y})`);
        head.style.opacity = y > 2 && y < gallery.offsetHeight - 2 ? "1" : "0";
      };

      const viewportY = () =>
        window.innerHeight * 0.6 - gallery.getBoundingClientRect().top;

      const build = () => {
        const g = gallery.getBoundingClientRect();
        if (!g.width || !g.height) return;
        svg.setAttribute("viewBox", `0 0 ${g.width} ${g.height}`);
        const narrow = g.width < 768;
        const pts = [{ x: narrow ? 10 : g.width * 0.5, y: 0 }];
        rows.forEach((row) => {
          const stage = row.querySelector<HTMLElement>("[data-wk-stage]");
          if (!stage) return;
          const r = stage.getBoundingClientRect();
          pts.push({
            x: narrow ? 10 : r.left - g.left + r.width * 0.5,
            y: r.top - g.top + r.height * 0.5,
          });
        });
        pts.push({ x: narrow ? 10 : g.width * 0.5, y: g.height });
        let d = `M ${pts[0].x} ${pts[0].y}`;
        for (let i = 1; i < pts.length; i += 1) {
          const a = pts[i - 1];
          const b = pts[i];
          const my = (a.y + b.y) / 2;
          d += ` C ${a.x} ${my} ${b.x} ${my} ${b.x} ${b.y}`;
        }
        track.setAttribute("d", d);
        line.setAttribute("d", d);
        length = line.getTotalLength();
        line.style.strokeDasharray = String(length);
        draw(targetY);
      };

      const ro = new ResizeObserver(build);
      ro.observe(gallery);
      build();

      /* --------------------------------------------------- reduced motion */
      mm.add("(prefers-reduced-motion: reduce)", () => {
        reduced = true;
        head.style.opacity = "0";
        draw(Infinity);
      });

      /* ------------------------------------------------------ full motion */
      mm.add(
        {
          wide: "(min-width: 1024px) and (prefers-reduced-motion: no-preference)",
          narrow: "(max-width: 1023.98px) and (prefers-reduced-motion: no-preference)",
          pointer: "(min-width: 1024px) and (hover: hover) and (pointer: fine)",
        },
        (ctx) => {
          const { wide, narrow, pointer } = ctx.conditions as {
            wide: boolean;
            narrow: boolean;
            pointer: boolean;
          };
          // `pointer` alone can match under reduced motion; motion needs one of these.
          if (!wide && !narrow) return;
          reduced = false;
          draw(viewportY());
          const cleanups: Array<() => void> = [];

          ScrollTrigger.create({
            trigger: gallery,
            start: "top bottom",
            end: "bottom top",
            onUpdate: () => draw(viewportY()),
            onRefresh: () => draw(viewportY()),
          });

          rows.forEach((row, index) => {
            const side = index % 2 === 0 ? 1 : -1;
            const plane = row.querySelector<HTMLElement>("[data-wk-plane]");
            const frame = row.querySelector<HTMLElement>("[data-wk-frame]");
            const parallax = row.querySelector<HTMLElement>("[data-wk-parallax]");
            const depth = row.querySelector<HTMLElement>("[data-wk-depth]");
            const info = row.querySelector<HTMLElement>("[data-wk-info]");
            const nameInner = row.querySelector<HTMLElement>("[data-wk-name-inner]");
            const reveals = gsap.utils.toArray<HTMLElement>("[data-wk-reveal]", row);
            const rule = row.querySelector<HTMLElement>("[data-wk-rule]");
            const scrub = {
              trigger: row,
              start: "top bottom",
              end: "bottom top",
              scrub: true,
            };

            if (plane && wide) {
              gsap
                .timeline({ scrollTrigger: scrub })
                .fromTo(
                  plane,
                  {
                    transformPerspective: 1400,
                    rotationX: 6,
                    rotationY: 8 * side,
                    z: -60,
                  },
                  {
                    rotationX: 0,
                    rotationY: 0,
                    z: 0,
                    ease: "power2.out",
                    duration: 0.5,
                  },
                )
                .to(plane, {
                  rotationX: -3,
                  rotationY: -5 * side,
                  z: -30,
                  ease: "power2.in",
                  duration: 0.5,
                });
            }

            if (parallax) {
              gsap.fromTo(
                parallax,
                { yPercent: wide ? -5 : -3 },
                { yPercent: wide ? 5 : 3, ease: "none", scrollTrigger: scrub },
              );
            }
            if (depth && wide) {
              gsap.fromTo(
                depth,
                { y: 70 },
                { y: -70, ease: "none", scrollTrigger: scrub },
              );
            }
            if (info && wide) {
              gsap.fromTo(
                info,
                { y: 40 },
                { y: -40, ease: "none", scrollTrigger: scrub },
              );
            }

            /* Text: mask-reveal the name, then stagger the details. */
            const reveal = gsap.timeline({
              paused: true,
              defaults: { ease: "power3.out" },
            });
            if (nameInner) {
              gsap.set(nameInner, { yPercent: 110 });
              reveal.to(nameInner, { yPercent: 0, duration: 0.8 }, 0);
            }
            if (reveals.length) {
              gsap.set(reveals, { autoAlpha: 0, y: 22 });
              reveal.to(
                reveals,
                { autoAlpha: 1, y: 0, duration: 0.7, stagger: 0.08 },
                0.15,
              );
            }
            if (rule) {
              gsap.set(rule, { scaleX: 0, transformOrigin: "0 50%" });
              reveal.to(rule, { scaleX: 1, duration: 0.9 }, 0.3);
            }
            ScrollTrigger.create({
              trigger: row,
              start: "top 72%",
              once: true,
              onEnter: () => reveal.play(),
            });

            /* Pointer tilt + magnetic arrow, fine pointers only. */
            if (pointer && frame) {
              const link = row.querySelector<HTMLElement>("[data-wk-link]");
              const magnet = row.querySelector<HTMLElement>("[data-wk-magnet]");
              if (!link) return;
              const rx = gsap.quickTo(frame, "rotationX", { duration: 0.6, ease: "power3.out" });
              const ry = gsap.quickTo(frame, "rotationY", { duration: 0.6, ease: "power3.out" });
              gsap.set(frame, { transformPerspective: 1100 });
              const mx = magnet
                ? gsap.quickTo(magnet, "x", { duration: 0.5, ease: "power3.out" })
                : null;
              const my = magnet
                ? gsap.quickTo(magnet, "y", { duration: 0.5, ease: "power3.out" })
                : null;

              const onMove = (e: PointerEvent) => {
                const f = frame.getBoundingClientRect();
                const nx = (e.clientX - f.left) / f.width - 0.5;
                const ny = (e.clientY - f.top) / f.height - 0.5;
                ry(gsap.utils.clamp(-1, 1, nx * 2) * 2.5);
                rx(gsap.utils.clamp(-1, 1, ny * 2) * -2.5);
                if (magnet && mx && my) {
                  const m = magnet.getBoundingClientRect();
                  const dx = e.clientX - (m.left + m.width / 2);
                  const dy = e.clientY - (m.top + m.height / 2);
                  const near = Math.hypot(dx, dy) < 160;
                  mx(near ? gsap.utils.clamp(-14, 14, dx * 0.22) : 0);
                  my(near ? gsap.utils.clamp(-14, 14, dy * 0.22) : 0);
                }
              };
              const onLeave = () => {
                rx(0);
                ry(0);
                mx?.(0);
                my?.(0);
              };
              link.addEventListener("pointermove", onMove);
              link.addEventListener("pointerleave", onLeave);
              cleanups.push(() => {
                link.removeEventListener("pointermove", onMove);
                link.removeEventListener("pointerleave", onLeave);
              });
            }
          });

          return () => cleanups.forEach((fn) => fn());
        },
      );

      return () => {
        ro.disconnect();
        mm.revert();
      };
    },
    { scope, dependencies: [filter], revertOnUpdate: true },
  );

  return (
    <div ref={scope} data-wk>
      <div data-wk-bar>
        <div role="group" aria-label="Filter projects" data-wk-filters>
          {[[ALL, items.length] as const, ...categories].map(([label, count]) => (
            <button
              key={label}
              type="button"
              data-wk-filter
              aria-pressed={filter === label}
              onClick={() => setFilter(label)}
            >
              {label}
              <sup aria-hidden>{pad(count)}</sup>
            </button>
          ))}
        </div>
        <p data-wk-count aria-live="polite">
          {pad(visible.length)} {visible.length === 1 ? "project" : "projects"}
        </p>
      </div>

      <div data-wk-gallery>
        <svg data-wk-thread aria-hidden preserveAspectRatio="none">
          <path data-wk-thread-track fill="none" />
          <path data-wk-thread-line fill="none" />
          <g data-wk-thread-head style={{ opacity: 0 }}>
            <circle r="11" className="wk-head-halo" />
            <circle r="4.5" className="wk-head-dot" />
          </g>
        </svg>

        {visible.map((item, index) => (
          <article
            key={item.slug}
            data-wk-row
            data-wk-slug={item.slug}
            data-variant={item.variant}
            data-flip={index % 2 === 1 ? "true" : "false"}
          >
            <Link
              href={item.href}
              aria-label={`View ${item.name} project`}
              data-wk-link
            >
              <div data-wk-stage>
                {item.variant === "layered" ? (
                  <span data-wk-depth aria-hidden />
                ) : null}
                <div data-wk-plane>
                  <div
                    data-wk-frame
                    style={{ aspectRatio: String(frameRatio(item)) }}
                  >
                    <div data-wk-parallax>
                      <Image
                        data-wk-image
                        src={item.src}
                        alt={`${item.name} project artwork`}
                        fill
                        sizes="(min-width: 1328px) 820px, (min-width: 1024px) 62vw, 92vw"
                        priority={index < 2}
                        draggable={false}
                        style={{
                          objectFit: "cover",
                          objectPosition: item.objectPosition ?? "center",
                        }}
                      />
                    </div>
                  </div>
                </div>
              </div>

              <div data-wk-info>
                <p data-wk-reveal data-wk-index>
                  {pad(items.findIndex((i) => i.slug === item.slug) + 1)}
                  <span aria-hidden data-wk-index-rule />
                </p>
                <h2 data-wk-name>
                  <span data-wk-name-inner>{item.name}</span>
                </h2>
                {item.tags.length > 0 ? (
                  <ul data-wk-reveal data-wk-tags aria-label={`${item.name} services`}>
                    {item.tags.map((tag) => (
                      <li key={tag}>{tag}</li>
                    ))}
                  </ul>
                ) : null}
                <p data-wk-reveal data-wk-desc>
                  {item.description}
                </p>
                <span data-wk-rule aria-hidden />
                <span data-wk-reveal data-wk-cta>
                  <span>View project</span>
                  <span data-wk-magnet aria-hidden>
                    <ArrowIcon />
                  </span>
                </span>
              </div>
            </Link>
          </article>
        ))}
      </div>
    </div>
  );
}
