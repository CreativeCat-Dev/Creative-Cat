import { SERVICES, type Service } from "@/lib/services";

/**
 * DEL-SVC-A2/A3 — the editorial chapter configuration for `/services`.
 *
 * This is presentation, not a second service collection. Every chapter points at
 * an existing `lib/services.ts` id through `serviceId`; the title, route,
 * artwork and any future canonical copy still come from that one authority. A
 * module-load guard rejects an unknown service id, a duplicate chapter id, a
 * duplicate capability id or a chapter order that disagrees with the array, so a
 * typo fails the build instead of shipping a broken section.
 *
 * Web Design & Development and Mobile Applications are two editorial chapters
 * for the same canonical service. The mobile chapter is a subsection (`level: 3`)
 * because Creative Cat publishes one Web & App Development route, not a separate
 * mobile service; it must never grow its own route or claim one.
 *
 * Capability copy policy: the chapter headings, introductions and capability
 * titles are the owner's approved Services-page copy. The one-sentence
 * capability descriptions are neutral editorial supporting text written for the
 * expand control — no client, statistic, timeline, certification, guarantee or
 * platform-specific engineering claim is added anywhere. Capability entries whose
 * commercial or technical scope still needs owner confirmation are listed in the
 * delivery report rather than being silently presented as verified.
 */

export type ChapterCapability = {
  id: string;
  title: string;
  /** One restrained sentence shown when the capability is expanded. */
  description: string;
};

export type ServiceChapter = {
  /** Unique chapter identity; safe for DOM ids and test selectors. */
  id: string;
  /** Existing `lib/services.ts` id this chapter belongs to. */
  serviceId: string;
  /** Page order, 1-based; must equal the array position. */
  order: number;
  /** Small editorial discipline label above the heading. */
  discipline: string;
  heading: string;
  intro: string;
  /** Artwork column placement on desktop. */
  artwork: "left" | "right";
  /** Heading level: H2 for a service, H3 for a subsection of one. */
  level: 2 | 3;
  capabilities: readonly ChapterCapability[];
  /**
   * Optional dedicated artwork. Unset means the canonical service cover, which
   * is what every chapter uses today: no new asset was invented for this
   * checkpoint.
   */
  image?: Service["image"];
};

const defineChapter = (chapter: ServiceChapter): ServiceChapter => chapter;

