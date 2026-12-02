"use client";

import { useRef, useState } from "react";
import { ProcessArt } from "./service-process-art";
import { PROCESS_STAGES } from "./service-process.data";
import { useServiceProcessMotion } from "./service-process-motion";

/**
 * DEL-SVC-A4.1 — the interactive Creative Thread.
 *
 * The section's static composition is rendered by the server component. This
 * client component adds the scrubbed thread, the five accessible stage tabs and
 * the active-stage panel/illustration. It is hidden below 768px and when
 * scripting is off, where the server-rendered static process list takes over.
 *
 * State policy: `activeIndex` changes only when the derived stage actually
 * changes, never on every animation frame. ScrollTrigger writes the thread's
 * stroke offset directly; manual selection owns the thread only until the
 * visitor crosses a different scroll-stage boundary. The panel and illustration
 * are two separate GSAP tweens, each with overwrite protection, so rapid
 * selection leaves no stale content and no overlapping timelines.
 */

const pad2 = (value: number) => String(value).padStart(2, "0");

export function ServiceProcessInteractive() {
  const rootRef = useRef<HTMLDivElement>(null);
  const threadRef = useRef<HTMLDivElement>(null);
  const activePathRef = useRef<SVGPathElement>(null);
  const tablistRef = useRef<HTMLDivElement>(null);
  const stageRef = useRef<HTMLDivElement>(null);
  const visualRef = useRef<HTMLDivElement>(null);
  const [activeIndex, setActiveIndex] = useState(0);

  useServiceProcessMotion({
    rootRef,
    threadRef,
    activePathRef,
    tablistRef,
    stageRef,
    visualRef,
    activeIndex,
    setActiveIndex,
  });

  return (
    <div ref={rootRef} data-proc-interactive>
      <div ref={threadRef} data-proc-thread>
        <div data-proc-thread-visual>
          <svg
            data-proc-thread-svg
            viewBox="0 0 1000 160"
            aria-hidden="true"
            focusable="false"
          >
            <path
              data-proc-thread-track
              d="M0 100C33 100 67 100 100 100C166 100 234 50 300 50C366 50 434 100 500 100C566 100 634 50 700 50C766 50 834 100 900 100C933 100 967 100 1000 100"
            />
            <path
              ref={activePathRef}
              data-proc-thread-active
              d="M100 100C166 100 234 50 300 50C366 50 434 100 500 100C566 100 634 50 700 50C766 50 834 100 900 100"
              pathLength={1}
              strokeDasharray="1"
              strokeDashoffset="1"
            />
          </svg>

          <div
            ref={tablistRef}
            data-proc-tabs
            role="tablist"
            aria-label="Creative process stages"
          >
            {PROCESS_STAGES.map((stage, index) => {
              const active = index === activeIndex;
              return (
                <button
                  key={stage.id}
                  type="button"
                  role="tab"
                  id={`process-tab-${stage.id}`}
                  aria-selected={active}
                  aria-controls={`process-panel-${stage.id}`}
                  tabIndex={active ? 0 : -1}
                  data-proc-tab
                  data-proc-index={index}
                  data-active={active}
                >
                  <span data-proc-dot aria-hidden />
                  <span data-proc-label>
                    <span data-proc-label-index aria-hidden>
                      {pad2(stage.order)}
                    </span>
                    <span data-proc-label-title>{stage.title}</span>
                  </span>
                </button>
              );
            })}
          </div>
        </div>
      </div>

      <div data-proc-stage>
        <div ref={stageRef} data-proc-panels>
          {PROCESS_STAGES.map((stage, index) => {
            const active = index === activeIndex;
            return (
              <div
                key={stage.id}
                role="tabpanel"
                id={`process-panel-${stage.id}`}
                aria-labelledby={`process-tab-${stage.id}`}
                data-proc-panel
                data-proc-stage-id={stage.id}
                data-active={active}
                hidden={!active}
              >
                <p
                  data-proc-stage-meta
                  aria-label={`Stage ${stage.order} of ${PROCESS_STAGES.length}`}
                >
                  <span data-proc-stage-index aria-hidden>
                    {pad2(stage.order)}
                  </span>
                  <span data-proc-stage-kicker aria-hidden>
                    of {pad2(PROCESS_STAGES.length)}
                  </span>
                </p>
                <h3 data-proc-stage-title>{stage.title}</h3>
                <p data-proc-stage-desc>{stage.description}</p>
              </div>
            );
          })}
        </div>

        <div ref={visualRef} data-proc-visual aria-hidden="true">
          {PROCESS_STAGES.map((stage, index) => {
            const active = index === activeIndex;
            return (
              <div
                key={stage.id}
                data-proc-art
                data-proc-stage-id={stage.id}
                data-active={active}
                hidden={!active}
              >
                <ProcessArt stage={stage.id} />
              </div>
            );
          })}
          <p data-proc-visual-caption>Abstract process study</p>
        </div>
      </div>
    </div>
  );
}
