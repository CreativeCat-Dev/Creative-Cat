import { WORK_PROJECTS } from "./work";

/**
 * DEL-02 — the individual project case studies.
 *
 * Identity, canonical covers and route order stay in `lib/work.ts`. This module
 * only adds editorial content on top of that collection, keyed by the same slug.
 * The build fails if a canonical project has no study or a study invents a slug.
 *
 * Provenance rules:
 *
 * - `client`, `services`, `deliverables`, overview facts and the two published
 *   challenge/outcome records come from the owner's current portfolio project
 *   records (creativecat.digital). They are paraphrased, not expanded.
 * - `creativeDirection` and `identityNotes` describe only what the supplied
 *   artwork shows.
 * - `year` and `timeline` are intentionally absent: the live records repeat a
 *   single "2026" value and no project timeline is published, so neither is
 *   asserted here.
 * - Palette swatches carry their own provenance. "Brand artwork" means the HEX
 *   appears in the project's own guidelines/palette slide; "Published portfolio"
 *   means it comes from the published project metadata; "Artwork-sampled" means
 *   it was sampled from the supplied artwork and is not a certified brand code.
 * - Typography is only claimed for Dipakkhik, whose supplied brand guide names
 *   its families. No other project's typeface is asserted.
 */

export type CaseStudySwatchProvenance =
  | "Brand artwork"
  | "Published portfolio"
  | "Artwork-sampled";

export type CaseStudySwatch = {
  name: string;
  hex: string;
  role: string;
  provenance: CaseStudySwatchProvenance;
};

export type CaseStudyMedia = {
  src: string;
  width: number;
  height: number;
  alt: string;
  caption?: string;
};

export type CaseStudyMediaBlock =
  | { layout: "full"; media: CaseStudyMedia }
  | { layout: "portrait"; media: CaseStudyMedia }
  | { layout: "pair"; left: CaseStudyMedia; right: CaseStudyMedia }
  | {
      layout: "portrait-pair";
      left: CaseStudyMedia;
      right: CaseStudyMedia;
    };

export type CaseStudyVideo = {
  src: string;
  poster?: string;
  /** Display duration, e.g. "00:15". */
  duration?: string;
  /** Describes the film for assistive technology and as a visible caption. */
  description: string;
  /** Natural orientation used to frame thumbnails without letterboxing. */
  aspect?: "landscape" | "portrait";
  /** Optional short badge shown on the featured film (e.g. "4K"). */
  badge?: string;
};

export type CaseStudyTypography = {
  families: readonly { name: string; role: string; note: string }[];
  note: string;
};

export type CaseStudy = {
  slug: string;
  introduction: string;
  /** Live website, only where the owner supplied one. Never guessed. */
  liveUrl?: string;
  client?: string;
  /** Editorial classification derived from the published description. */
  industry?: string;
  category?: string;
  services: readonly string[];
  deliverables: readonly string[];
  overview: readonly string[];
  workScope?: string;
  /** Scope entries with a short explanation each (shown as an accordion). */
  scope?: readonly { title: string; description: string }[];
  /** Project film, only where the owner supplied one. */
  video?: CaseStudyVideo;
  /** Multiple project films, only where the owner supplied more than one. */
  videos?: readonly CaseStudyVideo[];
  challenge?: { challenge: string; approach: string };
  creativeDirection: readonly string[];
  identityNotes: readonly { label: string; value: string }[];
  outcome?: string;
  palette: readonly CaseStudySwatch[];
  paletteNote: string;
  typography?: CaseStudyTypography;
  gallery: readonly CaseStudyMediaBlock[];
  sources: readonly { label: string; href?: string }[];
  verification: string;
};

/** Asset folder when it differs from the route slug. */
const assetFolder = (slug: string) =>
  slug === "splash-shine" ? "splash-n-shine" : slug;

const media = (
  slug: string,
  file: string,
  width: number,
  height: number,
  alt: string,
  caption?: string,
): CaseStudyMedia => ({
  src: `/work/${assetFolder(slug)}/${slug === "gdri" || slug === "project-we" ? "case-study" : "image"}/${encodeURIComponent(file)}`,
  width,
  height,
  alt,
  caption,
});

const projectVideo = (
  slug: string,
  file: string,
  duration: string,
  description: string,
  options?: {
    poster?: string;
    aspect?: "landscape" | "portrait";
    badge?: string;
  },
): CaseStudyVideo => ({
  src: `/work/${assetFolder(slug)}/video/${encodeURIComponent(file)}`,
  duration,
  description,
  ...(options?.poster ? { poster: options.poster } : {}),
  ...(options?.aspect ? { aspect: options.aspect } : {}),
  ...(options?.badge ? { badge: options.badge } : {}),
});

const portfolio = (label: string, slug: string) => ({
  label: `Creative Cat portfolio — ${label}`,
  href: `https://portfolio.creativecat.digital/projects/${slug}`,
});

const coverSource = {
  label: "Canonical cover artwork supplied by the owner (DEL-01C)",
};