export const SERVICE_CHAPTERS: readonly ServiceChapter[] = [
  defineChapter({
    id: "brand-design",
    serviceId: "brand-design",
    order: 1,
    discipline: "Brand / Identity",
    heading: "Build a brand worth remembering.",
    intro:
      "A visual identity should communicate more than appearance. Connect strategy, character and consistent visual expression across every brand touchpoint.",
    artwork: "left",
    level: 2,
    capabilities: [
      {
        id: "brand-strategy",
        title: "Brand strategy",
        description:
          "Positioning, values and messaging that give the identity a clear direction.",
      },
      {
        id: "logo-design",
        title: "Logo design",
        description:
          "A distinctive mark built to hold up in print, on screen and at small sizes.",
      },
      {
        id: "visual-identity",
        title: "Visual identity",
        description:
          "Type, colour and image direction that make the brand recognisable at a glance.",
      },
      {
        id: "corporate-identity",
        title: "Corporate identity",
        description:
          "One coherent system for documents, presentations and internal communication.",
      },
      {
        id: "brand-guidelines",
        title: "Brand guidelines",
        description:
          "Practical rules that keep the identity consistent as the team and the work grow.",
      },
      {
        id: "packaging-design",
        title: "Packaging design",
        description:
          "Structure and surface design that carries the brand onto the shelf.",
      },
      {
        id: "graphic-design",
        title: "Graphic design",
        description:
          "Campaign, editorial and collateral pieces built on the same visual system.",
      },
      {
        id: "brand-refresh",
        title: "Brand refresh",
        description:
          "A measured update that keeps existing recognition while modernising the expression.",
      },
    ],
  }),
  defineChapter({
    id: "ui-ux-design",
    serviceId: "ui-ux-design",
    order: 2,
    discipline: "Experience / Interface",
    heading: "Designed for humans.",
    intro:
      "Create clear, intuitive digital experiences through thoughtful research, purposeful interfaces and consistent design systems.",
    artwork: "right",
    level: 2,
    capabilities: [
      {
        id: "ui-ux-design",
        title: "UI/UX design",
        description:
          "Interfaces and flows shaped around how people actually move through a product.",
      },
      {
        id: "ux-consulting",
        title: "UX consulting and strategy",
        description:
          "Advisory work that aligns experience decisions with product and business goals.",
      },
      {
        id: "ux-auditing",
        title: "UX auditing",
        description:
          "A structured review of an existing experience, with findings mapped to priorities.",
      },
      {
        id: "ux-research",
        title: "UX research",
        description:
          "Interviews, observation and synthesis that ground decisions in real user needs.",
      },
      {
        id: "usability-testing",
        title: "Usability testing",
        description:
          "Moderated sessions that show where an interface slows people down or loses them.",
      },
      {
        id: "wireframing-prototyping",
        title: "Wireframing and prototyping",
        description:
          "Low and high fidelity prototypes for testing structure before visual polish.",
      },
      {
        id: "design-systems",
        title: "Design systems",
        description:
          "Reusable components, tokens and rules that keep a product consistent as it scales.",
      },
    ],
  }),
  defineChapter({
    id: "web-app-development",
    serviceId: "web-app-development",
    order: 3,
    discipline: "Web / Development",
    heading: "Beyond the browser.",
    intro:
      "Bring brands and digital products to life through responsive websites, intuitive applications and thoughtfully engineered digital experiences.",
    artwork: "left",
    level: 2,
    capabilities: [
      {
        id: "creative-website-design",
        title: "Creative website design",
        description:
          "Brand-led layouts where the first screen carries an idea, not a template.",
      },
      {
        id: "saas-websites",
        title: "SaaS websites",
        description:
          "Marketing sites for software products, structured around clarity and next steps.",
      },
      {
        id: "b2b-websites",
        title: "B2B websites",
        description:
          "Longer consideration journeys handled with clear structure and room for detail.",
      },
      {
        id: "corporate-websites",
        title: "Corporate websites",
        description:
          "Multi-audience sites that still read as one coherent brand.",
      },
      {
        id: "web-applications",
        title: "Web applications",
        description:
          "Product interfaces that run in the browser and stay usable under real data.",
      },
      {
        id: "ecommerce-websites",
        title: "E-commerce websites",
        description:
          "Storefronts and product pages designed around browsing and checkout.",
      },
      {
        id: "website-redesign",
        title: "Website redesign",
        description:
          "A rebuild that keeps what works and removes what slows the experience down.",
      },
      {
        id: "responsive-web-development",
        title: "Responsive web development",
        description:
          "Front-end implementation that holds its layout from wide screens to phones.",
      },
      {
        id: "landing-pages",
        title: "Landing pages",
        description:
          "Focused single-purpose pages for a launch, a campaign or an announcement.",
      },
    ],
  }),
  defineChapter({
    id: "mobile-applications",
    serviceId: "web-app-development",
    order: 4,
    discipline: "Mobile / Applications",
    heading: "Experiences that move with you.",
    intro:
      "Carry the same brand and interface thinking onto the devices people keep with them.",
    artwork: "right",
    level: 3,
    capabilities: [
      {
        id: "android-applications",
        title: "Android applications",
        description:
          "Mobile products built for Android devices and the way they are used.",
      },
      {
        id: "ios-applications",
        title: "iOS applications",
        description:
          "Mobile products built for iOS devices and their interaction conventions.",
      },
      {
        id: "cross-platform-applications",
        title: "Cross-platform applications",
        description:
          "One shared codebase serving both platforms where that trade-off suits the product.",
      },
    ],
  }),
  defineChapter({
    id: "saas-design",
    serviceId: "saas-design",
    order: 5,
    discipline: "Product / Systems",
    heading: "Make complexity feel simple.",
    intro:
      "Product design for software where clarity decides whether the interface works.",
    artwork: "left",
    level: 2,
    capabilities: [
      {
        id: "saas-product-design",
        title: "SaaS product design",
        description:
          "End-to-end product design for software that people use every working day.",
      },
      {
        id: "dashboard-design",
        title: "Dashboard design",
        description:
          "Dense information arranged so the important signal stays visible.",
      },
      {
        id: "crm-interfaces",
        title: "CRM interfaces",
        description:
          "Records, pipelines and workflows presented as one usable system.",
      },
      {
        id: "workflow-design",
        title: "Workflow design",
        description:
          "Multi-step processes mapped and simplified before they reach the interface.",
      },
      {
        id: "mvp-prototyping",
        title: "MVP prototyping",
        description:
          "A testable first version that proves the core idea before full build.",
      },
      {
        id: "product-design-systems",
        title: "Product design systems",
        description:
          "Component libraries and rules that keep a growing product coherent.",
      },
    ],
  }),
  defineChapter({
    id: "digital-marketing",
    serviceId: "digital-marketing",
    order: 6,
    discipline: "Marketing / Growth",
    heading: "Get noticed. Stay remembered.",
    intro:
      "Campaigns that earn attention, stay consistent and keep working after the first impression.",
    artwork: "right",
    level: 2,
    capabilities: [
      {
        id: "digital-marketing-strategy",
        title: "Digital marketing strategy",
        description:
          "Channel and message planning tied to a defined audience and a defined goal.",
      },
      {
        id: "search-engine-optimization",
        title: "Search engine optimization",
        description:
          "Technical and editorial work that helps the right pages get found.",
      },
      {
        id: "social-media-marketing",
        title: "Social media marketing",
        description:
          "Content and community work shaped for each platform's rhythm.",
      },
      {
        id: "performance-marketing",
        title: "Performance marketing",
        description:
          "Paid campaigns planned, run and adjusted against measurable outcomes.",
      },
      {
        id: "content-strategy",
        title: "Content strategy",
        description:
          "A content plan that maps topics to audiences, formats and stages.",
      },
      {
        id: "campaign-creatives",
        title: "Campaign creatives",
        description:
          "Design and copy produced as one system across every placement.",
      },
      {
        id: "campaign-analytics",
        title: "Campaign analytics",
        description:
          "Reporting that shows what each campaign did and where to adjust next.",
      },
    ],
  }),
  defineChapter({
    id: "video-motion",
    serviceId: "video-motion",
    order: 7,
    discipline: "Motion / Film",
    heading: "Bring ideas into motion.",
    intro:
      "Motion work that gives brands, products and stories a sense of pace and presence.",
    artwork: "left",
    level: 2,
    capabilities: [
      {
        id: "cinematic-video-editing",
        title: "Cinematic video editing",
        description:
          "Footage shaped into a paced, coherent story with colour and sound.",
      },
      {
        id: "motion-graphics",
        title: "Motion graphics",
        description:
          "Designed movement for titles, diagrams, interfaces and brand moments.",
      },
      {
        id: "brand-animation",
        title: "Brand animation",
        description:
          "A consistent motion language that makes the brand recognisable in movement.",
      },
      {
        id: "promotional-videos",
        title: "Promotional videos",
        description:
          "Short films that introduce a product, a service or a launch.",
      },
      {
        id: "social-media-videos",
        title: "Social media videos",
        description:
          "Vertical and square cuts built for feeds, stories and short attention.",
      },
      {
        id: "visual-storytelling",
        title: "Visual storytelling",
        description:
          "Narrative structure and art direction carried from the first frame to the last.",
      },
    ],
  }),
];

