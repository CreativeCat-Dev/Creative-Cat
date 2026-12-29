/**
 * DEL-SVC-A4.4 — "Curiosity is welcome." / Services FAQ.
 *
 * Server shell. The content model resolves the published records and passes only
 * those to the client disclosure component; pending records stay in the
 * server-only data module and never reach the public HTML or the client bundle.
 *
 * The section returns null when nothing is publishable, so the page can move
 * straight from Expertise in Action (or the shared testimonials) to the footer
 * without reserving an empty band.
 */

import {
  FAQ_CAPTION,
  FAQ_EYEBROW,
  FAQ_HEADING_LEAD,
  FAQ_HEADING_TAIL,
  FAQ_SUPPORT,
  getPublishedFaq,
} from "./service-faq.data";
import { ServiceFaqAccordion } from "./service-faq-accordion";
import { ServiceFaqArt } from "./service-faq-art";
import "./service-faq.css";

export function ServiceFaq() {
  const items = getPublishedFaq();
  if (items.length === 0) return null;

  return (
    <section
      data-service-faq
      data-header-surface="inherit"
      aria-labelledby="service-faq-title"
    >
      <div data-svc-shell>
        <div data-faq-inner>
          <ServiceFaqAccordion
            eyebrow={FAQ_EYEBROW}
            headingLead={FAQ_HEADING_LEAD}
            headingTail={FAQ_HEADING_TAIL}
            support={FAQ_SUPPORT}
            caption={FAQ_CAPTION}
            items={items}
            art={<ServiceFaqArt />}
          />
        </div>
      </div>
    </section>
  );
}
