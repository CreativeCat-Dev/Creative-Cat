"use client";

import gsap from "gsap";
import { useGSAP } from "@gsap/react";
import Link from "next/link";
import {
  useCallback,
  useRef,
  type MouseEvent as ReactMouseEvent,
  type ReactNode,
} from "react";
import { getScrollTrigger, scheduleRefresh } from "@/lib/scroll-trigger";
import type { PublishedFaqItem } from "./service-faq.data";

/**
 * DEL-SVC-A4.4 — the Services FAQ disclosure list.
 *
 * Native `<details>`/`<summary>` is the foundation: the first record is open in
 * the server HTML, every question works without JavaScript, and the browser owns
 * the expanded state. The client enhancement adds one-at-a-time behaviour and a
 * measured height animation; it never introduces `role="button"`,
 * `aria-expanded` or `aria-controls` that would duplicate the native semantic.
 *
 * Motion ownership:
 *   entrance  — one `once` ScrollTrigger timeline for the copy, rows and artwork
 *   accordion — GSAP height on the answer wrapper, measured from real content
 *   layout    — one coalesced refresh after the entrance settles
 *
 * There is no fixed answer height, pin, scrub, Lenis instance or RAF loop.
 *
 * DEL-SVC-A5 performance correction: disclosure completion no longer calls the
 * shared `ScrollTrigger.refresh()`. The FAQ is the final section, so changing an
 * answer's height cannot move any trigger above it, and no trigger exists below
 * it; Lenis reacts to the document resize itself. A production profile showed
 * each global refresh costing roughly 40-50ms, so the two completion refreshes
 * per answer switch were removed while the mount/font refresh stays.
 */

type ServiceFaqAccordionProps = {
  eyebrow: string;
  headingLead: string;
  headingTail: string;
  support: string;
  caption: string;
  items: readonly PublishedFaqItem[];
  art: ReactNode;
};

const REDUCED_QUERY = "(prefers-reduced-motion: reduce)";
const OPEN_DURATION = 0.34;
const CLOSE_DURATION = 0.3;
const ENTRANCE_START = 0.85;

declare global {
  interface Window {
    __serviceFaq?: {
      triggers: () => number;
      total: () => number;
      open: () => string[];
    };
  }
}

function prefersReducedMotion(): boolean {
  return (
    typeof window !== "undefined" &&
    window.matchMedia(REDUCED_QUERY).matches
  );
}

function pad(value: number): string {
  return String(value).padStart(2, "0");
}

