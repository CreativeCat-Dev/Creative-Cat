import type { MouseEvent } from "react";
import type { Testimonial } from "./testimonials.data";

type TestimonialCardProps = {
  testimonial: Testimonial;
  index: number;
  total: number;
  fixture: boolean;
  onPlay: (testimonial: Testimonial, trigger: HTMLElement | null) => void;
};

/**
 * One editorial testimonial. The media column is optional: a text-only record
 * gets the single-column composition instead of an empty portrait well or a
 * play control for a video that does not exist.
 *
 * The play control is a real anchor to the video file. With JavaScript it opens
 * the accessible dialog; without JavaScript it opens the video directly, so the
 * client's own media is never hidden behind script.
 */
export function TestimonialCard({
  testimonial,
  index,
  total,
  fixture,
  onPlay,
}: TestimonialCardProps) {
  const { logo, video, portrait } = testimonial;
  const media = video ? "video" : portrait ? "image" : "none";
  const poster = video?.poster ?? portrait?.src;
  const posterAlt = video?.posterAlt ?? portrait?.alt ?? "";
  const relatedProject = testimonial.relatedProject;

  const handlePlay = (event: MouseEvent<HTMLAnchorElement>) => {
    if (!video) return;
    event.preventDefault();
    onPlay(testimonial, event.currentTarget);
  };

  return (
    <article
      data-tt-card
      data-media={media}
      aria-label={
        total > 1 ? `Testimonial ${index + 1} of ${total}` : "Testimonial"
      }
    >
      <div data-tt-copy>
        <div data-tt-logo>
          {logo.src ? (
            <img
              src={logo.src}
              alt={logo.label}
              width={logo.width}
              height={logo.height}
              data-mono={logo.mono ? "true" : undefined}
              loading="lazy"
              decoding="async"
            />
          ) : (
            <span data-tt-logo-word>{logo.label}</span>
          )}
        </div>

        <span data-tt-mark aria-hidden="true">
          &ldquo;
        </span>

        <figure data-tt-figure>
          <blockquote data-tt-quote>
            <p>{testimonial.quote}</p>
          </blockquote>

          <figcaption data-tt-attrib>
            <span data-tt-rule aria-hidden="true" />
            <p data-tt-name>{testimonial.clientName}</p>
            <p data-tt-role>
              {testimonial.designation}
              <span aria-hidden="true">, </span>
              {testimonial.company}
              {testimonial.location ? (
                <>
                  <span aria-hidden="true"> &middot; </span>
                  {testimonial.location}
                </>
              ) : null}
            </p>
            {relatedProject ? (
              <a data-tt-project href={relatedProject.href}>
                {relatedProject.label}
                <svg viewBox="0 0 10 10" aria-hidden="true">
                  <path
                    d="M1 9 9 1M3.5 1H9v5.5"
                    fill="none"
                    stroke="currentColor"
                    strokeWidth="1.3"
                    strokeLinecap="square"
                  />
                </svg>
              </a>
            ) : null}
          </figcaption>
        </figure>
      </div>

      {media !== "none" ? (
        <div data-tt-media>
          <div data-tt-media-frame>
            {poster ? (
              <img
                data-tt-media-image
                src={poster}
                alt={posterAlt}
                width={video ? undefined : portrait?.width}
                height={video ? undefined : portrait?.height}
                loading="lazy"
                decoding="async"
              />
            ) : (
              <span data-tt-media-word>{testimonial.company}</span>
            )}

            {fixture ? (
              <span data-tt-fixture-badge aria-hidden="true">
                Fixture
              </span>
            ) : null}

            {video ? (
              <a
                data-tt-play
                href={video.src}
                aria-label={
                  fixture
                    ? `Play development fixture video for ${testimonial.clientName}`
                    : `Play ${testimonial.clientName} testimonial video`
                }
                onClick={handlePlay}
              >
                <svg viewBox="0 0 24 24" aria-hidden="true">
                  <path d="M8 5.2 19 12 8 18.8Z" fill="currentColor" />
                </svg>
              </a>
            ) : null}
          </div>
        </div>
      ) : null}
    </article>
  );
}
