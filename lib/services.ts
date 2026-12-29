/**
 * DEL-03 / DEL-03A — the canonical Creative Cat service collection.
 *
 * This is the one authoritative collection. The homepage capability cards and
 * the `/services` routes both read it, so an id, title, description, capability
 * or artwork path can never drift between the two. Presentation order is the
 * owner's DEL-03 order and array order *is* that order; nothing re-sorts it at a
 * call site.
 *
 * `id` is both the lookup key and the public route slug. `href` is derived from
 * it by `defineService`, so a card link and a generated route parameter cannot
 * disagree. Artwork directory names stay independent of route slugs: the owner's
 * `viedo-and-motion` folder is used verbatim for the Video & Motion route
 * `/services/video-motion`.
 *
 * The `taxonomy` field records how the six presentation categories reconcile
 * with the published Creative Cat service ribbon (`service-ribbon.data.ts`)
 * without inventing a second service taxonomy:
 *
 *   Brand Design            <- Brand Identity, Graphic Design,
 *                              Strategy & Consulting (brand strategy)
 *   Digital Marketing       <- SEO & Performance Marketing
 *   Web & App Development   <- UI/UX & Web Development
 *   SaaS Design             <- CRM Solutions, UI/UX & Web Development
 *   Video & Motion          <- Video & Motion
 *   UI/UX Design            <- UI/UX & Web Development
 *
 * Artwork provenance: the owner supplied six 1122x1402 PNGs under
 * `public/service/<directory>/cover.webp`. `cover.webp` is a genuine WebP
 * derivative written beside each original; the PNG originals are untouched.
 *
 * Copy policy: the descriptions and exactly three supporting capabilities per
 * service are the owner-supplied DEL-03 content. No stack expertise, client
 * outcome, certification, timeline, statistic or performance guarantee is
 * invented here. `capabilities` is a fixed-length tuple so a future edit cannot
 * silently ship a fourth item.
 */

export type ServiceImage = {
  src: string;
  width: number;
  height: number;
  alt: string;
};

export type Service = {
  /** URL-safe identity, also the `/services/[slug]` parameter. */
  id: string;
  /** Owner presentation order, 1-based. */
  order: number;
  title: string;
  description: string;
  capabilities: readonly [string, string, string];
  image: ServiceImage;
  /** Published Creative Cat service labels this service reconciles with. */
  taxonomy: readonly string[];
  /** Canonical destination, derived from `id` in `defineService`. */
  href: string;
};

type ServiceInput = Omit<Service, "href">;

const defineService = (input: ServiceInput): Service => ({
  ...input,
  href: `/services/${input.id}`,
});

export const SERVICES: readonly Service[] = [
  defineService({
    id: "brand-design",
    order: 1,
    title: "Brand Design",
    description:
      "Build a visual identity with character, clarity and consistency.",
    capabilities: [
      "Brand strategy.",
      "Visual identity systems.",
      "Packaging and collateral.",
    ],
    image: {
      src: "/service/brand-design/cover.webp",
      width: 1122,
      height: 1402,
      alt: "Brand identity stationery, packaging and colour swatches arranged on a studio surface.",
    },
    taxonomy: ["Brand Identity", "Graphic Design", "Strategy & Consulting"],
  }),
  defineService({
    id: "digital-marketing",
    order: 2,
    title: "Digital Marketing",
    description:
      "Connect your brand with the right audience through focused digital campaigns.",
    capabilities: [
      "SEO.",
      "Social media marketing.",
      "Performance marketing.",
    ],
    image: {
      src: "/service/digital-marketing/cover.webp",
      width: 1122,
      height: 1402,
      alt: "A digital campaign composition of screens, social platforms, analytics and a target.",
    },
    taxonomy: ["SEO & Performance Marketing"],
  }),
  defineService({
    id: "web-app-development",
    order: 3,
    title: "Web & App Development",
    description: "Turn ambitious ideas into responsive digital experiences.",
    capabilities: [
      "Website development.",
      "Mobile applications.",
      "Custom integrations.",
    ],
    image: {
      src: "/service/web-and-app-development/cover.webp",
      width: 1122,
      height: 1402,
      alt: "A laptop and phone showing a responsive product interface on a lit plinth.",
    },
    taxonomy: ["UI/UX & Web Development"],
  }),
  defineService({
    id: "saas-design",
    order: 4,
    title: "SaaS Design",
    description: "Make complex digital products intuitive and useful.",
    capabilities: [
      "Dashboard design.",
      "Product interfaces.",
      "Scalable design systems.",
    ],
    image: {
      src: "/service/saas-design/cover.webp",
      width: 1122,
      height: 1402,
      alt: "A dashboard product interface with charts and data panels on a laptop.",
    },
    taxonomy: ["CRM Solutions", "UI/UX & Web Development"],
  }),
  defineService({
    id: "video-motion",
    order: 5,
    title: "Video & Motion",
    description:
      "Bring stories, brands and digital experiences into motion.",
    capabilities: [
      "Video editing.",
      "Motion graphics.",
      "Visual storytelling.",
    ],
    image: {
      src: "/service/viedo-and-motion/cover.webp",
      width: 1122,
      height: 1402,
      alt: "A video editing timeline with film stills, playback controls and motion graphics.",
    },
    taxonomy: ["Video & Motion"],
  }),
  defineService({
    id: "ui-ux-design",
    order: 6,
    title: "UI/UX Design",
    description: "Design meaningful experiences around real user needs.",
    capabilities: [
      "User experience.",
      "Interface design.",
      "Interactive prototyping.",
    ],
    image: {
      src: "/service/ui-ux-design/cover.webp",
      width: 1122,
      height: 1402,
      alt: "Interface wireframes, mobile screens and component patterns in an editorial layout.",
    },
    taxonomy: ["UI/UX & Web Development"],
  }),
];

/** Resolve one canonical service by its route slug. */
export function getService(id: string): Service | undefined {
  return SERVICES.find((service) => service.id === id);
}
