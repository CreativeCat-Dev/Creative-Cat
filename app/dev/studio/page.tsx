import { notFound } from "next/navigation";
import { StudioLab } from "./lab";

/**
 * DEL-STUDIO-A — temporary isolated laboratory.
 *
 * Development only. In a production build the page throws `notFound()` during
 * prerender, so `/dev/studio` is a 404 and never becomes a public route. It is
 * not linked from navigation, metadata or the sitemap.
 */
export const metadata = {
  title: "Sculpture lab — internal",
  robots: { index: false, follow: false },
};

export default function StudioLabPage() {
  if (process.env.NODE_ENV === "production") notFound();
  return <StudioLab />;
}
