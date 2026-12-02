import { readFileSync } from "node:fs";
import { resolve, sep } from "node:path";
import type { Testimonial } from "./testimonials.data";
import { webVttProblems } from "./testimonial-captions";

/**
 * DEL-SVC-A5 — server-only caption asset validation.
 *
 * The shared data guard enforces the caption policy (a track is required, the
 * language and label are present, the path is a site-relative `.vtt`). This
 * module adds the check that only the server can make: the file actually exists
 * under `public/` and contains basic valid WebVTT. It runs while the testimonial
 * section renders, so a production build with an approved video and a missing or
 * malformed caption file fails before publication.
 *
 * Fixtures are never passed here; they are development-only and not approved.
 * There are no approved videos today, so this is a no-op until the owner supplies
 * real client media and captions.
 */

export function assertCaptionAssets(records: readonly Testimonial[]): void {
  const publicRoot = resolve(process.cwd(), "public");

  for (const record of records) {
    const video = record.video;
    if (record.approval !== "approved" || !video) continue;
    if (video.audioContent === "silent") continue;

    const captions = video.captions;
    if (!captions) continue; // The shared policy guard already rejected this.

    const relative = captions.src.replace(/^\/+/, "").split(/[?#]/)[0];
    const absolute = resolve(publicRoot, relative);

    if (!absolute.startsWith(publicRoot + sep)) {
      throw new Error(
        `Testimonial "${record.id}" caption path escapes /public: ${captions.src}`,
      );
    }

    let source: string;
    try {
      source = readFileSync(absolute, "utf8");
    } catch {
      throw new Error(
        `Testimonial "${record.id}" references a caption file that does not exist: ${captions.src}`,
      );
    }

    const problems = webVttProblems(source);
    if (problems.length > 0) {
      throw new Error(
        `Testimonial "${record.id}" caption file ${captions.src} is not valid WebVTT: ${problems.join("; ")}.`,
      );
    }
  }
}
