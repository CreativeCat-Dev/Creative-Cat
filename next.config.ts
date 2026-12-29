import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  /* config options here */
  experimental: {
    agentFeedback: true,
  },
  /*
   * DEL-01C: one canonical `/work/<slug>/cover.webp` per project, requested with
   * a stable artwork revision (`lib/artwork.ts`). Next 16 rejects local image
   * sources with a query string unless the exact search value is allowed here.
   * The two entries keep the unversioned hero Cat posters working while the
   * narrow `/work/**` scope leaves every other local path blocked.
   *
   * DEL-03 adds one equally narrow scope for the owner-supplied capability
   * illustrations. They are served from the existing `/service/<slug>/cover.webp`
   * paths without a revision query; the PNG originals remain untouched.
   */
  images: {
    localPatterns: [
      { pathname: "/work/**", search: "" },
      { pathname: "/work/**", search: "?v=20261224" },
      { pathname: "/service/**", search: "" },
      { pathname: "/contact/**", search: "" },
      { pathname: "/preloader/**", search: "" },
    ],
  },
  cacheComponents: true,
  partialPrefetching: true,
  turbopack: {
    rules: {
      "*.css": {
        loaders: ["@tailwindcss/turbopack"],
        as: "*.css",
      },
    },
  },
};

export default nextConfig;
