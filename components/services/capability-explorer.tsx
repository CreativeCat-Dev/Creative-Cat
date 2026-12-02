"use client";

import { useRef, useState } from "react";
import { scheduleRefresh } from "@/lib/scroll-trigger";
import type { ChapterCapability } from "./service-chapter.data";

/**
 * DEL-SVC-A2/A3 — the numbered capability list under one service chapter.
 *
 * Every row is a real button: number, label and directional indicator, with an
 * `aria-expanded` state and an `aria-controls` target. One capability stays open
 * per chapter so the page keeps its length; opening another closes the previous
 * one and React state is the only writer, so rapid input cannot leave two panels
 * half-open or a panel orphaned mid-transition.
 *
 * The disclosure is a CSS grid-rows transition on a wrapper that is `inert` while
 * collapsed: the text is not read or focused when closed, and the row height
 * still animates. When JavaScript is unavailable the panels stay collapsed but
 * every capability label and every service destination is still on the page.
 *
 * Expanded content changes the page height, so the shared ScrollTrigger helper
 * refreshes positions once the transition settles instead of on every frame.
 */

const pad2 = (value: number) => String(value).padStart(2, "0");

function Arrow() {
  return (
    <svg viewBox="0 0 10 10" aria-hidden data-svc-cap-arrow-glyph>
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

type CapabilityExplorerProps = {
  chapterId: string;
  capabilities: readonly ChapterCapability[];
  /** Canonical service title, used only for the list's accessible name. */
  subject: string;
};

export function CapabilityExplorer({
  chapterId,
  capabilities,
  subject,
}: CapabilityExplorerProps) {
  const [openId, setOpenId] = useState<string | null>(null);
  const listRef = useRef<HTMLUListElement>(null);

  const panelId = (capabilityId: string) =>
    `${chapterId}-${capabilityId}-panel`;

  const handleKeyDown = (event: React.KeyboardEvent<HTMLUListElement>) => {
    if (event.key !== "Escape" || !openId) return;

    const toggle = listRef.current?.querySelector<HTMLButtonElement>(
      `[data-svc-cap-toggle][aria-controls="${panelId(openId)}"]`,
    );
    setOpenId(null);
    toggle?.focus();
  };

  return (
    <ul
      ref={listRef}
      data-svc-caps
      aria-label={`${subject} capabilities`}
      onKeyDown={handleKeyDown}
    >
      {capabilities.map((capability, index) => {
        const open = openId === capability.id;
        const controls = panelId(capability.id);

        return (
          <li key={capability.id} data-svc-cap-item data-open={open}>
            <button
              type="button"
              data-svc-cap-toggle
              aria-expanded={open}
              aria-controls={controls}
              onClick={() =>
                setOpenId((current) =>
                  current === capability.id ? null : capability.id,
                )
              }
            >
              <span data-svc-cap-index aria-hidden>
                {pad2(index + 1)}
              </span>
              <span data-svc-cap-title>{capability.title}</span>
              <span data-svc-cap-arrow aria-hidden>
                <Arrow />
              </span>
            </button>

            <div
              id={controls}
              data-svc-cap-panel-wrap
              data-open={open}
              inert={!open}
              onTransitionEnd={() => scheduleRefresh()}
            >
              <div data-svc-cap-panel>
                <p>{capability.description}</p>
              </div>
            </div>
          </li>
        );
      })}
    </ul>
  );
}
