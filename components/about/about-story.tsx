import { STUDIO_CARDS } from "@/components/sections/studio/studio.data";
import {
  ABOUT_PRACTICES_EYEBROW,
  ABOUT_PULL_QUOTE,
  ABOUT_STORY_BODY,
  ABOUT_STORY_EYEBROW,
  ABOUT_STORY_HEADING,
  ABOUT_STORY_SUPPORT,
} from "./about.content";
import { AboutStoryMotion } from "./about-story-motion";

/**
 * DEL-ABOUT-A — Inside Our Imagination.
 *
 * The optical connection from the hero resolves into one thin coral line and a
 * ring, then the studio story and the five practice attributes. The practice
 * descriptions come from the canonical studio data rather than a second copy.
 *
 * Every word is in the server HTML before any reveal; the five rows are an
 * editorial index, not the homepage's expanding-card system.
 */

export function AboutStory() {
  return (
    <section
      id="inside-our-imagination"
      data-about-story
      aria-labelledby="about-story-title"
    >
      <AboutStoryMotion>
        <div data-about-shell>
          <div data-about-story-transition aria-hidden="true">
            <svg viewBox="0 0 1200 140" focusable="false">
              <path
                data-about-story-line
                className="about-story-line"
                d="M0 70 H560"
                pathLength={1}
                fill="none"
                stroke="var(--primary)"
                strokeWidth="1.4"
              />
              <path
                data-about-story-line
                className="about-story-line"
                d="M640 70 H1200"
                pathLength={1}
                fill="none"
                stroke="var(--primary)"
                strokeWidth="1.4"
              />
              <g data-about-story-ring>
                <circle
                  cx="600"
                  cy="70"
                  r="36"
                  fill="none"
                  stroke="var(--about-rule-strong)"
                  strokeWidth="1"
                />
                <circle cx="600" cy="70" r="3.4" fill="var(--primary)" />
              </g>
            </svg>
          </div>

          <div data-about-story-intro>
            <div data-about-story-rail>
              <p data-about-eyebrow>{ABOUT_STORY_EYEBROW}</p>
              <h2 id="about-story-title" data-about-story-heading>
                {ABOUT_STORY_HEADING}
              </h2>
            </div>

            <div data-about-story-prose>
              <p>{ABOUT_STORY_BODY}</p>
              <p>{ABOUT_STORY_SUPPORT}</p>
              <blockquote data-about-story-quote>
                <p>{ABOUT_PULL_QUOTE}</p>
              </blockquote>
            </div>
          </div>

          <div data-about-practices>
            <p data-about-eyebrow>{ABOUT_PRACTICES_EYEBROW}</p>

            <ol data-about-practice-list>
              {STUDIO_CARDS.map((card) => (
                <li key={card.title} data-about-practice>
                  <span data-about-practice-index>{card.index}</span>
                  <h3 data-about-practice-title>{card.title}</h3>
                  <p data-about-practice-body>{card.description}</p>
                </li>
              ))}
            </ol>
          </div>
        </div>
      </AboutStoryMotion>
    </section>
  );
}
