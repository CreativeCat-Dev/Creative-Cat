/**
 * DEL-STUDIO-B — We Are Creative Cat editorial content.
 *
 * Five qualitative studio attributes. They deliberately replace portfolio
 * project counts and the reference agency's statistics: no years of experience,
 * client totals, awards, market coverage or team size is claimed. The copy
 * follows the service taxonomy already published in the service ribbon
 * (Strategy & Consulting, Brand Identity, UI/UX & Web Development, CRM Solutions,
 * Graphic Design, Video & Motion, SEO & Performance Marketing).
 *
 * Keep this data-driven shape so verified studio figures can replace the
 * qualitative content later without touching the scroll architecture.
 */

export type StudioCard = {
  index: string;
  title: string;
  description: string;
};

export const STUDIO_CARDS: readonly StudioCard[] = [
  {
    index: "001",
    title: "Strategy",
    description:
      "Positioning, research and creative direction that give the work a clear place to start.",
  },
  {
    index: "002",
    title: "Design",
    description:
      "Identity systems, interfaces and editorial layouts built with a distinct point of view.",
  },
  {
    index: "003",
    title: "Development",
    description:
      "Responsive websites and digital products engineered for speed, accessibility and craft.",
  },
  {
    index: "004",
    title: "Motion",
    description:
      "Interaction, video and motion systems that give a brand rhythm, presence and pace.",
  },
  {
    index: "005",
    title: "Growth",
    description:
      "SEO, performance marketing and CRM support that keep the work compounding after launch.",
  },
];
