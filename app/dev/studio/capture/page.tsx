import { notFound } from "next/navigation";
import { SculptureCapture } from "./capture";

/**
 * DEL-STUDIO-A — one-off fallback capture route, development only.
 *
 * A 620 CSS px transparent Canvas at devicePixelRatio 2 produces the 1240×1240
 * still used by `StudioFallback`. The route 404s in production like the lab.
 */
export default function SculptureCapturePage() {
  if (process.env.NODE_ENV === "production") notFound();
  return <SculptureCapture />;
}