export function ServiceFaqAccordion({
  eyebrow,
  headingLead,
  headingTail,
  support,
  caption,
  items,
  art,
}: ServiceFaqAccordionProps) {
  const rootRef = useRef<HTMLDivElement>(null);

  const contentOf = useCallback((details: HTMLDetailsElement) => {
    return details.querySelector<HTMLElement>("[data-faq-answer]");
  }, []);

  const openItem = useCallback(
    (details: HTMLDetailsElement, instant: boolean) => {
      const content = contentOf(details);
      if (!content) return;

      gsap.killTweensOf(content);

      const wasOpen = details.open;
      if (!wasOpen) {
        details.open = true;
        content.style.height = "0px";
      }

      const current =
        wasOpen && content.style.height
          ? Number.parseFloat(content.style.height)
          : 0;
      const target = content.scrollHeight;

      content.style.overflow = "hidden";
      details.dataset.faqState = "opening";

      if (instant) {
        content.style.height = "";
        content.style.overflow = "";
        details.dataset.faqState = "open";
        return;
      }

      gsap.fromTo(
        content,
        { height: current },
        {
          height: target,
          duration: OPEN_DURATION,
          ease: "power3.out",
          overwrite: true,
          onComplete: () => {
            content.style.height = "";
            content.style.overflow = "";
            details.dataset.faqState = "open";
          },
        },
      );
    },
    [contentOf],
  );

  const closeItem = useCallback(
    (details: HTMLDetailsElement, instant: boolean) => {
      const content = contentOf(details);
      if (!content) return;

      gsap.killTweensOf(content);

      if (!details.open) {
        details.dataset.faqState = "closed";
        return;
      }

      // Never collapse an answer that currently owns keyboard focus without
      // returning the visitor to its question.
      if (content.contains(document.activeElement)) {
        details.querySelector<HTMLElement>("summary")?.focus();
      }

      const current = content.style.height
        ? Number.parseFloat(content.style.height)
        : content.scrollHeight;

      content.style.height = `${current}px`;
      content.style.overflow = "hidden";
      details.dataset.faqState = "closing";

      const finish = () => {
        details.open = false;
        content.style.height = "";
        content.style.overflow = "";
        details.dataset.faqState = "closed";
      };

      if (instant) {
        finish();
        return;
      }

      gsap.to(content, {
        height: 0,
        duration: CLOSE_DURATION,
        ease: "power2.inOut",
        overwrite: true,
        onComplete: finish,
      });
    },
    [contentOf],
  );

  const toggle = useCallback(
    (details: HTMLDetailsElement) => {
      const instant = prefersReducedMotion();
      const state = details.dataset.faqState;
      const expanded = state === "open" || state === "opening";

      if (expanded) {
        closeItem(details, instant);
        return;
      }

      const list = details.parentElement;
      if (list) {
        list
          .querySelectorAll<HTMLDetailsElement>("[data-faq-item]")
          .forEach((other) => {
            if (other !== details && other.open) {
              closeItem(other, instant);
            }
          });
      }

      openItem(details, instant);
    },
    [closeItem, openItem],
  );

  const handleClick = useCallback(
    (event: ReactMouseEvent<HTMLDivElement>) => {
      const target = event.target as Element | null;
      const summary = target?.closest("summary");
      if (!summary) return;

      const details = summary.closest<HTMLDetailsElement>("[data-faq-item]");
      if (!details || details.parentElement !== event.currentTarget) return;

      // With JavaScript the measured animation owns the transition; without it
      // this handler does not exist and the native disclosure still works.
      event.preventDefault();
      toggle(details);
    },
    [toggle],
  );

  useGSAP(
    () => {
      const root = rootRef.current;
      if (!root) return;

      getScrollTrigger();
      const mm = gsap.matchMedia();
      const rows = gsap.utils.toArray<HTMLElement>("[data-faq-row]", root);

      if (process.env.NODE_ENV !== "production") {
        window.__serviceFaq = {
          triggers: () =>
            getScrollTrigger()
              .getAll()
              .filter((trigger) => {
                const element = trigger.trigger;
                return element instanceof Element && root.contains(element);
              }).length,
          total: () => getScrollTrigger().getAll().length,
          open: () =>
            Array.from(root.querySelectorAll<HTMLDetailsElement>("[data-faq-item]"))
              .filter((details) => details.open)
              .map((details) => details.id),
        };
      }

      mm.add("(prefers-reduced-motion: no-preference)", () => {
        root.dataset.faqMotion = "on";

        const reveal = gsap.utils.toArray<HTMLElement>(
          "[data-faq-reveal]",
          root,
        );
        const artNode = root.querySelector<HTMLElement>("[data-faq-art]");
        const staged = artNode ? [...reveal, artNode] : reveal;

        // A section already inside the trigger zone (deep link, restored scroll)
        // is left complete rather than rewound and replayed.
        if (
          root.getBoundingClientRect().top >=
          window.innerHeight * ENTRANCE_START
        ) {
          const timeline = gsap.timeline({
            scrollTrigger: {
              trigger: root,
              start: `top ${ENTRANCE_START * 100}%`,
              once: true,
            },
          });

          timeline
            .from(reveal, {
              y: 24,
              autoAlpha: 0,
              duration: 0.6,
              stagger: 0.07,
              ease: "power3.out",
            })
            .from(
              rows,
              {
                y: 18,
                autoAlpha: 0,
                duration: 0.5,
                stagger: 0.06,
                ease: "power3.out",
              },
              "-=0.28",
            );

          if (artNode) {
            timeline.from(
              artNode,
              {
                y: 22,
                autoAlpha: 0,
                scale: 0.97,
                duration: 0.75,
                ease: "power3.out",
              },
              "-=0.5",
            );
          }

          const complete = () => timeline.progress(1);
          root.addEventListener("focusin", complete);

          window.requestAnimationFrame(() => scheduleRefresh());
          document.fonts?.ready
            .then(() => scheduleRefresh())
            .catch(() => {});

          return () => {
            root.removeEventListener("focusin", complete);
            timeline.scrollTrigger?.kill();
            timeline.kill();
            gsap.set(staged, {
              clearProps: "opacity,visibility,transform",
            });
            delete root.dataset.faqMotion;
            scheduleRefresh();
          };
        }

        return () => {
          delete root.dataset.faqMotion;
        };
      });

      mm.add("(prefers-reduced-motion: reduce)", () => {
        root.dataset.faqMotion = "off";
        return () => {
          delete root.dataset.faqMotion;
        };
      });

      return () => {
        mm.revert();
        gsap.killTweensOf(root.querySelectorAll("[data-faq-answer]"));
        if (process.env.NODE_ENV !== "production") {
          delete window.__serviceFaq;
        }
      };
    },
    { scope: rootRef },
  );

  return (
    <div ref={rootRef} data-faq-grid>
      <div data-faq-intro>
        <p data-faq-reveal data-faq-eyebrow>
          {eyebrow}
        </p>

        <h2 id="service-faq-title" data-faq-reveal data-faq-title>
          <span data-faq-title-line>{headingLead}</span>{" "}
          <span data-faq-title-line>
            {headingTail}
            <span data-faq-stop>.</span>
          </span>
        </h2>

        <p data-faq-reveal data-faq-support>
          {support}
        </p>

        {art}

        <p data-faq-reveal data-faq-caption>
          {caption}
        </p>
      </div>

      <div data-faq-list onClick={handleClick}>
        {items.map((item, index) => (
          <details
            key={item.id}
            id={`faq-${item.id}`}
            data-faq-item
            data-faq-row
            data-faq-state={index === 0 ? "open" : "closed"}
            open={index === 0}
          >
            <summary data-faq-summary>
              <span data-faq-index aria-hidden="true">
                {pad(index + 1)}
              </span>
              <h3 data-faq-question>{item.question}</h3>
              <span data-faq-icon aria-hidden="true">
                <span />
                <span />
              </span>
            </summary>

            <div data-faq-answer>
              <div data-faq-answer-inner>
                <p>{item.answer}</p>

                {item.destination ? (
                  <Link data-faq-link href={item.destination.href}>
                    {item.destination.label}
                    <svg viewBox="0 0 10 10" aria-hidden="true">
                      <path
                        d="M1 9 9 1M3.5 1H9v5.5"
                        fill="none"
                        stroke="currentColor"
                        strokeWidth="1.3"
                        strokeLinecap="square"
                      />
                    </svg>
                  </Link>
                ) : null}
              </div>
            </div>
          </details>
        ))}
      </div>
    </div>
  );
}
