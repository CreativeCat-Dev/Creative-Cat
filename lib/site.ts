/**
 * Authoritative site configuration for SEO metadata, sitemap, and robots.
 *
 * Set `NEXT_PUBLIC_SITE_URL` in production hosting when deploying to the final
 * custom domain (no trailing slash). Defaults to the documented portfolio URL
 * in AGENTS.md until the owner confirms the final production origin.
 */
const rawUrl = process.env.NEXT_PUBLIC_SITE_URL?.trim();
export const SITE_URL = (rawUrl || "https://portfolio.creativecat.digital").replace(/\/+$/, "");

export const SITE_CONFIG = {
  name: "Creative Cat",
  url: SITE_URL,
  defaultTitle: "Creative Cat",
  defaultDescription:
    "Creative Cat — Independent creative studio spanning brand identity, UX/UI, motion, web development, and digital growth.",
  locale: "en_US",
  favicon: "/logos/Asset-4.svg",
} as const;

/**
 * Fail-closed indexing authorization:
 * - Requires explicit `SITE_ALLOW_INDEXING="true"` on the server.
 * - Never allows indexing on Vercel preview/development deployments.
 * - Local dev, local `next start`, and unconfigured staging default to noindex.
 */
export const ALLOW_INDEXING =
  process.env.SITE_ALLOW_INDEXING === "true" &&
  (!process.env.VERCEL_ENV || process.env.VERCEL_ENV === "production");
