/**
 * DEL-SVC-A4.4 — "Curiosity is welcome." / the Services FAQ.
 *
 * This is the one FAQ content model. Seven candidate questions were evaluated
 * against the repository; only records whose answer is fully supported by
 * canonical data are `"published"`. A pending record keeps its question and the
 * reason it cannot be answered yet, but never carries public answer copy, so it
 * cannot leak into the rendered section or the client bundle.
 *
 * Content policy:
 *
 * - No pricing, minimum budget, delivery timeline, revision count, free
 *   consultation, refund, maintenance, response-time, partnership, client
 *   result, international coverage or native-mobile claim is invented here.
 * - The Creative Thread process copy is still proposed; it is not presented as a
 *   confirmed operational commitment.
 * - `/contact` is a placeholder route. No answer may claim that a form, email or
 *   any other channel can deliver a message.
 * - Published destinations are internal routes that exist in the app.
 *
 * A module-load guard keeps ids unique, requires a non-empty answer and
 * provenance for published records, forbids answers on pending records, and
 * rejects an external or malformed destination.
 */

export type FaqApproval = "published" | "pending";

export type FaqDestination = {
  label: string;
  href: string;
};

export type FaqItem = {
  /** Stable identity; safe for DOM ids and test selectors. */
  id: string;
  question: string;
  /** Public answer. Always null while pending. */
  answer: string | null;
  /** Where the answer is evidenced, or why it cannot be published yet. */
  provenance: string;
  approval: FaqApproval;
  /** Optional existing internal route that helps the visitor continue. */
  destination?: FaqDestination;
  /** Why a pending record is withheld. Never rendered. */
  pendingReason?: string;
};

export type PublishedFaqItem = FaqItem & {
  approval: "published";
  answer: string;
};

export const FAQ_EYEBROW = "Good questions. Clear answers.";
export const FAQ_HEADING_LEAD = "Curiosity is";
export const FAQ_HEADING_TAIL = "welcome";
export const FAQ_HEADING = `${FAQ_HEADING_LEAD} ${FAQ_HEADING_TAIL}.`;
export const FAQ_SUPPORT =
  "A few things you might want to know before we create something together.";
export const FAQ_CAPTION = "Stay curious / Keep creating";

export const FAQ_ITEMS: readonly FaqItem[] = [
  {
    id: "services-offered",
    question: "What services does Creative Cat offer?",
    answer:
      "Creative Cat works across six published service areas: Brand Design, UI/UX Design, Web & App Development, SaaS Design, Digital Marketing, and Video & Motion. The chapters above introduce each one.",
    provenance:
      "lib/services.ts canonical service catalogue; components/services/service-chapter.data.ts chapters.",
    approval: "published",
  },
  {
    id: "previous-work",
    question: "Can I explore your previous work?",
    answer:
      "Yes. The Work archive gathers the studio's projects, and each project opens into its own case study.",
    provenance:
      "app/work/page.tsx Work archive; lib/work.ts canonical project collection; app/work/[slug]/page.tsx case studies.",
    approval: "published",
    destination: { label: "Explore the work", href: "/work" },
  },
  {
    id: "creative-approach",
    question: "How do you approach a creative project?",
    answer: null,
    provenance:
      "components/services/service-process.data.ts contains proposed Creative Thread copy.",
    approval: "pending",
    pendingReason:
      "The Creative Thread copy has not been confirmed as the studio's operational process. Owner approval is required before it can be presented as an answer.",
  },
  {
    id: "specific-service",
    question: "Can I explore a specific service?",
    answer:
      "Yes. Every service above has its own page, where its description and supporting capabilities are set out.",
    provenance:
      "app/services/[slug]/page.tsx; components/services/service-detail.tsx; lib/services.ts canonical routes.",
    approval: "published",
  },
  {
    id: "project-cost",
    question: "How much does a project cost?",
    answer: null,
    provenance:
      "No pricing policy or estimate range exists in the repository.",
    approval: "pending",
    pendingReason:
      "The owner must supply a pricing policy or approved starting point. No fixed price, minimum budget or range may be invented.",
  },
  {
    id: "project-timeline",
    question: "How long does a project take?",
    answer: null,
    provenance:
      "No engagement-duration or delivery-timeline policy exists in the repository.",
    approval: "pending",
    pendingReason:
      "The owner must supply an approved timeline policy. No guaranteed or typical delivery duration may be invented.",
  },
  {
    id: "start-conversation",
    question: "How can I start a conversation?",
    answer: null,
    provenance:
      "app/contact/page.tsx is a placeholder route. Every public contact link (navbar, homepage and Services CTAs, shared footer) points at that placeholder; no form, email, phone number or other channel exists.",
    approval: "pending",
    pendingReason:
      "A working contact channel must exist before this question can be answered. The placeholder route and every shared 'Start a project'/'Let's talk' link lead to it but cannot deliver a message.",
  },
];

function assertFaqContent(items: readonly FaqItem[]): void {
  const ids = new Set<string>();

  for (const item of items) {
    if (!/^[a-z0-9-]+$/.test(item.id)) {
      throw new Error(`FAQ id "${item.id}" must be a lowercase slug.`);
    }
    if (ids.has(item.id)) {
      throw new Error(`Duplicate FAQ id: ${item.id}`);
    }
    ids.add(item.id);

    if (!item.question.trim()) {
      throw new Error(`FAQ "${item.id}" has no question.`);
    }
    if (!item.provenance.trim()) {
      throw new Error(`FAQ "${item.id}" has no provenance.`);
    }

    if (item.approval === "published") {
      if (!item.answer || !item.answer.trim()) {
        throw new Error(`Published FAQ "${item.id}" has no answer.`);
      }
      if (item.pendingReason) {
        throw new Error(
          `Published FAQ "${item.id}" still carries a pending reason.`,
        );
      }
      if (item.destination) {
        if (!item.destination.href.startsWith("/")) {
          throw new Error(
            `FAQ "${item.id}" destination must be an internal route.`,
          );
        }
        if (!item.destination.label.trim()) {
          throw new Error(`FAQ "${item.id}" destination has no label.`);
        }
      }
    } else {
      if (item.answer !== null) {
        throw new Error(
          `Pending FAQ "${item.id}" must not carry public answer copy.`,
        );
      }
      if (!item.pendingReason?.trim()) {
        throw new Error(`Pending FAQ "${item.id}" needs a pending reason.`);
      }
    }
  }
}

assertFaqContent(FAQ_ITEMS);

export function getPublishedFaq(): readonly PublishedFaqItem[] {
  return FAQ_ITEMS.filter(
    (item): item is PublishedFaqItem =>
      item.approval === "published" && item.answer !== null,
  );
}
