import {
  ABOUT_HERO_CUE,
  ABOUT_HERO_DISCIPLINES,
  ABOUT_HERO_EYEBROW,
  ABOUT_HERO_STUDIO,
  ABOUT_HERO_SUPPORT,
  ABOUT_HERO_TITLE_LINES,
} from "./about.content";
import { AboutHeroFilm } from "./about-hero-film";
import { AboutHeroMotion } from "./about-hero-motion";
import { getAboutHeroMedia } from "./about-hero.assets.server";

/**
 * DEL-ABOUT-A / DEL-ABOUT-MEDIA / DEL-ABOUT-MEDIA-SCROLL — Human × Cat.
 *
 * Bottom-aligned editorial hero: eyebrow at the top left, oversized Clash
 * Display headline at the bottom left, support and metadata at the bottom
 * right. The delivered landscape film sits in the upper band inside a 16:9
 * frame, above the headline rather than behind it. When no film exists the
 * approved still (if any) or the code-native optical plate below takes its
 * place; the plate never overlays real footage.
 *
 * The outer runway is inert until the client confirms the scroll experience is
 * eligible. At that point the motion wrapper becomes a native sticky stage and
 * the runway grows to twice the viewport; without JavaScript, reduced motion or
 * Save-Data there is no added corridor.
 *
 * The plate is deliberately abstract. It is a pearl halo, two facing arcs and a
 * coral bridge across the gap, not a drawn hand or paw: a crude illustration
 * must never pretend to be the production film.
 */

function AboutHeroPlate() {
  return (
    <svg
      data-about-hero-plate
      className="about-hero-plate"
      viewBox="0 0 1200 760"
      aria-hidden="true"
      focusable="false"
    >
      <defs>
        <radialGradient id="about-hero-halo" cx="50%" cy="50%" r="50%">
          <stop offset="0%" stopColor="var(--about-plate-core)" />
          <stop offset="58%" stopColor="var(--about-plate-mid)" />
          <stop offset="100%" stopColor="var(--about-plate-edge)" stopOpacity="0" />
        </radialGradient>
        <radialGradient id="about-hero-glow" cx="50%" cy="50%" r="50%">
          <stop offset="0%" stopColor="var(--about-plate-glow)" />
          <stop offset="100%" stopColor="var(--about-plate-glow)" stopOpacity="0" />
        </radialGradient>
      </defs>

      <line
        x1="80"
        y1="300"
        x2="1120"
        y2="300"
        stroke="var(--about-plate-line)"
        strokeOpacity="0.26"
      />

      <circle cx="600" cy="300" r="330" fill="url(#about-hero-glow)" />
      <circle cx="600" cy="300" r="240" fill="url(#about-hero-halo)" />

      <circle
        cx="600"
        cy="300"
        r="232"
        fill="none"
        stroke="var(--about-plate-line)"
        strokeWidth="1.3"
      />
      <circle
        cx="600"
        cy="300"
        r="170"
        fill="none"
        stroke="var(--about-plate-line)"
        strokeWidth="0.9"
        strokeDasharray="1.5 12"
        strokeOpacity="0.72"
      />

      {/* The ring opens at the bottom centre, where the two presences meet. */}
      <path
        d="M600 68 A232 232 0 0 0 559.7 528.5"
        fill="none"
        stroke="var(--about-plate-wine)"
        strokeWidth="1.6"
        strokeLinecap="round"
        strokeOpacity="0.75"
      />
      <path
        d="M600 68 A232 232 0 0 1 640.3 528.5"
        fill="none"
        stroke="var(--about-plate-line)"
        strokeWidth="1.6"
        strokeLinecap="round"
        strokeOpacity="0.9"
      />

      <path
        data-about-hero-link
        className="about-hero-link"
        d="M565 528.5 H635"
        pathLength={1}
        fill="none"
        stroke="var(--primary)"
        strokeWidth="2"
        strokeLinecap="round"
      />
      <circle cx="565" cy="528.5" r="3.2" fill="var(--primary)" />
      <circle cx="635" cy="528.5" r="3.2" fill="var(--primary)" />
      <circle cx="600" cy="528.5" r="2.2" fill="var(--primary)" opacity="0.72" />
    </svg>
  );
}

export function AboutHero() {
  const media = getAboutHeroMedia();
  const lastLine = ABOUT_HERO_TITLE_LINES.length - 1;

  return (
    <div data-about-hero-runway>
      <AboutHeroMotion>
        <section
          data-about-hero
          data-hero-media={media.film || media.poster ? "" : undefined}
          aria-labelledby="about-title"
        >
          {media.film ? (
            <AboutHeroFilm assets={media.film} />
          ) : (
            <div data-about-hero-stage aria-hidden="true">
              {media.poster ? (
                <div data-about-hero-media-frame>
                  <picture
                    data-about-hero-poster
                    data-static
                    className="about-hero-poster"
                  >
                    {media.poster.mobile ? (
                      <source
                        media="(max-width: 767px)"
                        srcSet={media.poster.mobile}
                      />
                    ) : null}
                    <img
                      src={media.poster.desktop}
                      alt=""
                      loading="eager"
                      decoding="async"
                      fetchPriority="high"
                    />
                  </picture>
                </div>
              ) : (
                <div data-about-hero-plate-frame>
                  <AboutHeroPlate />
                </div>
              )}
            </div>
          )}

          <div data-about-hero-scrim="top" aria-hidden="true" />
          <div data-about-hero-scrim="bottom" aria-hidden="true" />

          <div data-about-shell data-about-hero-inner>
            <p data-about-hero-eyebrow>{ABOUT_HERO_EYEBROW}</p>

            <div data-about-hero-foot>
              <h1 id="about-title" data-about-hero-title>
                {ABOUT_HERO_TITLE_LINES.map((line, index) => (
                  <span key={line} data-about-hero-line>
                    {line}
                    {index < lastLine ? " " : null}
                    {index === lastLine ? <span data-about-stop>.</span> : null}
                  </span>
                ))}
              </h1>

              <div data-about-hero-meta>
                <p data-about-hero-support>{ABOUT_HERO_SUPPORT}</p>
                <p data-about-label>{ABOUT_HERO_STUDIO}</p>
                <p data-about-label>{ABOUT_HERO_DISCIPLINES}</p>

                <a href="#inside-our-imagination" data-about-cue>
                  <span>{ABOUT_HERO_CUE}</span>
                  <svg viewBox="0 0 14 24" aria-hidden="true" focusable="false">
                    <path
                      d="M7 1v20M2 15l5 6 5-6"
                      fill="none"
                      stroke="currentColor"
                      strokeWidth="1.3"
                      strokeLinecap="square"
                    />
                  </svg>
                </a>
              </div>
            </div>
          </div>
        </section>
      </AboutHeroMotion>
    </div>
  );
}
