"use client";

import { useRef } from "react";
import { CapabilityCard } from "./capability-card";
import { CAPABILITIES } from "./capabilities.data";
import { useCapabilitiesMotion } from "./capabilities-motion";
import "./capabilities.css";

/**
 * DEL-03 — End-to-End Digital Capabilities.
 *
 * Sits immediately after the hero and its kinetic service ribbon, before Next
 * Level Projects. The introduction is compact and editorial; the six cards are
 * the only interactive surface. The static server HTML contains every title,
 * description and capability, so the section is complete before hydration, with
 * reduced motion and without JavaScript.
 */
export function Capabilities() {
  const rootRef = useRef<HTMLElement>(null);
  useCapabilitiesMotion(rootRef);

  return (
    <section
      ref={rootRef}
      data-capabilities
      data-header-surface="inherit"
      aria-labelledby="capabilities-title"
    >
      <div data-cap-shell>
        <header data-cap-intro>
          <div data-cap-intro-main>
            <p data-cap-eyebrow>What we do / Our expertise</p>
            <h2 id="capabilities-title" data-cap-title>
              End-to-end digital capabilities
              <span data-cap-stop>.</span>
            </h2>
          </div>
          <p data-cap-support>
            From the first spark of an idea to the experience your audience
            remembers.
          </p>
        </header>

        <ul data-cap-grid>
          {CAPABILITIES.map((capability) => (
            <CapabilityCard key={capability.id} capability={capability} />
          ))}
        </ul>
      </div>
    </section>
  );
}
