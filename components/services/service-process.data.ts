/**
 * DEL-SVC-A4.1 — "How We Create" / the Creative Thread.
 *
 * The five stages, heading and supporting copy are the owner-supplied proposed
 * process content for this checkpoint. They describe a credible creative
 * approach in qualitative terms only: no duration, revision guarantee, price,
 * client outcome, certification or project commitment is added. DEL-SVC-A5
 * changed the eyebrow from "Our creative process" to "Our creative approach" so
 * the public copy does not present an unconfirmed internal workflow as a
 * guaranteed operational process; the studio owner still needs to confirm the
 * five stages before they are described as the studio's process. That pending
 * reconciliation is recorded in the delivery report and the private context.
 *
 * This module is the one source for the section. A module-load guard keeps the
 * five-stage order, ids and titles stable so the SVG thread, tabs, panels,
 * static fallback and tests cannot drift apart.
 */

export type ProcessStage = {
  /** Stable id used for DOM ids and the illustration switch. */
  id: "discover" | "define" | "create" | "refine" | "deliver";
  /** 1-based display order; must equal the array position. */
  order: number;
  title: string;
  description: string;
};

export const PROCESS_EYEBROW = "Our creative approach";
export const PROCESS_HEADING = "Good work starts with a good question.";
export const PROCESS_SUPPORT =
  "From understanding the challenge to bringing the final experience to life, each step connects creative thinking with purposeful execution.";

export const PROCESS_STAGES: readonly ProcessStage[] = [
  {
    id: "discover",
    order: 1,
    title: "Discover",
    description:
      "Understand the business, its audience and the problem worth solving.",
  },
  {
    id: "define",
    order: 2,
    title: "Define",
    description:
      "Establish the strategy, priorities and creative direction.",
  },
  {
    id: "create",
    order: 3,
    title: "Create",
    description:
      "Bring the concept to life through design, development and motion.",
  },
  {
    id: "refine",
    order: 4,
    title: "Refine",
    description:
      "Review the details, test the experience and improve the work.",
  },
  {
    id: "deliver",
    order: 5,
    title: "Deliver",
    description:
      "Bring the completed experience together for its intended audience.",
  },
];

function validate(stages: readonly ProcessStage[]): void {
  if (stages.length !== 5) {
    throw new Error(`Creative process must have five stages, found ${stages.length}.`);
  }

  const ids = new Set<string>();
  const titles = new Set<string>();

  stages.forEach((stage, index) => {
    if (stage.order !== index + 1) {
      throw new Error(
        `Process stage ${stage.id} is out of order (${stage.order} at ${index + 1}).`,
      );
    }
    if (ids.has(stage.id)) {
      throw new Error(`Duplicate process stage id: ${stage.id}`);
    }
    ids.add(stage.id);

    if (titles.has(stage.title)) {
      throw new Error(`Duplicate process stage title: ${stage.title}`);
    }
    titles.add(stage.title);
  });
}

validate(PROCESS_STAGES);