export const CASE_STUDIES: readonly CaseStudy[] = [
  {
    slug: "right-sight",
    liveUrl: "https://rightsightedu.com/",
    introduction:
      "A new identity for Rightsight Education, from the first campaign to the first day of class.",
    client: "Rightsight Education",
    industry: "Education",
    category: "Branding",
    services: [
      "Brand Identity",
      "Logo Redesign",
      "Visual System",
      "Brand Guidelines",
    ],
    deliverables: [
      "Logo system and sub-brand marks",
      "Colour palette and brand patterns",
      "Stationery, ID and lanyard system",
      "Social media campaign templates",
    ],
    overview: [
      "Students might first meet Right Sight in an IELTS ad. A parent might see it on a teacher’s ID. We wanted both to recognise the same school, even before they read its name.",
    ],
    scope: [
      {
        title: "Brand identity",
        description:
          "A shared identity for the school, its IELTS courses and its English programme for younger learners.",
      },
      {
        title: "Logo redesign",
        description:
          "A stacked wordmark, a crimson star and a family of course logos that work together.",
      },
      {
        title: "Visual system",
        description:
          "A colour palette and line patterns for stationery, staff credentials, student merchandise and social campaigns.",
      },
      {
        title: "Brand guidelines",
        description:
          "Examples of how to pair the logo, colours and patterns across print and digital formats.",
      },
    ],
    creativeDirection: [
      "We tucked a crimson star into the corner of the R. On a staff badge it’s a small point of recognition. On a backpack, its lines stretch into a pattern you can spot across campus.",
    ],
    identityNotes: [
      { label: "Mark", value: "Radial star derived from five stepped strokes" },
      { label: "Wordmark", value: "Condensed uppercase sans with tight tracking" },
      { label: "Pattern", value: "Radiating line fields and stepped corner motifs" },
      {
        label: "Applications",
        value: "Stationery, ID cards, lanyards, drinkware, social templates",
      },
    ],
    palette: [
      {
        name: "Midnight",
        hex: "#241A57",
        role: "Primary dark surface",
        provenance: "Brand artwork",
      },
      {
        name: "Crimson",
        hex: "#DE1B52",
        role: "Primary accent",
        provenance: "Brand artwork",
      },
      {
        name: "Teal",
        hex: "#00A8AB",
        role: "Supporting accent",
        provenance: "Brand artwork",
      },
      {
        name: "Amber",
        hex: "#F79421",
        role: "Highlight",
        provenance: "Brand artwork",
      },
      {
        name: "Mint",
        hex: "#5ABD88",
        role: "Supporting accent",
        provenance: "Brand artwork",
      },
      {
        name: "Paper",
        hex: "#FFFFFF",
        role: "Light surface",
        provenance: "Brand artwork",
      },
    ],
    paletteNote:
      "Midnight and crimson anchor the identity. Teal, amber and mint give the courses their own colours. The two lines of the name share an edge, keeping the wordmark compact enough for a pen or a badge.",
    gallery: [
      {
        layout: "full",
        media: media(
          "right-sight",
          "identity-overview.webp",
          1279,
          1280,
          "Rightsight Education identity overview with the star mark, mission and vision copy",
          "Identity overview",
        ),
      },
      {
        layout: "pair",
        left: media(
          "right-sight",
          "color-palette.webp",
          1279,
          1280,
          "Rightsight Education colour palette artwork showing five brand colours",
          "Colour palette",
        ),
        right: media(
          "right-sight",
          "brand-patterns.webp",
          1279,
          1280,
          "Rightsight Education curved line pattern studies",
          "Pattern system",
        ),
      },
      {
        layout: "pair",
        left: media(
          "right-sight",
          "merchandise.webp",
          1279,
          1280,
          "Rightsight Education drinkware, bag and pen merchandise",
          "Merchandise",
        ),
        right: media(
          "right-sight",
          "brand-collage.webp",
          1000,
          1000,
          "Collage of Rightsight Education badges, lanyards, visiting cards and stationery",
          "Brand kit collage",
        ),
      },
      {
        layout: "portrait-pair",
        left: media(
          "right-sight",
          "stationery-system.webp",
          787,
          2560,
          "Rightsight Education stationery and credential applications",
          "Stationery and credentials",
        ),
        right: media(
          "right-sight",
          "social-campaign.webp",
          854,
          2560,
          "Rightsight Education IELTS social campaign layout",
          "Social campaign",
        ),
      },
      {
        layout: "full",
        media: media(
          "right-sight",
          "HNY.webp",
          2048,
          2048,
          "Rightsight Education Happy New Year 2025 social greeting post on crimson background",
          "New Year 2025 greeting",
        ),
      },
    ],
    videos: [
      projectVideo(
        "right-sight",
        "reel.webm",
        "00:15",
        "Brand Identity Montage Reel",
        {
          poster: "/work/right-sight/video/posters/reel.webp",
          aspect: "landscape",
          badge: "HD",
        },
      ),
      projectVideo(
        "right-sight",
        "latest intro.webm",
        "00:03",
        "Logo Intro Animation",
        {
          poster: "/work/right-sight/video/posters/latest-intro.webp",
          aspect: "landscape",
        },
      ),
    ],
    sources: [
      portfolio("Rightsight Education", "rightsight-education"),
      coverSource,
      { label: "Archived original brand-kit collage (case-study media)" },
    ],
    verification: "Published project record plus artwork review",
  },
  {
    slug: "zero",
    introduction:
      "A broadcast identity for ZERO TV, built around a single orange signal and a globe-led wordmark.",
    client: "ZERO TV",
    industry: "News media",
    category: "Branding",
    services: [
      "Brand Guidelines",
      "Logo Design",
      "Merchandise Design",
      "Vehicle Branding",
      "Corporate Identity",
      "Office Branding",
    ],
    deliverables: [
      "Logo and orbit mark",
      "Press jackets and vests",
      "ID credentials and lanyards",
      "Microphone flags, pens and mugs",
      "Vehicle branding",
    ],
    overview: [
      "ZERO TV is a news media brand built around timely, accurate storytelling. The identity needed to project authority and trust across both editorial and physical environments.",
      "The system extends from the wordmark into press jackets, credentials, microphone flags, merchandise and vehicle branding. Orange is the constant signal, with black and white doing the supporting work.",
    ],
    workScope:
      "The published scope covers brand guidelines, logo design, merchandise, vehicle branding, corporate identity and office branding. The supplied artwork documents press kit applications, credentials, drinkware and vehicle livery.",
    creativeDirection: [
      "The wordmark sits inside a thin orbital ring, with the globe reading as the final letter. At broadcast scale the mark stays legible, and on merchandise it reduces to a clean orange badge.",
      "The palette is deliberately narrow: a vivid signal orange against carbon black and newsprint white. Press vests, microphone flags and the branded van all use the same high-visibility logic.",
    ],
    identityNotes: [
      { label: "Mark", value: "Wordmark with an orbital ring and globe counter" },
      { label: "Lettering", value: "Wide uppercase sans with an angled Z" },
      {
        label: "Applications",
        value: "Press vest, ID, mic flag, pens, mugs, vehicle livery",
      },
      { label: "Signal", value: "Orange reserved for recognition at distance" },
    ],
    palette: [
      {
        name: "Signal Orange",
        hex: "#FF4B00",
        role: "Primary brand signal",
        provenance: "Published portfolio",
      },
      {
        name: "Carbon",
        hex: "#0F0F0F",
        role: "Primary dark",
        provenance: "Published portfolio",
      },
      {
        name: "Newsprint",
        hex: "#F2F0EC",
        role: "Light surface",
        provenance: "Artwork-sampled",
      },
      {
        name: "Studio Grey",
        hex: "#464646",
        role: "Photographic neutral",
        provenance: "Artwork-sampled",
      },
    ],
    paletteNote:
      "Signal Orange and Carbon are published portfolio values. The two neutrals are sampled from the supplied artwork.",
    gallery: [
      {
        layout: "pair",
        left: media(
          "zero",
          "logo.webp",
          1024,
          1024,
          "ZERO TV orange logo with orbital ring and globe",
          "Primary mark",
        ),
        right: media(
          "zero",
          "Asset 1bede sordar.webp",
          4337,
          4113,
          "ZERO TV orange logo lockup with orbital arc on a solid black ground",
          "Dark ground lockup",
        ),
      },
      {
        layout: "pair",
        left: media(
          "zero",
          "press-vest.webp",
          900,
          601,
          "ZERO TV orange press vest with reflective strips",
          "Press vest",
        ),
        right: media(
          "zero",
          "mic-flag.webp",
          746,
          1024,
          "ZERO TV microphone flag held during a broadcast",
          "Microphone flag",
        ),
      },
      {
        layout: "pair",
        left: media(
          "zero",
          "press-credential.webp",
          1000,
          750,
          "ZERO TV press ID credential and lanyard",
          "Press credential",
        ),
        right: media(
          "zero",
          "blue mic.webp",
          2984,
          4096,
          "ZERO TV branded deep blue foam broadcast microphone windscreen",
          "Studio microphone",
        ),
      },
      {
        layout: "full",
        media: media(
          "zero",
          "vehicle-branding.webp",
          800,
          640,
          "ZERO TV branded van with orange livery on a European street",
          "Vehicle branding",
        ),
      },
      {
        layout: "pair",
        left: media(
          "zero",
          "Asset 1100.webp",
          869,
          692,
          "Zero press ID card and orange lanyard laid out with the Zero wordmark pattern",
          "Press ID and lanyard",
        ),
        right: media(
          "zero",
          "Asset 3100.webp",
          903,
          603,
          "ZERO TV double-sided orange and white business cards",
          "Business cards",
        ),
      },
      {
        layout: "pair",
        left: media(
          "zero",
          "Asset 6100.webp",
          768,
          768,
          "ZERO TV boardroom interior featuring orange seating, accent wall and window mark",
          "Boardroom branding",
        ),
        right: media(
          "zero",
          "Asset 7100.webp",
          765,
          766,
          "ZERO TV broadcast studio desk backed by an illuminated orange brand display",
          "Studio wall display",
        ),
      },
      {
        layout: "pair",
        left: media(
          "zero",
          "Asset 9100.webp",
          900,
          766,
          "Matte orange ceramic mug displaying the white ZERO globe mark",
          "Orange ceramic mug",
        ),
        right: media(
          "zero",
          "Mug_Mockup_1.webp",
          4000,
          3000,
          "White ceramic mug featuring the orange ZERO logo and rim detail",
          "White ceramic mug",
        ),
      },
      {
        layout: "full",
        media: media(
          "zero",
          "pens-white orange.webp",
          8302,
          3648,
          "Pair of white and orange ballpoint pens branded with the ZERO logo",
          "Branded pens",
        ),
      },
      {
        layout: "pair",
        left: media(
          "zero",
          "Asset 4100.webp",
          739,
          739,
          "ZERO TV Bangla news social post with dark photo framing and orange headline",
          "News graphic — 01",
        ),
        right: media(
          "zero",
          "Asset 5100.webp",
          739,
          739,
          "ZERO TV Bangla news social post with orange lower-third banner and centered logo",
          "News graphic — 02",
        ),
      },
      {
        layout: "pair",
        left: media(
          "zero",
          "Artboard 12 (3).webp",
          8534,
          4801,
          "ZERO TV signal orange backdrop featuring lined world map pattern and white logo",
          "World map backdrop",
        ),
        right: media(
          "zero",
          "zero cover.webp",
          8534,
          4801,
          "ZERO TV brand contact card with social handles and website on split orange and white layout",
          "Brand contact card",
        ),
      },
      {
        layout: "full",
        media: media(
          "zero",
          "Artboard 12.webp",
          3712,
          589,
          "Ultra-wide ZERO TV orange banner strip with lined world map graphic",
          "Channel header banner",
        ),
      },
    ],
    videos: [
      projectVideo(
        "zero",
        "Comp 3.webm",
        "00:25",
        "Logo Reveal — Light Edition",
        {
          poster: "/work/zero/video/posters/comp-3.webp",
          aspect: "landscape",
          badge: "HD",
        },
      ),
      projectVideo(
        "zero",
        "Comp 3_1.webm",
        "00:08",
        "Logo Reveal — Dark Edition",
        {
          poster: "/work/zero/video/posters/comp-3-1.webp",
          aspect: "landscape",
        },
      ),
      projectVideo(
        "zero",
        "Opening Intro.webm",
        "00:08",
        "Opening Broadcast Intro",
        {
          poster: "/work/zero/video/posters/opening-intro.webp",
          aspect: "landscape",
        },
      ),
    ],
    sources: [portfolio("ZERO", "zero"), coverSource],
    verification: "Published project record plus artwork review",
  },
  {
    slug: "exciting-sundarban",
    introduction:
      "A place-rooted identity for a Sundarban tour operator, drawing on the tiger, the mangrove and the pull of the wild.",
    client: "Exciting Sundarban",
    industry: "Travel and tourism",
    category: "Branding",
    services: [
      "Logo Design",
      "Brand Guidelines",
      "Social Media Design",
      "Facebook Cover",
      "Logo Mockups",
    ],
    deliverables: [
      "Tiger emblem and wordmark",
      "Brand guidelines",
      "Facebook cover",
      "Social media templates",
      "Logo mockups",
    ],
    overview: [
      "Exciting Sundarban is a tour operator introducing travellers to the world's largest mangrove forest. The identity needed to hold both adventure and natural beauty without becoming a generic tourism badge.",
      "A tiger emblem, a decorative frame and a forest-green field give the brand a recognisable stamp. Social templates extend that language into trip announcements and seasonal offers.",
    ],
    workScope:
      "The published scope covers logo design, brand guidelines, social media design, a Facebook cover and logo mockups. The supplied artwork shows the identity applied to feed posts, a cover image and light and dark logo variants.",
    creativeDirection: [
      "The tiger sits inside a symmetrical line frame, with the wordmark stacked below in a condensed, slightly weathered uppercase. Gold and cream variants let the same stamp work on dark photography or a pale surface.",
      "Social layouts shift to a more editorial travel voice: large serif headlines, Bengali copy, wildlife photography and small service icons. Green stays the anchor while amber warms the campaign work.",
    ],
    identityNotes: [
      { label: "Mark", value: "Tiger emblem inside a symmetrical line frame" },
      { label: "Lettering", value: "Stacked condensed uppercase with a weathered edge" },
      {
        label: "Applications",
        value: "Facebook cover, trip posts, seasonal offers, logo mockups",
      },
      { label: "Voice", value: "Adventure-led, with Bengali and English campaign copy" },
    ],
    palette: [
      {
        name: "Sundarban Green",
        hex: "#1A5C3A",
        role: "Primary brand colour",
        provenance: "Published portfolio",
      },
      {
        name: "Tiger Amber",
        hex: "#F59E0B",
        role: "Warm accent",
        provenance: "Published portfolio",
      },
      {
        name: "Canopy",
        hex: "#2F3F1B",
        role: "Deep natural neutral",
        provenance: "Artwork-sampled",
      },
      {
        name: "River Cream",
        hex: "#F6E8D9",
        role: "Light surface",
        provenance: "Artwork-sampled",
      },
    ],
    paletteNote:
      "The green and amber are published portfolio values; the canopy and cream tones are sampled from the supplied logo and social artwork.",
    gallery: [
      {
        layout: "pair",
        left: media(
          "exciting-sundarban",
          "logo.webp",
          1024,
          1024,
          "Exciting Sundarban tiger logo in gold on a dark green field",
          "Dark logo",
        ),
        right: media(
          "exciting-sundarban",
          "logo-cream.webp",
          1024,
          1024,
          "Exciting Sundarban tiger logo in green on a cream field",
          "Light logo",
        ),
      },
      {
        layout: "portrait",
        media: media(
          "exciting-sundarban",
          "logo ES@2x.webp",
          1508,
          2615,
          "Exciting Sundarban vertical emblem lockup with tiger mark and wordmark",
          "Vertical emblem lockup",
        ),
      },
      {
        layout: "pair",
        left: media(
          "exciting-sundarban",
          "exciting sundarban.webp",
          2048,
          2048,
          "Exciting Sundarban social post showing a lit cruise boat at night with the headline Enjoy The Wild with Elegance",
          "Social post — cruise",
        ),
        right: media(
          "exciting-sundarban",
          "Ex Sunder-06.webp",
          8333,
          8333,
          "Exciting Sundarban promotional social post",
          "Social post — feature",
        ),
      },
      {
        layout: "pair",
        left: media(
          "exciting-sundarban",
          "sundarban post-01.webp",
          8333,
          8333,
          "Exciting Sundarban social post with spotted deer in the forest and the headline Vacation Mode On",
          "Social post — Vacation Mode On",
        ),
        right: media(
          "exciting-sundarban",
          "sundarban post-02.webp",
          8333,
          8333,
          "Exciting Sundarban social campaign post",
          "Social post — campaign 02",
        ),
      },
      {
        layout: "pair",
        left: media(
          "exciting-sundarban",
          "maroba and flamingo_cover.webp",
          8334,
          8334,
          "Exciting Sundarban M L Maroba and Flamingo carousel cover slide",
          "Maroba & Flamingo — cover",
        ),
        right: media(
          "exciting-sundarban",
          "maroba and flamingo_ac food.webp",
          8334,
          8334,
          "Exciting Sundarban social post for the M L Maroba boat with trip dates and a Book Now button",
          "Maroba & Flamingo — AC & food",
        ),
      },
      {
        layout: "pair",
        left: media(
          "exciting-sundarban",
          "maroba and flamingo_guide .webp",
          8334,
          8334,
          "Exciting Sundarban M L Maroba and Flamingo tour guide slide",
          "Maroba & Flamingo — guide",
        ),
        right: media(
          "exciting-sundarban",
          "maroba and flamingo_CTA.webp",
          8334,
          8334,
          "Exciting Sundarban M L Maroba and Flamingo booking call-to-action slide",
          "Maroba & Flamingo — CTA",
        ),
      },
      {
        layout: "pair",
        left: media(
          "exciting-sundarban",
          "sundarban carosal_cover.webp",
          8333,
          8333,
          "Exciting Sundarban tour carousel cover slide",
          "Tour carousel — cover",
        ),
        right: media(
          "exciting-sundarban",
          "sundarban carosal_ac food.webp",
          8333,
          8333,
          "Exciting Sundarban tour carousel slide highlighting AC cabins and dining",
          "Tour carousel — AC & food",
        ),
      },
      {
        layout: "pair",
        left: media(
          "exciting-sundarban",
          "sundarban carosal_guide .webp",
          8333,
          8333,
          "Exciting Sundarban tour carousel guide slide",
          "Tour carousel — guide",
        ),
        right: media(
          "exciting-sundarban",
          "sundarban carosal_CTA.webp",
          8333,
          8333,
          "Exciting Sundarban tour carousel booking call-to-action slide",
          "Tour carousel — CTA",
        ),
      },
      {
        layout: "pair",
        left: media(
          "exciting-sundarban",
          "Artboard 1 copy@300x.webp",
          8334,
          8334,
          "Exciting Sundarban campaign artboard 01",
          "Campaign series — 01",
        ),
        right: media(
          "exciting-sundarban",
          "Artboard 1 copy 2@300x.webp",
          8334,
          8334,
          "Exciting Sundarban campaign artboard 02",
          "Campaign series — 02",
        ),
      },
      {
        layout: "pair",
        left: media(
          "exciting-sundarban",
          "Artboard 1 copy 3@300x.webp",
          8334,
          8334,
          "Exciting Sundarban campaign artboard 03",
          "Campaign series — 03",
        ),
        right: media(
          "exciting-sundarban",
          "Artboard 1 copy 4@300x.webp",
          8334,
          8334,
          "Exciting Sundarban campaign artboard 04",
          "Campaign series — 04",
        ),
      },
      {
        layout: "pair",
        left: media(
          "exciting-sundarban",
          "Artboard 1 copy 5@300x.webp",
          8334,
          8334,
          "Exciting Sundarban campaign artboard 05",
          "Campaign series — 05",
        ),
        right: media(
          "exciting-sundarban",
          "Artboard 1 copy 6@300x.webp",
          8334,
          8335,
          "Exciting Sundarban campaign artboard 06",
          "Campaign series — 06",
        ),
      },
    ],
    videos: [
      projectVideo(
        "exciting-sundarban",
        "REEL 1.webm",
        "00:16",
        "Royal Bengal Tiger & Wildlife Reel",
        {
          poster: "/work/exciting-sundarban/video/posters/reel-1.webp",
          aspect: "portrait",
          badge: "4K",
        },
      ),
      projectVideo(
        "exciting-sundarban",
        "WhatsApp Video 2024-12-06 at 16.30.31_0b83cd41.webm",
        "00:21",
        "Untamed Beauty of Nature Reel",
        {
          poster:
            "/work/exciting-sundarban/video/posters/whatsapp-video-2024-12-06-at-16-30-31-0b83cd41.webp",
          aspect: "portrait",
        },
      ),
    ],
    sources: [
      portfolio("Exciting Sundarban", "exciting-sundarban"),
      coverSource,
    ],
    verification: "Published project record plus artwork review",
  },
  {
    slug: "splash-shine",
    introduction:
      "A high-contrast car-care identity that turns clean into a visual promise.",
    client: "Splash n Shine",
    industry: "Car care and automotive services",
    category: "Branding",
    services: [
      "Brand Guidelines",
      "Logo Design",
      "Visiting Card",
      "Outdoor Banner",
      "Social Media Design",
    ],
    deliverables: [
      "Wave and shine logo",
      "Business cards",
      "Outdoor banner and station signage",
      "Social campaign posts",
    ],
    overview: [
      "Splash n Shine is a professional car wash that needed a vivid, memorable identity to stand apart in a crowded local market.",
      "The system pairs a deep green field with fresh lime, a wave-and-stars mark and confident campaign copy. Cards, signage and social posts all use the same clean, high-contrast language.",
    ],
    workScope:
      "The published scope covers brand guidelines, logo design, visiting cards, an outdoor banner and social media design. The supplied artwork also shows station forecourt branding and a before-and-after campaign.",
    creativeDirection: [
      "The logo draws a rising wave with a cluster of bubbles and stars, set above a light, extended wordmark. Deep green gives the brand a premium car-care tone, while lime keeps it energetic.",
      "Campaign layouts lean on split compositions: a dirty gold car against a clean white one, or a bold headline paired with a single vehicle. Forecourt signage scales the same shapes to architecture.",
    ],
    identityNotes: [
      { label: "Mark", value: "Rising wave with bubbles, stars and a speed line" },
      { label: "Lettering", value: "Light extended sans with a wave-like S" },
      {
        label: "Applications",
        value: "Business cards, outdoor banner, forecourt signage, social posts",
      },
      { label: "Campaign line", value: "“Splash In, Shine Out” used across touchpoints" },
    ],
    palette: [
      {
        name: "Deep Green",
        hex: "#1F4E33",
        role: "Primary surface",
        provenance: "Artwork-sampled",
      },
      {
        name: "Fresh Lime",
        hex: "#91CB6B",
        role: "Primary accent",
        provenance: "Artwork-sampled",
      },
      {
        name: "Pale Lime",
        hex: "#C2E9A2",
        role: "Light accent",
        provenance: "Artwork-sampled",
      },
      {
        name: "Workshop Teal",
        hex: "#013D49",
        role: "Deep print neutral",
        provenance: "Artwork-sampled",
      },
    ],
    paletteNote:
      "Sampled from the supplied artwork. The artwork's green identity is used rather than the blue values in the published metadata, which do not match the visible brand.",
    gallery: [
      {
        layout: "full",
        media: media(
          "splash-shine",
          "Splash-n-Shine-2-1024x576.webp",
          1024,
          576,
          "Splash n Shine banner with a red car and the line Splash in, Shine out",
          "Campaign banner",
        ),
      },
      {
        layout: "pair",
        left: media(
          "splash-shine",
          "SnS-Social-Media-Post-1.webp",
          615,
          615,
          "Splash n Shine social post comparing a dirty car with a clean one",
          "Social media post",
        ),
        right: media(
          "splash-shine",
          "Splash-n-Shine-Business-Card-mockup-1-1024x1024.webp",
          1024,
          1024,
          "Two dark green Splash n Shine business cards on a pale green surface",
          "Business cards",
        ),
      },
      {
        layout: "pair",
        left: media(
          "splash-shine",
          "Splash-n-Shine-Business-Card-mockup-2-1024x768.webp",
          1024,
          768,
          "Stack of Splash n Shine business cards on a grey surface",
          "Business card stack",
        ),
        right: media(
          "splash-shine",
          "Splash-n-Shine-OUTDOOR-BANNER-1024x683.webp",
          1024,
          683,
          "Splash n Shine outdoor advertising panel on a city street",
          "Outdoor banner",
        ),
      },
      {
        layout: "full",
        media: media(
          "splash-shine",
          "Splash-n-Shine-3.webp",
          980,
          634,
          "Splash n Shine branded fuel and car wash station with green signage",
          "Station signage",
        ),
      },
      {
        layout: "portrait",
        media: media(
          "splash-shine",
          "Splash-n-Shine-mockup-512x1024.webp",
          512,
          1024,
          "Splash n Shine brand overview sheet with social posts, cards and outdoor design",
          "Brand overview sheet",
        ),
      },
    ],
    sources: [portfolio("Splash n Shine", "splash-n-shine"), coverSource],
    verification: "Published project record plus artwork review",
  },
  {
    slug: "gdri",
    introduction:
      "An institutional identity for a cross-border development and research foundation.",
    client: "Global Development and Research Initiative Foundation (GDRI)",
    industry: "International development and research",
    category: "Branding",
    services: [
      "Brand Guidelines",
      "Logo Design",
      "Corporate Identity",
      "Social Media Posts",
      "Stationery",
      "Signage",
    ],
    deliverables: [
      "Logo and petal mark",
      "Brand guidelines",
      "Visiting cards, notebooks and pen drives",
      "ID badges and lanyards",
      "Reception signage and email signatures",
    ],
    overview: [
      "The Global Development and Research Initiative is an international NGO working across development and research. The identity needed to read as credible to partners, institutions and field teams alike.",
      "A navy field, a white wordmark and a lime-green petal mark form the core. The system scales from formal stationery to social updates from the field.",
    ],
    workScope:
      "The published scope covers brand guidelines, logo design, corporate identity, social media posts, stationery and signage. The supplied artwork documents stationery and two field-led social layouts.",
    creativeDirection: [
      "The GDRI wordmark is set in a clean humanist sans, with the petal mark forming a circular burst to its right. Navy carries institutional weight; the green mark adds optimism without softening the tone.",
      "Social layouts combine field photography with a navy caption panel and a green footer band. The result keeps the foundation's work visible while holding a consistent institutional frame.",
    ],
    identityNotes: [
      { label: "Mark", value: "Six-petal burst arranged as an open globe" },
      { label: "Lettering", value: "Humanist sans with a wide, stable wordmark" },
      { label: "Applications", value: "Stationery, credentials, signage, social posts" },
      { label: "Tone", value: "Institutional navy with a bright development green" },
    ],
    palette: [
      {
        name: "Institutional Navy",
        hex: "#0A253E",
        role: "Primary surface",
        provenance: "Artwork-sampled",
      },
      {
        name: "Initiative Green",
        hex: "#7DC91D",
        role: "Primary accent",
        provenance: "Artwork-sampled",
      },
      {
        name: "Paper",
        hex: "#FFFFFF",
        role: "Light surface and wordmark",
        provenance: "Artwork-sampled",
      },
      {
        name: "Field Grey",
        hex: "#607080",
        role: "Supporting neutral",
        provenance: "Artwork-sampled",
      },
    ],
    paletteNote:
      "Sampled from the supplied identity and social artwork. The published metadata lists a blue accent that is not present in the visible mark, so the artwork values are used.",
    gallery: [
      {
        layout: "full",
        media: media(
          "gdri",
          "identity.webp",
          1024,
          1024,
          "GDRI logo with white wordmark and lime green petal mark on navy",
          "Primary identity",
        ),
      },
      {
        layout: "pair",
        left: media(
          "gdri",
          "social-development.webp",
          1024,
          1024,
          "GDRI social post showing a team group photograph at a development event",
          "Field update",
        ),
        right: media(
          "gdri",
          "social-field.webp",
          1024,
          1024,
          "GDRI social post documenting a field visit with a green caption band",
          "Project visit",
        ),
      },
      {
        layout: "pair",
        left: media(
          "gdri",
          "Asset 1100.webp",
          1759,
          990,
          "GDRI office reception featuring illuminated wall logo and patterned marble desk front",
          "Reception signage",
        ),
        right: media(
          "gdri",
          "Asset 2100.webp",
          1260,
          720,
          "GDRI meeting room wall branding with geometric green and navy pattern",
          "Meeting room branding",
        ),
      },
      {
        layout: "pair",
        left: media(
          "gdri",
          "biz.webp",
          2524,
          1832,
          "GDRI business cards in navy and white laid beside black notebooks and pens",
          "Business cards",
        ),
        right: media(
          "gdri",
          "enevelop1.webp",
          4000,
          3200,
          "GDRI branded envelopes featuring the wordmark, petal mark and Aiming for Development tagline",
          "Branded envelopes",
        ),
      },
      {
        layout: "pair",
        left: media(
          "gdri",
          "Spiral_Book_Mockup_1.webp",
          2000,
          1300,
          "GDRI spiral-bound notebook with geometric navy, green and orange spine pattern",
          "Spiral notebook — front",
        ),
        right: media(
          "gdri",
          "Spiral_Book_Mockup_3.webp",
          2504,
          1964,
          "GDRI spiral-bound notebook alternate angle on a soft blue backdrop",
          "Spiral notebook — angle",
        ),
      },
      {
        layout: "pair",
        left: media(
          "gdri",
          "Free_Mug_Mockup_2.webp",
          3000,
          2250,
          "White ceramic mug featuring the GDRI logo and geometric base band",
          "Branded mug",
        ),
        right: media(
          "gdri",
          "Free_Tote_Bag_Mockup_4.webp",
          3000,
          2250,
          "Natural canvas tote bag with green straps, GDRI lockup and geometric corner motif",
          "Canvas tote bag",
        ),
      },
      {
        layout: "pair",
        left: media(
          "gdri",
          "GDRI cap-mockup-with-embroidery-effect22.webp",
          6360,
          4322,
          "Navy embroidered caps displaying the GDRI logo and Aiming for Development side mark",
          "Embroidered caps",
        ),
        right: media(
          "gdri",
          "394.webp",
          3000,
          2000,
          "Navy metallic ballpoint pen engraved with the GDRI wordmark and petal mark",
          "Branded pen",
        ),
      },
    ],
    sources: [portfolio("GDRI", "gdri"), coverSource],
    verification: "Published project record plus artwork review",
  },
  {
    slug: "project-we",
    liveUrl: "https://projectwe.info/",
    introduction:
      "A red-led campaign system for social impact storytelling across education, child protection and women's leadership.",
    client: "Project WE",
    industry: "Social impact and advocacy",
    category: "Social Media",
    services: [
      "Social Media Campaign Design",
      "Awareness Post Creatives",
      "Advocacy Communication Visuals",
      "Campaign Art Direction",
      "Social Media Design System",
    ],
    deliverables: [
      "Seven campaign visuals",
      "Education, child protection and safe motherhood posts",
      "Women's leadership and awareness layouts",
      "Reusable campaign design system",
    ],
    overview: [
      "Project WE needed one visual language for several sensitive social themes. The campaign covers education empowerment, child protection, safe motherhood and women's leadership without letting each cause fragment the brand.",
      "A red, white and black system keeps the feed recognisable. Bold headlines, human-centred photography and the Project WE lockup carry the emotional weight while the grid stays consistent.",
    ],
    workScope:
      "The published scope covers social media campaign design, awareness creatives, advocacy communication, art direction and a social design system. The supplied artwork documents the feed across education, child labour, safe motherhood and women's achievement stories.",
    challenge: {
      challenge:
        "The campaign needed to communicate multiple sensitive social themes while preserving one consistent, recognisable identity across every post.",
      approach:
        "A coherent red-led direction, bold headline hierarchy and human-centred imagery keep each visual emotionally strong while remaining instantly identifiable as Project WE.",
    },
    creativeDirection: [
      "Each post opens with a short, direct headline, then lets a portrait or documentary image carry the story. The red band, white type and small WE lockup repeat at the edges so the campaign reads as one series.",
      "The layouts move between English and Bengali without changing the structure. That keeps the system flexible enough for advocacy, celebration and awareness messages.",
    ],
    identityNotes: [
      { label: "Lockup", value: "WE monogram with a radiating star inside a red square" },
      { label: "Lettering", value: "Heavy condensed headlines with a compact sans body" },
      { label: "Layout", value: "Red anchor band, full-bleed portrait, small caption rail" },
      { label: "Language", value: "English and Bengali campaign copy" },
    ],
    outcome:
      "Project WE received a publish-ready awareness creative set that supports storytelling, advocacy and engagement across its key social issues.",
    palette: [
      {
        name: "Campaign Red",
        hex: "#D3293B",
        role: "Primary brand anchor",
        provenance: "Artwork-sampled",
      },
      {
        name: "Deep Red",
        hex: "#7F1B1D",
        role: "Depth and shadow",
        provenance: "Artwork-sampled",
      },
      {
        name: "Ink",
        hex: "#25262A",
        role: "Editorial neutral",
        provenance: "Artwork-sampled",
      },
      {
        name: "Paper",
        hex: "#FAF6F6",
        role: "Light surface",
        provenance: "Artwork-sampled",
      },
    ],
    paletteNote:
      "Sampled from the supplied campaign artwork; the red matches the published campaign direction without treating it as a certified brand code.",
    gallery: [
      {
        layout: "full",
        media: media(
          "project-we",
          "campaign-overview.webp",
          1024,
          512,
          "Project WE campaign overview grid with education, motherhood and child protection posts",
          "Campaign overview",
        ),
      },
      {
        layout: "pair",
        left: media(
          "project-we",
          "education-story.webp",
          1024,
          1024,
          "Project WE education empowerment post featuring a graduate",
          "Education",
        ),
        right: media(
          "project-we",
          "child-labour.webp",
          1024,
          1024,
          "Project WE World Day Against Child Labour campaign post",
          "Child protection",
        ),
      },
      {
        layout: "pair",
        left: media(
          "project-we",
          "chess-champion.webp",
          1024,
          1024,
          "Project WE post celebrating a national women's chess champion",
          "Women's leadership",
        ),
        right: media(
          "project-we",
          "safe-motherhood.webp",
          1024,
          1024,
          "Project WE safe motherhood campaign post with a newborn's feet",
          "Safe motherhood",
        ),
      },
      {
        layout: "full",
        media: media(
          "project-we",
          "campaign-illustration.webp",
          1024,
          1024,
          "Project WE illustrated campaign post with a mother and child",
          "Campaign illustration",
        ),
      },
    ],
    sources: [portfolio("Project WE", "project-we"), coverSource],
    verification: "Published project record plus artwork review",
  },
  {
    slug: "dipakkhik",
    liveUrl: "https://dipakkhik.com/",
    introduction:
      "A complete visual identity for a photography studio, from a Bengali logotype to stationery, merchandise and social layouts.",
    client: "Dipakkhik",
    industry: "Photography",
    category: "Branding",
    services: [
      "Brand Identity Design",
      "Logo System",
      "Typography and Colour Guidelines",
      "Stationery Design",
      "Merchandise Mockups",
      "Social Media Creative Direction",
    ],
    deliverables: [
      "Bengali logo system and placement rules",
      "Typography and colour guidelines",
      "Graphic elements and patterns",
      "Stationery and merchandise",
      "Social media showcase layouts",
    ],
    overview: [
      "Dipakkhik is a photography studio working across weddings, portraits, events and commercial commissions. The brand needed to hold premium visual storytelling across digital showcases, print and merchandise.",
      "The identity is built on a Bengali logotype, a deep plum field and a modular set of frames and marks. It is documented as a full brand profile rather than a single logo application.",
    ],
    workScope:
      "The published scope covers brand identity, the logo system, typography and colour guidelines, stationery, merchandise and social creative direction. The supplied brand guide also documents logo placement, graphic elements and presentation layouts.",
    challenge: {
      challenge:
        "The studio required a premium yet flexible identity that could work across digital showcases, print collateral and merchandise while keeping a distinctive visual signature.",
      approach:
        "A structured identity language centred on deep plum tones, contrast accents, Bengali logotype personality and modular brand elements that scale from social posts to physical materials.",
    },
    creativeDirection: [
      "The mark pairs a Bengali wordmark with a camera-frame device, giving the studio a recognisable signature without relying on a generic lens icon. Deep plum and horizon pink carry most applications, with lucid pink opening up lighter layouts.",
      "The brand guide sets a clear hierarchy: Clash Display for headlines, Waterfall Regular as a script accent, and Metropolis for paragraphs. The same grid then moves from stationery to apparel and social templates.",
    ],
    identityNotes: [
      { label: "Mark", value: "Bengali logotype inside a camera-frame device" },
      { label: "Display type", value: "Clash Display and Waterfall Regular" },
      { label: "Body type", value: "Metropolis" },
      { label: "Applications", value: "Stationery, merchandise, social templates, brand guide" },
    ],
    outcome:
      "Dipakkhik received a complete visual profile ready for online campaigns, client materials, team wear and branded production assets.",
    palette: [
      {
        name: "Wedding Purple",
        hex: "#311222",
        role: "Brand colour, background, dark mode",
        provenance: "Brand artwork",
      },
      {
        name: "Horizon Pink",
        hex: "#F94872",
        role: "Highlights and thin elements",
        provenance: "Brand artwork",
      },
      {
        name: "Lucid Pink",
        hex: "#FBE1EC",
        role: "Main light-mode colour",
        provenance: "Brand artwork",
      },
    ],
    paletteNote:
      "These values and roles are copied from the supplied brand guide. The guide also defines a “Buttery Mica” gradient reserved for display typography; it has no single HEX value and is not shown as a swatch.",
    typography: {
      families: [
        {
          name: "Clash Display",
          role: "Display and headlines",
          note: "Shown in light, regular, medium and bold in the supplied guide.",
        },
        {
          name: "Waterfall Regular",
          role: "Script accent",
          note: "Used for variable display glyphs and editorial flourishes.",
        },
        {
          name: "Metropolis",
          role: "Paragraph and body copy",
          note: "The guide's paragraph family for longer text.",
        },
      ],
      note: "Named in the supplied Dipakkhik brand guide. Waterfall Regular and Metropolis are not bundled with this site, so only Clash Display can be rendered as a live specimen here.",
    },
    gallery: [
      {
        layout: "full",
        media: media(
          "dipakkhik",
          "brand-profile.webp",
          1024,
          492,
          "Dipakkhik brand profile spread with Bengali logotype and plum background",
          "Brand profile",
        ),
      },
      {
        layout: "pair",
        left: media(
          "dipakkhik",
          "typography.webp",
          1024,
          576,
          "Dipakkhik brand guide typography slide naming Clash Display and Waterfall Regular",
          "Typography system",
        ),
        right: media(
          "dipakkhik",
          "brand-colours.webp",
          1024,
          576,
          "Dipakkhik brand guide colour slide with four named swatches",
          "Colour system",
        ),
      },
      {
        layout: "pair",
        left: media(
          "dipakkhik",
          "graphic-elements.webp",
          1024,
          576,
          "Dipakkhik graphic element studies and frame devices",
          "Graphic elements",
        ),
        right: media(
          "dipakkhik",
          "social-posters.webp",
          1024,
          576,
          "Dipakkhik wedding social media poster layouts",
          "Social layouts",
        ),
      },
      {
        layout: "pair",
        left: media(
          "dipakkhik",
          "merchandise.webp",
          1024,
          576,
          "Dipakkhik merchandise including mugs, lanyards and apparel",
          "Merchandise",
        ),
        right: media(
          "dipakkhik",
          "stationery.webp",
          1024,
          576,
          "Dipakkhik stationery including boxes, pens and notebooks",
          "Stationery",
        ),
      },
      {
        layout: "pair",
        left: media(
          "dipakkhik",
          "dipakkhik-02.webp",
          1024,
          576,
          "Dipakkhik About slide describing the studio's passion for visual storytelling",
          "About Dipakkhik",
        ),
        right: media(
          "dipakkhik",
          "dipakkhik-05.webp",
          1024,
          576,
          "Dipakkhik logo placement slide on light and dark backgrounds",
          "Logo placement",
        ),
      },
      {
        layout: "pair",
        left: media(
          "dipakkhik",
          "dipakkhik-07.webp",
          1024,
          576,
          "Dipakkhik logo exclusion zone diagram",
          "Logo exclusion zone",
        ),
        right: media(
          "dipakkhik",
          "dipakkhik-11.webp",
          1024,
          576,
          "Dipakkhik paragraph typography slide showing the Metropolis family",
          "Paragraph typography",
        ),
      },
      {
        layout: "full",
        media: media(
          "dipakkhik",
          "dipakkhik-01.webp",
          1024,
          576,
          "Dipakkhik extras slide with photographer vest, envelope and folder applications",
          "Extras",
        ),
      },
    ],
    videos: [
      projectVideo(
        "dipakkhik",
        "Outro intro insert logo.webm",
        "01:01",
        "Intro & Outro Brand Film",
        {
          poster: "/work/dipakkhik/video/posters/outro-intro-showcase.webp",
          aspect: "landscape",
          badge: "4K",
        },
      ),
      projectVideo(
        "dipakkhik",
        "intro 1.webm",
        "00:08",
        "Logo Intro Animation",
        {
          poster: "/work/dipakkhik/video/posters/intro-1.webp",
          aspect: "landscape",
        },
      ),
      projectVideo(
        "dipakkhik",
        "Outro 1.webm",
        "00:06",
        "Outro Reveal — Light",
        {
          poster: "/work/dipakkhik/video/posters/outro-1.webp",
          aspect: "landscape",
        },
      ),
      projectVideo(
        "dipakkhik",
        "Outro 2.webm",
        "00:06",
        "Outro Reveal — Dark",
        {
          poster: "/work/dipakkhik/video/posters/outro-2.webp",
          aspect: "landscape",
        },
      ),
    ],
    sources: [portfolio("Dipakkhik", "dipakkhik"), coverSource],
    verification: "Published project record plus artwork review",
  },
  {
    slug: "urbancut",
    introduction:
      "A barbershop identity with vintage signage warmth and a sharp, editorial wordmark.",
    client: "Urbancut Salon",
    industry: "Barbering and grooming",
    category: "Branding",
    services: [
      "Brand Guidelines",
      "Logo Design",
      "Signage",
      "Print Collateral",
      "Outdoor Mockups",
    ],
    deliverables: [
      "Logo variants and glass-etched signage",
      "Outdoor signage and door displays",
      "Visiting cards",
      "Spray bottle and product branding",
    ],
    overview: [
      "URBANCUT is a premium barbershop that needed a bold, masculine identity with a vintage edge. The brand had to work at street level as well as on print and product.",
      "A condensed wordmark, a scissors counter and a warm wine-and-cream palette create the signature. Signage, cards and product labels extend the same language.",
    ],
    workScope:
      "The published scope covers brand guidelines, logo design, signage, print collateral and outdoor mockups. The supplied artwork documents glass and hanging signs, cards, door graphics and product packaging.",
    creativeDirection: [
      "The wordmark uses a tall condensed display face with a scissors mark replacing the X. It reads as a stamp or a shop sign rather than a polite corporate logo.",
      "Wine, cream and warm orange keep the identity vintage without becoming sepia. Glass etching, illuminated ovals and product labels all use the same high-contrast pairing.",
    ],
    identityNotes: [
      { label: "Mark", value: "Condensed wordmark with scissors forming the X" },
      { label: "Lettering", value: "Tall display serif-sans hybrid with a vintage cut" },
      { label: "Applications", value: "Glass sign, hanging sign, cards, labels, door graphics" },
      { label: "Tone", value: "Warm barbershop craft with a premium finish" },
    ],
    palette: [
      {
        name: "Barber Wine",
        hex: "#8A3641",
        role: "Primary accent",
        provenance: "Artwork-sampled",
      },
      {
        name: "Vintage Cream",
        hex: "#E3D7AA",
        role: "Light surface",
        provenance: "Artwork-sampled",
      },
      {
        name: "Sign Orange",
        hex: "#F56535",
        role: "Illuminated signage",
        provenance: "Artwork-sampled",
      },
      {
        name: "Espresso",
        hex: "#211C18",
        role: "Deep neutral",
        provenance: "Artwork-sampled",
      },
      {
        name: "Stone",
        hex: "#A19890",
        role: "Material neutral",
        provenance: "Artwork-sampled",
      },
    ],
    paletteNote:
      "Sampled from the supplied signage, card and product artwork; these are presentation values, not certified brand codes.",
    gallery: [
      {
        layout: "full",
        media: media(
          "urbancut",
          "Urban-Cut-logo-mockup-2-1024x650.webp",
          1024,
          650,
          "Urbancut hanging shield-shaped shop sign",
          "Hanging sign",
        ),
      },
      {
        layout: "pair",
        left: media(
          "urbancut",
          "Urban-Cut-outddoor-mockup-1024x683.webp",
          1024,
          683,
          "Urbancut price board on an easel beside a wooden shop door",
          "Price board",
        ),
        right: media(
          "urbancut",
          "Urban-Cut-spray-mockup-1024x768.webp",
          1024,
          768,
          "Urbancut amber spray bottle, pump bottle and jar",
          "Product branding",
        ),
      },
      {
        layout: "pair",
        left: media(
          "urbancut",
          "Urban-Cut-Visiting-Card-1024x640 (1).webp",
          1024,
          640,
          "Urbancut maroon and cream visiting cards on a stone surface",
          "Visiting cards",
        ),
        right: media(
          "urbancut",
          "Urban-Cut-Visiting-Card-1024x640.webp",
          1024,
          683,
          "Urbancut illuminated oval sign above a shop entrance",
          "Illuminated oval sign",
        ),
      },
      {
        layout: "portrait-pair",
        left: media(
          "urbancut",
          "Urban-Cut-outdoor-doorr-mockup-779x1024.webp",
          779,
          1024,
          "Urbancut logo on a shopfront door panel",
          "Door display",
        ),
        right: media(
          "urbancut",
          "mockup-327x1024.webp",
          327,
          1024,
          "Urbancut brand sheet with logo variants, colour swatches and applications",
          "Brand sheet",
        ),
      },
    ],
    sources: [portfolio("URBANCUT", "urbancut"), coverSource],
    verification: "Published project record plus artwork review",
  },
  {
    slug: "yogic-rhythm",
    introduction:
      "A calm, spirited identity for a yoga studio, carried by a lotus figure and plum tones.",
    client: "Yogic Rhythm",
    industry: "Wellness and yoga",
    category: "Social Media",
    services: [
      "Logo Design",
      "Facebook Cover",
      "Social Media Posts",
      "Brand Identity",
      "Brand Guidelines",
    ],
    deliverables: [
      "Lotus meditator logo",
      "Facebook cover",
      "Social media post series",
      "Brand guidelines",
    ],
    overview: [
      "Yogic Rhythm is a wellness and yoga studio seeking an identity as harmonious as its practice. The brand needed to feel spiritual and calming without becoming passive.",
      "A white lotus figure on plum, soft gradients and a steady social cadence carry the identity. Campaign posts move between class promotion, seasonal greetings and practical yoga facts.",
    ],
    workScope:
      "The published scope covers logo design, a Facebook cover, social media posts, brand identity and brand guidelines. The supplied artwork documents the logo, cover and a broad social series.",
    creativeDirection: [
      "The mark turns a seated meditator into a lotus flower in a single white silhouette. Plum and magenta give it depth, while cream and sand keep the social layouts breathable.",
      "Posts use large type, cut-out photography and soft circular fields. Seasonal Bengali greetings sit comfortably beside class schedules because the grid and palette stay constant.",
    ],
    identityNotes: [
      { label: "Mark", value: "Seated meditator formed as a white lotus" },
      { label: "Lettering", value: "Wide spaced serif caps with a thin supporting line" },
      { label: "Applications", value: "Facebook cover, class posts, seasonal greetings, fact cards" },
      { label: "Tone", value: "Calm, spiritual and community-facing" },
    ],
    palette: [
      {
        name: "Plum",
        hex: "#631054",
        role: "Primary surface",
        provenance: "Artwork-sampled",
      },
      {
        name: "Burgundy",
        hex: "#62172B",
        role: "Deep campaign tone",
        provenance: "Artwork-sampled",
      },
      {
        name: "Blush",
        hex: "#AB2A59",
        role: "Warm accent",
        provenance: "Artwork-sampled",
      },
      {
        name: "Sand",
        hex: "#FDD8A2",
        role: "Warm highlight",
        provenance: "Artwork-sampled",
      },
      {
        name: "Cream",
        hex: "#FFFCF8",
        role: "Light surface",
        provenance: "Artwork-sampled",
      },
    ],
    paletteNote:
      "Sampled from the supplied logo, cover and social artwork. The published metadata lists violet values that do not match the plum-and-magenta identity, so the artwork values are used.",
    gallery: [
      {
        layout: "full",
        media: media(
          "yogic-rhythm",
          "facebook-cover.webp",
          1024,
          500,
          "Yogic Rhythm Facebook cover with a yoga silhouette and plum gradient",
          "Facebook cover",
        ),
      },
      {
        layout: "pair",
        left: media(
          "yogic-rhythm",
          "logo.webp",
          1024,
          1024,
          "Yogic Rhythm white lotus meditator logo on plum",
          "Logo",
        ),
        right: media(
          "yogic-rhythm",
          "online-classes.webp",
          1024,
          1024,
          "Yogic Rhythm online yoga classes social post",
          "Online classes",
        ),
      },
      {
        layout: "pair",
        left: media(
          "yogic-rhythm",
          "alignment-post.webp",
          1024,
          1024,
          "Yogic Rhythm alignment is important social post",
          "Alignment post",
        ),
        right: media(
          "yogic-rhythm",
          "yoga-facts.webp",
          1024,
          1024,
          "Yogic Rhythm yoga facts social post about the number of styles",
          "Yoga facts",
        ),
      },
      {
        layout: "pair",
        left: media(
          "yogic-rhythm",
          "10-dis-Yogic-1024x1024.webp",
          1024,
          1024,
          "Yogic Rhythm social post announcing a new yoga trainer in Khulna City with an early bird discount",
          "Trainer announcement",
        ),
        right: media(
          "yogic-rhythm",
          "Yogic-p.boishakh-02-1024x1024.webp",
          1024,
          1024,
          "Yogic Rhythm Bengali New Year greeting with traditional masks",
          "Pohela Boishakh greeting",
        ),
      },
      {
        layout: "pair",
        left: media(
          "yogic-rhythm",
          "Yogic-post-04-1024x1024.webp",
          1024,
          1024,
          "Yogic Rhythm Alignment is Important post, alternate crop",
          "Alignment post — alternate layout",
        ),
        right: media(
          "yogic-rhythm",
          "yogic-work-facts (2).webp",
          2043,
          2043,
          "Yogic Rhythm Yoga Facts post about anxiety relief through practicing yoga",
          "Yoga Facts — anxiety relief",
        ),
      },
    ],
    sources: [
      portfolio("Yogic Rhythm", "yogic-rhythm"),
      coverSource,
    ],
    verification: "Published project record plus artwork review",
  },
  {
    slug: "juicry-cafe",
    introduction:
      "A menu-led social media series for a restaurant and cafe, built around close, appetising photography.",
    liveUrl: "https://juicery.cafe/",
    client: "Juicery Cafe",
    industry: "Food and beverage",
    category: "Social Media",
    services: ["Social Media Design", "Menu Promotion Posts"],
    deliverables: [
      "Drink feature posts",
      "Dessert and snack posts",
      "Seasonal special menu post",
    ],
    overview: [
      "Juicery Cafe is a modern restaurant with a menu made to make your mouth water, serving delicious food for 45 years. Guests are invited to enjoy a seasonal menu and the beauty of naturalness.",
      "The supplied artwork is a social media series that puts one menu item in front of the viewer at a time, from cocktails and mocktails to coffees, croissants and snacks.",
    ],
    workScope:
      "The supplied artwork covers a series of social media posts for menu items, including a seasonal Baisakhi special. No further scope has been published.",
    creativeDirection: [
      "Each post lets one dish or drink fill the frame. Type is set large beside the product, and the round Juicery Cafe badge sits in the same corner every time so the series reads as one family.",
      "Dark, moody layouts suit the cocktails and coffees, while the Baisakhi special switches to a warm cream field with a patterned border for the festive menu.",
    ],
    identityNotes: [
      { label: "Mark", value: "Round red Juicery Cafe badge on every post" },
      { label: "Applications", value: "Menu item posts and a seasonal special" },
      { label: "Photography", value: "Close, warm, shallow-focus food and drink shots" },
      { label: "Tone", value: "Appetising, warm and inviting" },
    ],
    palette: [
      {
        name: "Badge Red",
        hex: "#A3241F",
        role: "Logo badge",
        provenance: "Artwork-sampled",
      },
      {
        name: "Charcoal",
        hex: "#1B1B1B",
        role: "Dark post background",
        provenance: "Artwork-sampled",
      },
      {
        name: "Yolk",
        hex: "#FFD100",
        role: "Headline accent",
        provenance: "Artwork-sampled",
      },
      {
        name: "Cream",
        hex: "#F3F3DA",
        role: "Special menu field",
        provenance: "Artwork-sampled",
      },
    ],
    paletteNote:
      "Sampled from the supplied post artwork. No brand guideline was provided.",
    gallery: [
      {
        layout: "pair",
        left: media("juicry-cafe", "Aam Panna.webp", 8333, 8333, "Juicery Cafe Baisakhi special menu post for Aam Panna, a green mango cooler", "Aam Panna"),
        right: media("juicry-cafe", "Appletini.webp", 4000, 4000, "Juicery Cafe Appletini post with a yellow cocktail and fresh apples", "Appletini"),
      },
      {
        layout: "pair",
        left: media("juicry-cafe", "Apprange.webp", 4000, 4000, "Juicery Cafe Apprange post, an apple and orange martini", "Apprange"),
        right: media("juicry-cafe", "Bluestraw martini.webp", 1254, 1254, "Juicery Cafe Bluestraw Martini post on a dark background", "Bluestraw Martini"),
      },
      {
        layout: "pair",
        left: media("juicry-cafe", "wild berry.webp", 1254, 1254, "Juicery Cafe Wild Berry Martini post with a hand holding the glass", "Wild Berry Martini"),
        right: media("juicry-cafe", "Lemon mint.webp", 4000, 4000, "Juicery Cafe Lemon Mint post with a green drink in a double-wall glass", "Lemon Mint"),
      },
      {
        layout: "pair",
        left: media("juicry-cafe", "Lemon ice tea.webp", 4000, 4000, "Juicery Cafe Lemon Iced Tea post with mint and a black straw", "Lemon Iced Tea"),
        right: media("juicry-cafe", "Hot chocolate.webp", 4000, 4000, "Juicery Cafe Hot Chocolate post with patterned latte art", "Hot Chocolate"),
      },
      {
        layout: "pair",
        left: media("juicry-cafe", "Hot moccha.webp", 8333, 8333, "Juicery Cafe Hot Mocha post with a black cup on a wooden tray", "Hot Mocha"),
        right: media("juicry-cafe", "White moccha.webp", 4000, 4000, "Juicery Cafe White Mocha post with latte art", "White Mocha"),
      },
      {
        layout: "pair",
        left: media("juicry-cafe", "Croissants.webp", 4000, 4000, "Juicery Cafe croissants post, layers of magic", "Croissants"),
        right: media("juicry-cafe", "Chicken meat ball.webp", 4000, 4000, "Juicery Cafe chicken meatball post with a dipping sauce", "Chicken Meatball"),
      },
    ],
    videos: [
      projectVideo(
        "juicry-cafe",
        "restaurant promo showreel.webm",
        "00:47",
        "Restaurant Promo Showreel",
        {
          poster: "/work/juicry-cafe/video/posters/showreel.webp",
          aspect: "landscape",
          badge: "4K",
        },
      ),
      projectVideo(
        "juicry-cafe",
        "10. chicken wrap.webm",
        "01:06",
        "Chicken Wrap",
        {
          poster: "/work/juicry-cafe/video/posters/chicken-wrap.webp",
          aspect: "landscape",
        },
      ),
      projectVideo(
        "juicry-cafe",
        "18. stuffed chicken breast with Spanish rice.webm",
        "01:06",
        "Stuffed Chicken Breast with Spanish Rice",
        {
          poster: "/work/juicry-cafe/video/posters/stuffed-chicken.webp",
          aspect: "landscape",
        },
      ),
      projectVideo(
        "juicry-cafe",
        "07. French Beef Croissant sandwich.webm",
        "00:28",
        "French Beef Croissant Sandwich",
        {
          poster: "/work/juicry-cafe/video/posters/croissant-sandwich.webp",
          aspect: "portrait",
        },
      ),
      projectVideo(
        "juicry-cafe",
        "08. BLUESTRAW MARTINI.webm",
        "00:31",
        "Bluestraw Martini",
        {
          poster: "/work/juicry-cafe/video/posters/bluestraw-martini.webp",
          aspect: "portrait",
        },
      ),
      projectVideo(
        "juicry-cafe",
        "13. latte.webm",
        "00:13",
        "Latte",
        {
          poster: "/work/juicry-cafe/video/posters/latte.webp",
          aspect: "portrait",
        },
      ),
    ],
    sources: [
      { label: "Owner-supplied project text and live website" },
      coverSource,
    ],
    verification: "Owner-supplied project text plus artwork review",
  },
  {
    slug: "draft-shop",
    introduction:
      "A social media campaign and short-form video series for Draft Shop, showcasing everyday cotton T-shirts, combo offers and graphic prints.",
    liveUrl: "https://www.draftshopbd.com",
    client: "Draft Shop",
    industry: "Apparel and fashion",
    category: "Social Media",
    services: [
      "Social Media Design",
      "Product Showcase Posts",
      "Promotional Reels",
    ],
    deliverables: [
      "Colour-variant T-shirt product cards",
      "3-piece combo bundle campaign posts",
      "Occasion tribute post (International Labour Day)",
      "Short-form vertical product reels",
    ],
    overview: [
      "Draft Shop is an apparel brand focused on everyday comfortable T-shirts and graphic tees sold directly online at draftshopbd.com.",
      "The supplied work brings together a clean product-focused social media series—spotlighting individual colourways, 999 TK three-piece combo offers and seasonal messaging—paired with vertical reels that show fit, fabric and print detail in motion.",
    ],
    workScope:
      "The supplied artwork covers a series of square social media posts for core T-shirt colourways, bundle promotions and a Labour Day tribute, plus three vertical product reels.",
    creativeDirection: [
      "Each colourway post frames the folded collar and knit texture cleanly inside a fine hairline border on a soft off-white ground, keeping the Draftshop wordmark anchored top-left and the web address bottom-right.",
      "Promotional combo posts switch to warm wood or cool graphic backdrops so bundle pricing stands out immediately, while the vertical reels bring real wear, graphic prints and typography directly to the feed.",
    ],
    identityNotes: [
      { label: "Wordmark", value: "Bold italic Draftshop mark with folded ribbon icon" },
      { label: "Grid frame", value: "Thin rounded hairline border holding every post together" },
      { label: "Product cards", value: "Angled close-ups across black, white, berry, green and purple tees" },
      { label: "Motion", value: "Three vertical 4K reels featuring graphic prints and fit" },
    ],
    palette: [
      {
        name: "Charcoal",
        hex: "#1B1C20",
        role: "Wordmark, frame and core tee",
        provenance: "Artwork-sampled",
      },
      {
        name: "Studio Grey",
        hex: "#EBECEF",
        role: "Product card ground",
        provenance: "Artwork-sampled",
      },
      {
        name: "Combo Teal",
        hex: "#3A8D9C",
        role: "Bundle campaign accent",
        provenance: "Artwork-sampled",
      },
      {
        name: "Berry Wine",
        hex: "#8A2454",
        role: "Featured colourway highlight",
        provenance: "Artwork-sampled",
      },
    ],
    paletteNote:
      "Sampled from the supplied post artwork. No brand guideline was provided.",
    gallery: [
      {
        layout: "pair",
        left: media(
          "draft-shop",
          "495281127_1212093027593303_5446177870542242340_n.webp",
          2048,
          2048,
          "Draft Shop black cotton T-shirt product card inside a thin hairline frame",
          "Black T-shirt",
        ),
        right: media(
          "draft-shop",
          "495357857_1212093014259971_8827039777032599656_n.webp",
          2048,
          2048,
          "Draft Shop white cotton T-shirt product card on a soft grey background",
          "White T-shirt",
        ),
      },
      {
        layout: "pair",
        left: media(
          "draft-shop",
          "495373802_1212100867592519_2985509319734329180_n.webp",
          2048,
          2048,
          "Draft Shop berry wine cotton T-shirt product card",
          "Berry wine T-shirt",
        ),
        right: media(
          "draft-shop",
          "495573431_1212094397593166_8342848233347491170_n.webp",
          2048,
          2048,
          "Draft Shop forest green cotton T-shirt product card",
          "Forest green T-shirt",
        ),
      },
      {
        layout: "pair",
        left: media(
          "draft-shop",
          "495579351_1212093174259955_6930385478854154919_n.webp",
          2048,
          2048,
          "Draft Shop purple cotton T-shirt product card",
          "Purple T-shirt",
        ),
        right: media(
          "draft-shop",
          "495508384_1212093140926625_2346135917531138489_n.webp",
          2000,
          2000,
          "Draft Shop 3-piece comfortable T-shirt combo offer for 999 Taka on dark wood",
          "Combo offer — dark wood",
        ),
      },
      {
        layout: "pair",
        left: media(
          "draft-shop",
          "495530697_1208507894618483_9052099101716073011_n.webp",
          2048,
          2048,
          "Draft Shop 3-piece T-shirt bundle offer with free delivery badge",
          "Combo offer — blue bundle",
        ),
        right: media(
          "draft-shop",
          "494642421_1205219304947342_8410379061050624132_n.webp",
          960,
          960,
          "Draft Shop International Labour Day post with stitching embroidery typography on blue fabric",
          "International Labour Day",
        ),
      },
    ],
    videos: [
      projectVideo(
        "draft-shop",
        "DraftShop Reel 3.webm",
        "00:32",
        "Graphic Tee Showcase Reel",
        {
          poster: "/work/draft-shop/video/posters/draftshop-reel-3.webp",
          aspect: "portrait",
          badge: "4K",
        },
      ),
      projectVideo(
        "draft-shop",
        "Draft shop reel 3.webm",
        "00:22",
        "Everyday Comfort Tee Reel",
        {
          poster: "/work/draft-shop/video/posters/draft-shop-reel-3.webp",
          aspect: "portrait",
        },
      ),
      projectVideo(
        "draft-shop",
        "draftshop Reel 2.webm",
        "00:12",
        "Bengali Typography Tee Reel",
        {
          poster: "/work/draft-shop/video/posters/draftshop-reel-2.webp",
          aspect: "portrait",
        },
      ),
    ],
    sources: [
      { label: "Owner-supplied campaign artwork and video reels" },
      coverSource,
    ],
    verification: "Artwork and video reel review",
  },
  {
    slug: "ftz-smart-security",
    introduction:
      "A social media campaign and product video series for FTZ Smart Security, covering smart CCTV, access control, solar systems and home automation.",
    liveUrl: "https://www.ftzbd.com",
    client: "FTZ Smart Security",
    industry: "Smart home and security technology",
    category: "Social Media",
    services: [
      "Social Media Design",
      "Product Explainer Videos",
      "Promotional Reels",
    ],
    deliverables: [
      "Smart security and solar product posts",
      "Bilingual campaign creatives (English and Bangla)",
      "Product explainer and demo videos",
      "Short-form vertical feature reels",
    ],
    overview: [
      "FTZ Smart Security supplies smart home automation, surveillance cameras, digital door locks, gate openers and solar power systems across Bangladesh.",
      "The supplied work combines a cohesive social media product series with presenter-led explainer videos and motion reels that highlight features like 360-degree monitoring, remote access, motion detection and everyday smart living.",
    ],
    workScope:
      "The supplied artwork covers nine square social media campaign posts alongside six product videos spanning camera guides, smart curtain openers, automated cloth hangers, smart home tours and short vertical feature reels.",
    creativeDirection: [
      "Product posts sit on bright cool-blue to deep-indigo gradients with crisp product cutouts, compact icon callouts and clear bilingual headlines so key benefits scan instantly on mobile feeds.",
      "The motion series pairs presenter-led walkthroughs with clean overlay graphics and quick vertical product reels carrying the FTZ badge and ftzbd.com URL.",
    ],
    identityNotes: [
      { label: "Badge", value: "Circular FTZ globe mark anchored across campaign creatives" },
      { label: "Language", value: "English and Bangla product headlines and feature callouts" },
      { label: "Color system", value: "Cool sky blue to deep indigo with bright white product staging" },
      { label: "Motion", value: "Presenter-led product demos paired with vertical feature reels" },
    ],
    palette: [
      {
        name: "Signal Indigo",
        hex: "#1E3A8A",
        role: "Headline and dark gradient base",
        provenance: "Artwork-sampled",
      },
      {
        name: "Sky Wash",
        hex: "#DCE9FF",
        role: "Light campaign background",
        provenance: "Artwork-sampled",
      },
      {
        name: "Tech Blue",
        hex: "#3B82F6",
        role: "Accent and icon highlight",
        provenance: "Artwork-sampled",
      },
      {
        name: "Smart Cyan",
        hex: "#22D3EE",
        role: "Motion graphic highlight",
        provenance: "Artwork-sampled",
      },
    ],
    paletteNote:
      "Sampled from the supplied campaign artwork and video graphics. No brand guideline was provided.",
    gallery: [
      {
        layout: "pair",
        left: media(
          "ftz-smart-security",
          "photo_2026-04-01_14-19-38.webp",
          1280,
          1280,
          "FTZ Smart Security social campaign creative 01",
          "Campaign post — 01",
        ),
        right: media(
          "ftz-smart-security",
          "photo_2026-04-01_14-20-02.webp",
          1280,
          1280,
          "FTZ Smart Security social campaign creative 02",
          "Campaign post — 02",
        ),
      },
      {
        layout: "pair",
        left: media(
          "ftz-smart-security",
          "photo_2026-04-01_14-20-07.webp",
          1280,
          1280,
          "FTZ Smart Security social campaign creative 03",
          "Campaign post — 03",
        ),
        right: media(
          "ftz-smart-security",
          "photo_2026-04-01_14-20-12.webp",
          1280,
          1280,
          "FTZ Smart Security social campaign creative 04",
          "Campaign post — 04",
        ),
      },
      {
        layout: "pair",
        left: media(
          "ftz-smart-security",
          "photo_2026-04-01_14-20-17.webp",
          1280,
          1280,
          "FTZ Smart Security social campaign creative 05",
          "Campaign post — 05",
        ),
        right: media(
          "ftz-smart-security",
          "photo_2026-04-01_14-20-21.webp",
          1280,
          1280,
          "FTZ Smart Security social campaign creative 06",
          "Campaign post — 06",
        ),
      },
      {
        layout: "pair",
        left: media(
          "ftz-smart-security",
          "photo_2026-04-01_14-20-26.webp",
          1280,
          1280,
          "FTZ Smart Security social campaign creative 07",
          "Campaign post — 07",
        ),
        right: media(
          "ftz-smart-security",
          "photo_2026-04-01_14-20-31.webp",
          1280,
          1280,
          "FTZ Smart Security social campaign creative 08",
          "Campaign post — 08",
        ),
      },
      {
        layout: "full",
        media: media(
          "ftz-smart-security",
          "photo_2026-04-01_14-20-35.webp",
          1280,
          1280,
          "FTZ Smart Security social campaign creative 09",
          "Campaign post — 09",
        ),
      },
    ],
    videos: [
      projectVideo(
        "ftz-smart-security",
        "bullet,DOME, DIP In view camera.webm",
        "01:25",
        "Bullet, Dome & In-View Camera Guide",
        {
          poster:
            "/work/ftz-smart-security/video/posters/bullet-dome-dip-in-view-camera.webp",
          aspect: "landscape",
          badge: "HD",
        },
      ),
      projectVideo(
        "ftz-smart-security",
        "smart curtain opener.webm",
        "01:06",
        "Smart Curtain Opener Demo",
        {
          poster:
            "/work/ftz-smart-security/video/posters/smart-curtain-opener.webp",
          aspect: "landscape",
        },
      ),
      projectVideo(
        "ftz-smart-security",
        "HOME RENT .webm",
        "04:51",
        "Smart Home Feature Walkthrough",
        {
          poster: "/work/ftz-smart-security/video/posters/home-rent.webp",
          aspect: "landscape",
        },
      ),
      projectVideo(
        "ftz-smart-security",
        "CCTV Motion.webm",
        "00:13",
        "Smart CCTV Motion Reel",
        {
          poster: "/work/ftz-smart-security/video/posters/cctv-motion.webp",
          aspect: "portrait",
        },
      ),
      projectVideo(
        "ftz-smart-security",
        "Cloth Hanger 1.webm",
        "00:17",
        "Smart Automated Cloth Hanger Reel",
        {
          poster: "/work/ftz-smart-security/video/posters/cloth-hanger-1.webp",
          aspect: "portrait",
        },
      ),
      projectVideo(
        "ftz-smart-security",
        "smart home.webm",
        "00:14",
        "Smart Home Automation Reel",
        {
          poster: "/work/ftz-smart-security/video/posters/smart-home.webp",
          aspect: "portrait",
        },
      ),
    ],
    sources: [
      { label: "Owner-supplied campaign artwork and product videos" },
      coverSource,
    ],
    verification: "Artwork and product video review",
  },
];

const bySlug = new Map(CASE_STUDIES.map((study) => [study.slug, study]));

for (const project of WORK_PROJECTS) {
  if (!bySlug.has(project.slug)) {
    throw new Error(`Missing case study for canonical project: ${project.slug}`);
  }
}
for (const study of CASE_STUDIES) {
  if (!WORK_PROJECTS.some((project) => project.slug === study.slug)) {
    throw new Error(`Case study references an unpublished slug: ${study.slug}`);
  }
}
if (CASE_STUDIES.length !== WORK_PROJECTS.length) {
  throw new Error(
    `Case studies list ${CASE_STUDIES.length} of ${WORK_PROJECTS.length} projects.`,
  );
}

export function getCaseStudy(slug: string): CaseStudy | undefined {
  return bySlug.get(slug);
}
