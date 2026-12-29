import Image from "next/image";
import Link from "next/link";
import { getService } from "@/lib/services";
import { CapabilityExplorer } from "./capability-explorer";
import {
  getPublishedCapabilities,
  type ServiceChapter as ServiceChapterData,
} from "./service-chapter.data";
import { ServiceChapterMotion } from "./service-chapter-motion";

/**
 * DEL-SVC-A2/A3 / DEL-SVC-A4.1 — one editorial service chapter.
 *
 * The chapter is rendered on the server from `service-chapter.data.ts` and the
 * canonical `lib/services.ts` record, so the title, route and artwork cannot
 * drift from the rest of the site. The only client code is the capability
 * disclosure and the scoped entrance/artwork wrapper around it.
 *
 * Publication boundary: `getPublishedCapabilities` filters out every record the
 * owner has not confirmed against the canonical catalogue, so pending records
 * stay in the content model but never reach the client bundle or the public
 * HTML. The `<noscript>` list below is the complete static disclosure fallback:
 * with scripting off, the interactive list is hidden by CSS and every published
 * title and description stays readable in semantic order.
 *
 * DOM order is heading -> introduction -> artwork -> capabilities -> destination.
 * The section carries its stable chapter id (`brand-design`, `web-development`,
 * …) so a direct hash entry can land on it with navbar clearance.
 *
 * DEL-SVC-A5: a chapter with `layout: "compact"` renders the subsection band
 * instead of the two-column grid. It keeps the same head, H3 and intro, and the
 * parent-service link, but does not render a figure or a capability list, so the
 * Mobile Applications subsection cannot repeat the Web cover or reserve ~993px
 * for content it does not publish.
 */

const pad2 = (value: number) => String(value).padStart(2, "0");

function Arrow() {
  return (
    <svg viewBox="0 0 10 10" aria-hidden data-svc-chapter-link-glyph>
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

export function ServiceChapter({ chapter }: { chapter: ServiceChapterData }) {
  const service = getService(chapter.serviceId);
  if (!service) {
    // The data module already guards this at import time; the check keeps the
    // render honest for TypeScript without a non-null assertion.
    return null;
  }

  const capabilities = getPublishedCapabilities(chapter);
  const image = chapter.image ?? service.image;
  const titleId = `svc-chapter-${chapter.id}-title`;
  const Heading = chapter.level === 3 ? "h3" : "h2";
  const compact = chapter.layout === "compact";

  return (
    <ServiceChapterMotion artwork={chapter.artwork}>
      <section
        id={chapter.id}
        data-svc-chapter
        data-chapter-id={chapter.id}
        data-artwork={chapter.artwork}
        data-level={chapter.level}
        data-layout={compact ? "compact" : undefined}
        aria-labelledby={titleId}
      >
        <div data-svc-chapter-head>
          <span data-svc-chapter-index aria-hidden>
            {pad2(chapter.order)}
          </span>
          <span data-svc-chapter-discipline>{chapter.discipline}</span>
        </div>

        {compact ? (
          /*
           * DEL-SVC-A5 — compact transitional subsection.
           *
           * Mobile Applications belongs to the canonical Web & App Development
           * service but has no published capability and no dedicated artwork.
           * A full two-column chapter would repeat the Web cover and hold ~993px
           * for one sentence, so the subsection keeps its anchor, H3, discipline
           * and intro in a single typographic band. The parent-service link is
           * the only destination: no substitute artwork, no repeated cover and
           * no invented capability rows.
           */
          <div data-svc-chapter-compact>
            <Heading id={titleId} data-svc-chapter-title>
              {chapter.heading}
            </Heading>

            <div data-svc-chapter-compact-body>
              <p data-svc-chapter-intro>{chapter.intro}</p>

              <Link
                href={service.href}
                data-svc-chapter-link
                data-svc-chapter-parent-link
              >
                <span>Part of {service.title}</span>
                <Arrow />
              </Link>
            </div>
          </div>
        ) : (
          <div data-svc-chapter-grid>
            <div data-svc-chapter-copy>
              <Heading id={titleId} data-svc-chapter-title>
                {chapter.heading}
              </Heading>
              <p data-svc-chapter-intro>{chapter.intro}</p>
            </div>

            <figure data-svc-chapter-figure>
              <div data-svc-chapter-frame>
                <div data-svc-chapter-media>
                  <Image
                    src={image.src}
                    alt={image.alt}
                    width={image.width}
                    height={image.height}
                    sizes="(min-width: 1024px) 52vw, (min-width: 640px) 80vw, 92vw"
                    loading="lazy"
                  />
                </div>
              </div>
            </figure>

            <div data-svc-chapter-caps>
              {capabilities.length > 0 ? (
                <>
                  <CapabilityExplorer
                    chapterId={chapter.id}
                    capabilities={capabilities}
                    subject={service.title}
                  />

                  {/*
                    No-scripting disclosure. The browser does not render this when
                    JavaScript is enabled, so it never duplicates the interactive
                    list for normal visitors; `@media (scripting: none)` hides the
                    interactive list and reveals this complete static copy.
                  */}
                  <noscript>
                    <ul
                      data-svc-caps-static
                      aria-label={`${service.title} capabilities`}
                    >
                      {capabilities.map((capability, index) => (
                        <li key={capability.id} data-svc-caps-static-item>
                          <span data-svc-caps-static-index aria-hidden>
                            {pad2(index + 1)}
                          </span>
                          <div data-svc-caps-static-body>
                            <p data-svc-caps-static-title>{capability.title}</p>
                            <p data-svc-caps-static-desc>
                              {capability.description}
                            </p>
                          </div>
                        </li>
                      ))}
                    </ul>
                  </noscript>
                </>
              ) : null}

              <Link href={service.href} data-svc-chapter-link>
                <span>Explore {service.title}</span>
                <Arrow />
              </Link>
            </div>
          </div>
        )}
      </section>
    </ServiceChapterMotion>
  );
}
