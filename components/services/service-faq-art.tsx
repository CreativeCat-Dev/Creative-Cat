/**
 * DEL-SVC-A4.4 — decorative question-mark sculpture.
 *
 * One static, aria-hidden SVG. It borrows the Studio material language already
 * used by the Services orbital sculpture: a pearl–violet–wine body, a midnight
 * contour, coral accents and a restrained optical shadow. There is no Canvas,
 * WebGL, ticker or external asset; the only motion is the section entrance.
 */

export function ServiceFaqArt() {
  return (
    <div data-faq-art aria-hidden="true">
      <svg viewBox="0 0 320 400" fill="none" role="presentation">
        <defs>
          <linearGradient
            id="faq-art-body"
            x1="92"
            y1="58"
            x2="244"
            y2="310"
            gradientUnits="userSpaceOnUse"
          >
            <stop stopColor="var(--faq-art-pearl)" />
            <stop offset="0.52" stopColor="var(--faq-art-violet)" />
            <stop offset="1" stopColor="var(--faq-art-wine)" />
          </linearGradient>

          <linearGradient
            id="faq-art-sheen"
            x1="114"
            y1="72"
            x2="196"
            y2="220"
            gradientUnits="userSpaceOnUse"
          >
            <stop stopColor="#ffffff" stopOpacity="0.9" />
            <stop offset="1" stopColor="#ffffff" stopOpacity="0" />
          </linearGradient>

          <radialGradient
            id="faq-art-dot"
            cx="0.34"
            cy="0.28"
            r="0.78"
          >
            <stop stopColor="#ffffff" />
            <stop offset="0.46" stopColor="var(--faq-art-pearl)" />
            <stop offset="1" stopColor="var(--faq-art-violet)" />
          </radialGradient>
        </defs>

        <ellipse
          data-faq-art-orbit
          cx="164"
          cy="300"
          rx="120"
          ry="40"
          transform="rotate(-17 164 300)"
          stroke="var(--faq-art-faint)"
          strokeOpacity="0.34"
          strokeWidth="1"
        />

        <path
          data-faq-art-shadow
          d="M104 128c0-39 27-67 62-67 36 0 63 24 63 58 0 28-16 43-39 57-18 11-26 23-26 42v9"
          stroke="var(--faq-art-shadow)"
          strokeOpacity="0.24"
          strokeWidth="48"
          strokeLinecap="round"
          transform="translate(11 15)"
        />

        <path
          d="M104 128c0-39 27-67 62-67 36 0 63 24 63 58 0 28-16 43-39 57-18 11-26 23-26 42v9"
          stroke="var(--faq-art-ink)"
          strokeOpacity="0.16"
          strokeWidth="50"
          strokeLinecap="round"
        />

        <path
          data-faq-art-body
          d="M104 128c0-39 27-67 62-67 36 0 63 24 63 58 0 28-16 43-39 57-18 11-26 23-26 42v9"
          stroke="url(#faq-art-body)"
          strokeWidth="44"
          strokeLinecap="round"
        />

        <path
          d="M104 128c0-39 27-67 62-67 36 0 63 24 63 58 0 28-16 43-39 57-18 11-26 23-26 42v9"
          stroke="url(#faq-art-sheen)"
          strokeWidth="10"
          strokeLinecap="round"
          strokeDasharray="150 400"
        />

        <path
          data-faq-art-accent
          d="M220 92c7 7 11 16 12 26"
          stroke="var(--faq-art-coral)"
          strokeWidth="5"
          strokeLinecap="round"
          strokeOpacity="0.92"
        />

        <circle
          cx="164"
          cy="318"
          r="34"
          stroke="var(--faq-art-coral)"
          strokeOpacity="0.55"
          strokeWidth="1.4"
        />

        <circle cx="164" cy="318" r="27" fill="url(#faq-art-dot)" />
        <circle
          cx="164"
          cy="318"
          r="27"
          stroke="var(--faq-art-ink)"
          strokeOpacity="0.26"
        />
        <circle cx="154" cy="308" r="6.5" fill="#ffffff" fillOpacity="0.78" />

        <circle cx="266" cy="352" r="5" fill="var(--faq-art-coral)" />
      </svg>
    </div>
  );
}
