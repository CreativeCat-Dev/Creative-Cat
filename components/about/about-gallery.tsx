import Image from "next/image";
import Link from "next/link";
import {
  ABOUT_GALLERY_ALL,
  ABOUT_GALLERY_EYEBROW,
  ABOUT_GALLERY_HEADING,
  ABOUT_GALLERY_SUPPORT,
} from "./about.content";
import { ABOUT_GALLERY_ITEMS } from "./about-gallery.data";
import { AboutGalleryMotion } from "./about-gallery-motion";

/**
 * DEL-ABOUT-B — Beyond the Ordinary.
 *
 * A floating editorial edit of five canonical projects, not a second project
 * catalogue and not another archive grid. Names, categories, cover URLs and
 * destinations all come from `lib/work.ts`; this component only places them.
 *
 * Every project is one semantic link over a figure whose artwork keeps its
 * intrinsic aspect ratio. The caption is always visible over a restrained
 * scrim, so touch users never need hover to understand a panel. All five links
 * and the Work destination are in the server HTML before any motion runs.
 *
 * Transform ownership:
 *
 *   1. `[data-about-gallery-item]`  — static CSS layout rotation.
 *   2. `[data-about-gallery-scroll]` — GSAP differential vertical drift.
 *   3. `[data-about-gallery-tilt]`   — event-driven pointer tilt only.
 *
 * No wrapper writes another wrapper's transform, so a pointer leave can never
 * overwrite the scroll position.
 */

function ArrowIcon() {
  return (
    <svg viewBox="0 0 10 10" aria-hidden focusable="false">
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

export function AboutGallery() {
  return (
    <section
      id="beyond-the-ordinary"
      data-about-gallery
      data-header-surface="inherit"
      aria-labelledby="about-gallery-title"
    >
      <AboutGalleryMotion>
        <div data-about-shell>
          <div data-about-gallery-measure>
            <div data-about-gallery-head>
              <div data-about-gallery-intro>
                <p data-about-eyebrow>{ABOUT_GALLERY_EYEBROW}</p>
                <h2 id="about-gallery-title" data-about-gallery-title>
                  {ABOUT_GALLERY_HEADING}
                </h2>
              </div>

              <div data-about-gallery-aside>
                <p data-about-gallery-support>{ABOUT_GALLERY_SUPPORT}</p>
                <Link href="/work" data-about-gallery-all>
                  <span>{ABOUT_GALLERY_ALL}</span>
                  <span data-about-gallery-all-icon aria-hidden>
                    <ArrowIcon />
                  </span>
                </Link>
              </div>
            </div>

            <ul data-about-gallery-field>
              {ABOUT_GALLERY_ITEMS.map(({ project, entry, index, wide }) => (
                <li
                  key={project.slug}
                  data-about-gallery-item
                  data-slot={entry.slot}
                  data-shape={wide ? "wide" : "square"}
                >
                  <div data-about-gallery-scroll>
                    <div data-about-gallery-tilt>
                      <Link
                        href={project.href ?? "/work"}
                        data-about-gallery-link
                        aria-label={`View ${project.name} project`}
                      >
                        <figure data-about-gallery-frame>
                          <Image
                            src={project.src}
                            alt=""
                            width={project.width}
                            height={project.height}
                            sizes={entry.sizes}
                            draggable={false}
                          />
                          <figcaption data-about-gallery-caption>
                            <span data-about-gallery-index>{index}</span>
                            <div data-about-gallery-text>
                              <h3 data-about-gallery-name>{project.name}</h3>
                              {project.category ? (
                                <span data-about-gallery-category>
                                  {project.category}
                                </span>
                              ) : null}
                            </div>
                            <span data-about-gallery-arrow aria-hidden>
                              <ArrowIcon />
                            </span>
                          </figcaption>                        </figure>
                      </Link>
                    </div>
                  </div>
                </li>
              ))}
            </ul>
          </div>
        </div>
      </AboutGalleryMotion>
    </section>
  );
}
