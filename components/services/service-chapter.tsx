import Image from "next/image";
import Link from "next/link";
import { getService } from "@/lib/services";
import { CapabilityExplorer } from "./capability-explorer";
import type { ServiceChapter as ServiceChapterData } from "./service-chapter.data";
import { ServiceChapterMotion } from "./service-chapter-motion";

/**
 * DEL-SVC-A2/A3 — one editorial service chapter.
 *
 * The chapter is rendered on the server from `service-chapter.data.ts` and the
 * canonical `lib/services.ts` record, so the title, route and artwork cannot
 * drift from the rest of the site. The only client code is the capability
 * disclosure and the scoped entrance/artwork wrapper around it.
 *
 * DOM order is heading -> introduction -> artwork -> capabilities -> destination.
 * Desktop places the artwork with grid areas, so the visual alternation never
 * changes what a screen reader or a phone reads first.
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

  const image = chapter.image ?? service.image;
  const titleId = `svc-chapter-${chapter.id}-title`;
  const Heading = chapter.level === 3 ? "h3" : "h2";

  return (
    <ServiceChapterMotion artwork={chapter.artwork}>
      <section
        data-svc-chapter
        data-chapter-id={chapter.id}
        data-artwork={chapter.artwork}
        data-level={chapter.level}
        aria-labelledby={titleId}
      >
        <div data-svc-chapter-head>
          <span data-svc-chapter-index aria-hidden>
            {pad2(chapter.order)}
          </span>
          <span data-svc-chapter-discipline>{chapter.discipline}</span>
        </div>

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
            <CapabilityExplorer
              chapterId={chapter.id}
              capabilities={chapter.capabilities}
              subject={service.title}
            />

            <Link href={service.href} data-svc-chapter-link>
              <span>Explore {service.title}</span>
              <Arrow />
            </Link>
          </div>
        </div>
      </section>
    </ServiceChapterMotion>
  );
}
