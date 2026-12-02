import type { ReactElement } from "react";
import type { ProcessStage } from "./service-process.data";

/**
 * DEL-SVC-A4.1 — five original abstract process studies.
 *
 * These are conceptual representations, not client deliverables or project
 * assets. They share one 400x400 grid, the same hairline weight and the same
 * palette variables so the pane reads as a set rather than five unrelated
 * drawings. The illustrations are decorative (`aria-hidden`); the stage title
 * and description carry the meaning.
 *
 * Palette variables are declared on `[data-service-process]` and follow the
 * existing theme tokens, so the same markup is a pearl/wine study in the light
 * theme and a restrained luminous study on midnight in the dark theme.
 */

const STROKE = {
  fill: "none",
  strokeLinecap: "round",
  strokeLinejoin: "round",
} as const;

function Discover() {
  return (
    <svg viewBox="0 0 400 400" focusable="false" aria-hidden="true">
      <circle
        cx="200"
        cy="200"
        r="132"
        {...STROKE}
        stroke="var(--proc-line)"
        strokeWidth="1.2"
      />
      <circle
        cx="200"
        cy="200"
        r="96"
        {...STROKE}
        stroke="var(--proc-line)"
        strokeWidth="1.2"
        strokeDasharray="2 7"
      />
      <path
        d="M132 152 258 128 292 244 158 276Z"
        {...STROKE}
        stroke="var(--proc-muted)"
        strokeWidth="1.4"
      />
      <path
        d="M132 152 200 200 292 244M258 128 200 200 158 276"
        {...STROKE}
        stroke="var(--proc-line)"
        strokeWidth="1.2"
      />
      <path
        d="M200 200 318 88"
        {...STROKE}
        stroke="var(--proc-line)"
        strokeWidth="1"
        strokeDasharray="3 6"
      />
      <circle cx="132" cy="152" r="9" fill="var(--proc-coral)" />
      <circle cx="258" cy="128" r="7" fill="var(--proc-wine)" />
      <circle cx="292" cy="244" r="8" fill="var(--proc-coral)" opacity="0.55" />
      <circle cx="158" cy="276" r="5" fill="var(--proc-ink)" />
      <circle
        cx="200"
        cy="200"
        r="30"
        {...STROKE}
        stroke="var(--proc-coral)"
        strokeWidth="2"
      />
      <circle cx="200" cy="200" r="5" fill="var(--proc-ink)" />
      <circle cx="318" cy="88" r="4" fill="var(--proc-wine)" />
    </svg>
  );
}

function Define() {
  return (
    <svg viewBox="0 0 400 400" focusable="false" aria-hidden="true">
      <path
        d="M104 132 144 108H312L272 132Z"
        fill="var(--proc-panel)"
        stroke="var(--proc-line)"
        strokeWidth="1.2"
        strokeLinejoin="round"
      />
      <rect
        x="104"
        y="132"
        width="208"
        height="136"
        rx="8"
        {...STROKE}
        stroke="var(--proc-muted)"
        strokeWidth="1.4"
      />
      <path
        d="M272 132V268L312 244V108"
        {...STROKE}
        stroke="var(--proc-line)"
        strokeWidth="1.2"
      />
      <rect x="132" y="164" width="96" height="8" rx="4" fill="var(--proc-coral)" opacity="0.85" />
      <rect x="132" y="188" width="140" height="6" rx="3" fill="var(--proc-muted)" opacity="0.5" />
      <rect x="132" y="208" width="112" height="6" rx="3" fill="var(--proc-muted)" opacity="0.35" />
      <rect x="132" y="236" width="44" height="14" rx="7" fill="var(--proc-wine)" opacity="0.35" />
      <rect
        x="248"
        y="80"
        width="44"
        height="44"
        rx="6"
        {...STROKE}
        stroke="var(--proc-wine)"
        strokeWidth="1.4"
      />
      <path
        d="M248 80 270 62H314L292 80"
        {...STROKE}
        stroke="var(--proc-line)"
        strokeWidth="1.2"
      />
      <path d="M260 102H280M270 92V112" stroke="var(--proc-wine)" strokeWidth="1.4" strokeLinecap="round" />
    </svg>
  );
}

