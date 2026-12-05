/**
 * DEL-ABOUT-A — The Quiet Connection content inventory.
 *
 * One module for the copy that the hero, story and principles render. The
 * provenance of every block is recorded here so the page cannot quietly promote
 * an unapproved claim:
 *
 * - `HERO_BODY` is imported from the homepage hero data rather than retyped, so
 *   the studio introduction cannot drift between the two routes.
 * - The pull quote is the sentence already published in the Services process
 *   section. It is repeated as a literal instead of importing the process data
 *   module, which would pull the whole five-stage Creative Thread model into the
 *   About route.
 * - The practice descriptions live in `studio.data.ts` and are read from there
 *   by the story section, not copied here.
 * - Everything marked PROPOSED is owner-review copy. It is qualitative and
 *   contains no year count, client total, award, location, team size, price,
 *   timeline or operational guarantee.
 */

import { HERO_BODY } from "@/components/sections/hero/hero.data";

/* --------------------------------------------------------------------- hero */

/** PROPOSED (owner brief) — confirm before final publication. */
export const ABOUT_HERO_EYEBROW = "01 / Human \u00D7 Cat";

/**
 * PROPOSED (owner brief) — one semantic H1. The three authored lines are a
 * composition decision; the sentence itself awaits owner confirmation.
 */
export const ABOUT_HERO_TITLE_LINES = ["Where", "curiosity", "meets creativity"] as const;

export const ABOUT_HERO_SUPPORT = "Human imagination. Feline instinct. One studio.";

/** Existing navbar/footer studio label, not a new claim. */
export const ABOUT_HERO_STUDIO = "Independent Creative Studio";

/** Existing practice taxonomy (studio data + service ribbon). */
export const ABOUT_HERO_DISCIPLINES =
  "Strategy / Design / Technology / Motion / Growth";

/**
 * PROPOSED — owner-review wordmark for the delivered film. The presence of the
 * media file does not make this caption approved copy.
 */
export const ABOUT_HERO_CAPTION = "A study in instinct and imagination.";

/**
 * PROPOSED — owner-review instruction for the scroll-driven film. It replaces
 * the retired Play/Pause/Replay control; the gesture advances only while the
 * reader scrolls.
 */
export const ABOUT_HERO_FILM_INSTRUCTION = "Scroll to connect";

export const ABOUT_HERO_CUE = "Scroll to the story";

/* -------------------------------------------------------------------- story */

export const ABOUT_STORY_EYEBROW = "02 / Inside our imagination";

/** PROPOSED — qualitative studio positioning. */
export const ABOUT_STORY_HEADING =
  "An independent studio for ideas that need to move.";

/** APPROVED — the homepage hero introduction, reused verbatim. */
export const ABOUT_STORY_BODY = HERO_BODY;

/** PROPOSED connective; the second clause is the published Services support line. */
export const ABOUT_STORY_SUPPORT =
  "From defining who you are to building what comes next, strategy, design and technology stay in one conversation.";

/** APPROVED — already published in the Services process section. */
export const ABOUT_PULL_QUOTE = "Good work starts with a good question.";

export const ABOUT_PRACTICES_EYEBROW = "Five practices";

/* --------------------------------------------------------------- principles */

export const ABOUT_PRINCIPLES_EYEBROW = "What drives us";

/** PROPOSED — qualitative brand statement, not an operational policy. */
export const ABOUT_PRINCIPLES_HEADING = "Three instincts behind the work.";

export type AboutPrinciple = {
  index: string;
  title: string;
  body: string;
};

/** PROPOSED — owner review required before this is treated as confirmed. */
export const ABOUT_PRINCIPLES: readonly AboutPrinciple[] = [
  {
    index: "01",
    title: "Curiosity",
    body: "Question the familiar and explore possibilities before deciding on a direction.",
  },
  {
    index: "02",
    title: "Character",
    body: "Give every creative experience a distinctive identity and a clear point of view.",
  },
  {
    index: "03",
    title: "Craft",
    body: "Care about the details that make an idea coherent, useful and memorable.",
  },
];

/* ------------------------------------------------------------------- gallery */

export const ABOUT_GALLERY_EYEBROW = "04 / Our creative world";

/** PROPOSED — qualitative section statement, not a project claim. */
export const ABOUT_GALLERY_HEADING = "Beyond the ordinary.";

/** PROPOSED — owner-review supporting line. */
export const ABOUT_GALLERY_SUPPORT = "Different ideas. Distinctive expressions.";

/** Existing Work route, not a new destination. */
export const ABOUT_GALLERY_ALL = "See all work";

/* ---------------------------------------------------------------- philosophy */

export const ABOUT_PHILOSOPHY_EYEBROW = "05 / Our creative philosophy";

/**
 * PROPOSED — one semantic H2. The component splits this sentence only to
 * stagger the words visually; the source string stays the single copy record.
 */
export const ABOUT_PHILOSOPHY_HEADING =
  "Curiosity is where everything begins.";

/** PROPOSED — closing supporting statement; owner confirmation required. */
export const ABOUT_PHILOSOPHY_SUPPORT = "Everything else is craft.";
