import { ServiceHeroMotion } from "./service-hero-motion";
import { ServiceOrbit } from "./service-orbit";

/**
 * DEL-SVC-A1 — Creative Spectrum hero.
 *
 * One semantic H1, an oversized editorial measure on the left and the orbital
 * sculpture on the right. The copy is the owner's approved hero copy; nothing is
 * added. On phones the grid re-orders to headline -> sculpture -> supporting
 * copy through grid areas only, so the DOM stays in reading order.
 */
export function ServiceHero() {
  return (
    <ServiceHeroMotion>
      <section data-svc-hero aria-labelledby="services-title">
        <div data-svc-shell>
          <div data-svc-hero-grid>
            <p data-svc-eyebrow>Creative Cat / Our expertise</p>

            <h1 id="services-title" data-svc-title>
              <span data-svc-line>Creativity</span>{" "}
              <span data-svc-line>knows no</span>{" "}
              <span data-svc-line>
                limits<span data-svc-stop>.</span>
              </span>
            </h1>

            <ServiceOrbit />

            <div data-svc-support-block>
              <p data-svc-label>Strategy / Design / Technology / Growth</p>
              <p data-svc-support>
                From defining who you are to building what comes next.
              </p>
            </div>
          </div>
        </div>
      </section>
    </ServiceHeroMotion>
  );
}
