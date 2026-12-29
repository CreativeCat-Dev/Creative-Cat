import Link from "next/link";
import { microLabel } from "@/lib/ui";
import { WORK_PROJECTS } from "@/lib/work";
import { SpatialGallery, type SpatialItem } from "./spatial-gallery";
import { WORK_ARCHIVE } from "./work-archive.data";
import "./work-archive.css";

/**
 * The Work archive: an oversized editorial title with a staggered CSS entrance,
 * the spatial gallery (filter, composed project rows, red thread) and an
 * immersive closing statement. Names, links, artwork and categories come from
 * `lib/work.ts`; tags, descriptions and the composition variant come from the
 * archive data. Routes and project data are unchanged.
 */

const TITLE = "Our work";

export function ProjectGallery() {
  const items: SpatialItem[] = WORK_PROJECTS.flatMap((project) => {
    const meta = WORK_ARCHIVE.find((entry) => entry.slug === project.slug);
    if (!meta) return [];
    return [
      {
        slug: project.slug,
        name: project.name,
        href: project.href ?? "/work",
        src: project.src,
        category: project.category,
        objectPosition: project.objectPosition,
        width: project.width,
        height: project.height,
        tags: meta.tags,
        description: meta.description,
        variant: meta.variant,
      },
    ];
  });

  return (
    <div data-work-archive>
      <header data-work-intro>
        <p
          data-work-eyebrow
          className={`flex items-center gap-3 text-muted-foreground ${microLabel}`}
        >
          <span aria-hidden className="size-[7px] rounded-full bg-primary" />
          Selected Work
        </p>

        <div data-work-title-row>
          <h1 id="work-index-title" data-work-title aria-label={`${TITLE}.`}>
            {[...TITLE].map((char, i) => (
              <span key={i} aria-hidden data-wk-char-mask>
                <span data-wk-char style={{ ["--i" as string]: i }}>
                  {char === " " ? "\u00a0" : char}
                </span>
              </span>
            ))}
            <span aria-hidden data-wk-char-mask>
              <span
                data-wk-char
                className="text-primary"
                style={{ ["--i" as string]: TITLE.length }}
              >
                .
              </span>
            </span>
          </h1>
          <p data-work-lede>
            Distinctive ideas. Thoughtful design. Meaningful experiences.
          </p>
        </div>
      </header>

      <SpatialGallery items={items} />

      <section data-work-closing aria-labelledby="work-closing-title">
        <p className={`text-muted-foreground ${microLabel}`}>The next chapter</p>
        <h2 id="work-closing-title" data-work-closing-title>
          Your idea could be next<span className="text-primary">.</span>
        </h2>
        <p data-work-closing-copy>Every great project begins somewhere.</p>
        <Link href="/contact" data-work-closing-cta>
          <span>Start a project</span>
          <span aria-hidden data-work-closing-arrow>
            <svg viewBox="0 0 10 10">
              <path
                d="M1.4 8.6 8.6 1.4M3.2 1.4h5.4v5.4"
                fill="none"
                stroke="currentColor"
                strokeWidth="1.25"
                strokeLinecap="square"
              />
            </svg>
          </span>
        </Link>
      </section>
    </div>
  );
}
