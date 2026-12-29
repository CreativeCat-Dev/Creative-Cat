import {
  ABOUT_PRINCIPLES,
  ABOUT_PRINCIPLES_EYEBROW,
  ABOUT_PRINCIPLES_HEADING,
} from "./about.content";
import { AboutPrinciplesMotion } from "./about-principles-motion";

/**
 * DEL-ABOUT-A — Curiosity, Character, Craft.
 *
 * Three editorial columns with a coral index, a thin top rule and a diagonal
 * offset on desktop. They are proposed qualitative brand statements, not
 * operational policies; no information depends on hover.
 */

export function AboutPrinciples() {
  return (
    <section
      id="about-principles"
      data-about-principles
      aria-labelledby="about-principles-title"
    >
      <AboutPrinciplesMotion>
        <div data-about-shell>
          <div data-about-principles-head>
            <p data-about-eyebrow>{ABOUT_PRINCIPLES_EYEBROW}</p>
            <h2 id="about-principles-title" data-about-principles-heading>
              {ABOUT_PRINCIPLES_HEADING}
            </h2>
          </div>

          <ol data-about-principles-grid>
            {ABOUT_PRINCIPLES.map((principle) => (
              <li key={principle.title} data-about-principle>
                <span data-about-principle-index>{principle.index}</span>
                <h3 data-about-principle-title>{principle.title}</h3>
                <p data-about-principle-body>{principle.body}</p>
              </li>
            ))}
          </ol>
        </div>
      </AboutPrinciplesMotion>
    </section>
  );
}
