import Image from "next/image";
import Link from "next/link";
import { getWorkProject } from "@/lib/work";
import {
  PROOF_CTA,
  PROOF_EYEBROW,
  PROOF_HEADING,
  PROOF_PROJECTS,
  PROOF_SUPPORT,
  type ProofEntry,
} from "./service-proof.data";
import { ServiceProofMotion } from "./service-proof-motion";
import "./service-proof.css";

/**
 * DEL-SVC-A4.2 — "Expertise in Action" / Creative Proof.
 *
 * A compact, asymmetric three-project composition that sits after the Creative
 * Thread and immediately before the shared footer. It is not a second Selected
 * Work gallery and not a Work archive: three projects, one dominant panel, two
 * supporting panels, no carousel and no scroll runway.
 *
 * Every project is one semantic link to its canonical `/work/[slug]` route. The
 * artwork frame and the caption share that link, no interactive element is
 * nested inside it, and the project name is the only heading in the card. The
 * section renders completely on the server; the entrance is additive and the
 * section is already legible before hydration and without JavaScript.
 *
 * The canonical cover is presented at its native ratio (`width` / `height` from
 * `lib/work.ts`) rather than cropped into a shared frame, so no logo, wordmark
 * or campaign detail is lost to a presentation decision.
 */

function Arrow() {
  return (
    <svg viewBox="0 0 10 10" aria-hidden data-proof-glyph>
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

type ProofCardProps = {
  entry: ProofEntry;
  order: number;
  direction: "left" | "right" | "bottom";
};

function ProofCard({ entry, order, direction }: ProofCardProps) {
  const project = getWorkProject(entry.slug);
  if (!project) {
    // `service-proof.data.ts` already fails the build; this keeps the render
    // honest for TypeScript without a non-null assertion.
    return null;
  }

  return (
    <article
      data-proof-item
      data-proof-variant={entry.variant}
      data-proof-order={order}
      data-proof-slug={project.slug}
      data-proof-direction={direction}
    >
      <Link
        href={project.href ?? "/work"}
        data-proof-link
        aria-label={`View ${project.name} project`}
      >
        <div data-proof-frame>
          <div data-proof-settle>
            <Image
              data-proof-image
              src={project.src}
              alt={`${project.name} project artwork`}
              width={project.width}
              height={project.height}
              sizes={entry.sizes}
              loading="lazy"
              draggable={false}
            />
          </div>
        </div>

        <div data-proof-meta>
          <div data-proof-meta-top>
            <p data-proof-expertise>{entry.expertise}</p>
            <span data-proof-arrow aria-hidden>
              <Arrow />
            </span>
          </div>
          <h3 data-proof-name>{project.name}</h3>
          <p data-proof-caption>{entry.caption}</p>
        </div>
      </Link>
    </article>
  );
}

export function ServiceProof() {
  const dominant = PROOF_PROJECTS.find(
    (entry) => entry.variant === "dominant",
  );
  const supporting = PROOF_PROJECTS.filter(
    (entry) => entry.variant === "support",
  );

  return (
    <section
      data-service-proof
      data-header-surface="inherit"
      aria-labelledby="service-proof-title"
    >
      <div data-svc-shell>
        <div data-proof-inner>
          <ServiceProofMotion>
            <header data-proof-header>
              <div>
                <p data-proof-eyebrow data-proof-reveal>
                  {PROOF_EYEBROW}
                </p>
                <h2
                  id="service-proof-title"
                  data-proof-title
                  data-proof-reveal
                >
                  {PROOF_HEADING}
                </h2>
              </div>
              <p data-proof-support data-proof-reveal>
                {PROOF_SUPPORT}
              </p>
            </header>

            <div data-proof-grid>
              <div data-proof-column="lead">
                {dominant ? (
                  <ProofCard
                    entry={dominant}
                    order={1}
                    direction="left"
                  />
                ) : null}
              </div>

              <div data-proof-column="aside">
                {supporting.map((entry, index) => (
                  <ProofCard
                    key={entry.slug}
                    entry={entry}
                    order={index + 2}
                    direction={index === 0 ? "right" : "bottom"}
                  />
                ))}
              </div>
            </div>

            <div data-proof-foot>
              <Link href="/work" data-proof-cta>
                <span>{PROOF_CTA}</span>
                <Arrow />
              </Link>
            </div>
          </ServiceProofMotion>
        </div>
      </div>
    </section>
  );
}
