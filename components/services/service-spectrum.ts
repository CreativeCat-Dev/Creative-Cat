import { SERVICES, type Service } from "@/lib/services";

/**
 * DEL-SVC-A1 — page-local presentation order for the Services experience.
 *
 * This is an ordering, not a second collection. Every entry is resolved from the
 * canonical `lib/services.ts` record, so titles, descriptions, capabilities,
 * artwork and route slugs can never drift. The canonical array order stays the
 * owner's DEL-03 order for the homepage and the route table; only this route
 * reads the spectrum order, and the chapter sequence in DEL-SVC-A2/A3 follows it.
 */
export const SPECTRUM_IDS = [
  "brand-design",
  "ui-ux-design",
  "web-app-development",
  "saas-design",
  "digital-marketing",
  "video-motion",
] as const;

const byId = new Map(SERVICES.map((service) => [service.id, service]));

export const SPECTRUM: readonly Service[] = SPECTRUM_IDS.map((id) => {
  const service = byId.get(id);
  if (!service) {
    throw new Error(`Services spectrum references an unknown service: ${id}`);
  }
  return service;
});