const serviceIds = new Set(SERVICES.map((service) => service.id));

function validate(chapters: readonly ServiceChapter[]): void {
  const chapterIds = new Set<string>();

  chapters.forEach((chapter, index) => {
    if (chapter.order !== index + 1) {
      throw new Error(
        `Service chapter ${chapter.id} is out of order (${chapter.order} at ${index + 1}).`,
      );
    }

    if (chapterIds.has(chapter.id)) {
      throw new Error(`Duplicate service chapter id: ${chapter.id}`);
    }
    chapterIds.add(chapter.id);

    if (!serviceIds.has(chapter.serviceId)) {
      throw new Error(
        `Service chapter ${chapter.id} references an unknown service: ${chapter.serviceId}`,
      );
    }

    const capabilityIds = new Set<string>();
    chapter.capabilities.forEach((capability) => {
      if (capabilityIds.has(capability.id)) {
        throw new Error(
          `Duplicate capability id "${capability.id}" in chapter ${chapter.id}.`,
        );
      }
      capabilityIds.add(capability.id);
    });
  });

  // Every canonical service must be reachable from the page, or the route table
  // and the Services experience have drifted apart.
  SERVICES.forEach((service) => {
    if (!chapters.some((chapter) => chapter.serviceId === service.id)) {
      throw new Error(
        `Service chapter configuration is missing canonical service: ${service.id}`,
      );
    }
  });
}

validate(SERVICE_CHAPTERS);