function Create() {
  return (
    <svg viewBox="0 0 400 400" focusable="false" aria-hidden="true">
      <circle
        cx="164"
        cy="196"
        r="86"
        {...STROKE}
        stroke="var(--proc-coral)"
        strokeWidth="1.8"
      />
      <circle
        cx="244"
        cy="156"
        r="66"
        {...STROKE}
        stroke="var(--proc-muted)"
        strokeWidth="1.3"
      />
      <circle cx="252" cy="260" r="48" fill="var(--proc-wine)" opacity="0.18" />
      <circle
        cx="252"
        cy="260"
        r="48"
        {...STROKE}
        stroke="var(--proc-wine)"
        strokeWidth="1.2"
      />
      <path
        d="M164 110C220 80 300 120 306 190"
        {...STROKE}
        stroke="var(--proc-line)"
        strokeWidth="1.2"
        strokeDasharray="3 7"
      />
      <path
        d="M164 282C210 320 280 300 294 260"
        {...STROKE}
        stroke="var(--proc-line)"
        strokeWidth="1.2"
      />
      <path
        d="M78 196H250M164 110V282"
        {...STROKE}
        stroke="var(--proc-line)"
        strokeWidth="1"
        strokeDasharray="2 6"
      />
      <circle cx="164" cy="110" r="8" fill="var(--proc-coral)" />
      <circle cx="306" cy="190" r="6" fill="var(--proc-ink)" />
      <circle cx="164" cy="282" r="6" fill="var(--proc-wine)" />
      <circle cx="252" cy="260" r="10" fill="var(--proc-coral)" opacity="0.85" />
    </svg>
  );
}

function Refine() {
  return (
    <svg viewBox="0 0 400 400" focusable="false" aria-hidden="true">
      <rect
        x="108"
        y="108"
        width="184"
        height="184"
        rx="8"
        {...STROKE}
        stroke="var(--proc-line)"
        strokeWidth="1.2"
      />
      <rect
        x="136"
        y="136"
        width="128"
        height="128"
        rx="5"
        {...STROKE}
        stroke="var(--proc-muted)"
        strokeWidth="1.3"
      />
      <rect x="166" y="166" width="68" height="68" rx="4" fill="var(--proc-coral)" opacity="0.14" />
      <rect
        x="166"
        y="166"
        width="68"
        height="68"
        rx="4"
        {...STROKE}
        stroke="var(--proc-coral)"
        strokeWidth="1.6"
      />
      <path
        d="M200 84V316M84 200H316"
        {...STROKE}
        stroke="var(--proc-line)"
        strokeWidth="1"
        strokeDasharray="3 7"
      />
      <path
        d="M108 292H292M108 108H292"
        {...STROKE}
        stroke="var(--proc-wine)"
        strokeWidth="1.2"
        opacity="0.6"
      />
      <circle cx="200" cy="200" r="9" fill="var(--proc-coral)" />
      <circle
        cx="200"
        cy="200"
        r="26"
        {...STROKE}
        stroke="var(--proc-wine)"
        strokeWidth="1.2"
      />
      <path
        d="M96 96H120M96 96V120M304 304H280M304 304V280"
        stroke="var(--proc-ink)"
        strokeWidth="1.4"
        strokeLinecap="round"
      />
    </svg>
  );
}

function Deliver() {
  return (
    <svg viewBox="0 0 400 400" focusable="false" aria-hidden="true">
      <circle
        cx="200"
        cy="200"
        r="118"
        {...STROKE}
        stroke="var(--proc-line)"
        strokeWidth="1.2"
      />
      <circle
        cx="200"
        cy="200"
        r="84"
        {...STROKE}
        stroke="var(--proc-wine)"
        strokeWidth="1.4"
      />
      <path
        d="M200 82A118 118 0 0 1 318 200"
        {...STROKE}
        stroke="var(--proc-coral)"
        strokeWidth="3"
      />
      <path
        d="M200 116 284 200 200 284 116 200Z"
        fill="var(--proc-coral)"
        opacity="0.12"
      />
      <path
        d="M200 116 284 200 200 284 116 200Z"
        {...STROKE}
        stroke="var(--proc-coral)"
        strokeWidth="1.6"
      />
      <path
        d="M200 152 248 200 200 248 152 200Z"
        {...STROKE}
        stroke="var(--proc-ink)"
        strokeWidth="1.2"
      />
      <circle cx="200" cy="200" r="18" fill="var(--proc-wine)" />
      <circle cx="200" cy="200" r="6" fill="var(--proc-panel)" />
      <circle cx="318" cy="200" r="7" fill="var(--proc-coral)" />
      <circle cx="200" cy="82" r="5" fill="var(--proc-coral)" opacity="0.6" />
    </svg>
  );
}

const ART: Record<ProcessStage["id"], () => ReactElement> = {
  discover: Discover,
  define: Define,
  create: Create,
  refine: Refine,
  deliver: Deliver,
};

export function ProcessArt({ stage }: { stage: ProcessStage["id"] }) {
  const Drawing = ART[stage];
  return <Drawing />;
}
