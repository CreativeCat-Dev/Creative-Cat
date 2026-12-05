import { Fragment } from "react";
import {
  ABOUT_PHILOSOPHY_EYEBROW,
  ABOUT_PHILOSOPHY_HEADING,
  ABOUT_PHILOSOPHY_SUPPORT,
} from "./about.content";
import { AboutPhilosophyMotion } from "./about-philosophy-motion";

/**
 * DEL-ABOUT-B — Our Creative Philosophy.
 *
 * One semantic H2 in a wine surface. The sentence is split into word spans only
 * to stagger the entrance; each word is rendered once, in order, so the
 * accessible name is identical to the source copy. The closing period is the
 * single coral punctuation mark.
 *
 * No CTA is added: the shared footer already carries the closing conversion.
 */

const WORDS = ABOUT_PHILOSOPHY_HEADING.split(" ");

function SupportingLine() {
  const match = /^(.*?)([.!?])$/.exec(ABOUT_PHILOSOPHY_SUPPORT);

  if (!match) return <>{ABOUT_PHILOSOPHY_SUPPORT}</>;

  return (
    <>
      {match[1]}
      <span data-about-philosophy-stop>{match[2]}</span>
    </>
  );
}

export function AboutPhilosophy() {
  return (
    <section
      id="about-philosophy"
      data-about-philosophy
      data-header-surface="dark"
      aria-labelledby="about-philosophy-title"
    >
      <AboutPhilosophyMotion>
        <div data-about-shell>
          <div data-about-philosophy-inner>
            <div data-about-philosophy-head>
              <p data-about-philosophy-eyebrow>{ABOUT_PHILOSOPHY_EYEBROW}</p>
              <span data-about-philosophy-rule aria-hidden />
            </div>

            <h2 id="about-philosophy-title" data-about-philosophy-title>
              {WORDS.map((word, index) => (
                <Fragment key={`${word}-${index}`}>
                  <span data-about-philosophy-word>{word}</span>
                  {index < WORDS.length - 1 ? " " : null}
                </Fragment>
              ))}
            </h2>

            <p data-about-philosophy-support>
              <SupportingLine />
            </p>
          </div>
        </div>
      </AboutPhilosophyMotion>
    </section>
  );
}
