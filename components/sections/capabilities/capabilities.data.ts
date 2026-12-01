/**
 * DEL-03 — End-to-End Digital Capabilities.
 *
 * One typed, reusable collection for the homepage cards and the future
 * `/services` route. The six presentation categories are the owner's DEL-03
 * order; the `taxonomy` field records how they reconcile with the published
 * Creative Cat service ribbon (`service-ribbon.data.ts`) without inventing a
 * second service taxonomy:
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
 * `public/service/<slug>/cover.png`. `cover.webp` is a genuine WebP derivative
 * written beside each original; the PNG originals are untouched. The directory
 * name `viedo-and-motion` is the owner's actual path and is used verbatim.
 */

export type CapabilityImage = {
  src: string;
  width: number;
  height: number;
  alt: string;
};

export type Capability = {
  id: string;
  order: number;
  title: string;
  description: string;
  capabilities: readonly [string, string, string];
  image: CapabilityImage;
  /** Published Creative Cat service labels this card reconciles with. */
  taxonomy: readonly string[];
};

export const CAPABILITIES: readonly Capability[] = [
  {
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
  },
  {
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
  },
  {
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
  },
  {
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
  },
  {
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
  },
  {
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
  },
];
