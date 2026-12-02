import type {
  Testimonial,
  TestimonialCaptions,
  TestimonialVideo,
} from "./testimonials.data";

/**
 * DEL-SVC-A5 — testimonial video caption policy and WebVTT sanity checks.
 *
 * WCAG 2.2 SC 1.2.2 (Captions, Prerecorded) requires synchronized captions for
 * prerecorded audio in synchronized media. For an approved testimonial video
 * that carries speech or meaningful sound, a WebVTT caption track is required.
 * A transcript is an additional text alternative; it is never accepted in place
 * of the track. Muting playback does not change the publication requirement.
 *
 * The only exempt state is a genuinely silent video (`audioContent: "silent"`)
 * with a documented `silenceNote`. No other exception is implemented, so an
 * unclassified video fails safe as audible.
 *
 * This module is deliberately free of Node APIs so the same policy can run in
 * the shared data guard and in the server-only caption asset check. It is also
 * importable by a plain Node type-stripping harness (tests/.local).
 */

const BCP47 = /^[a-z]{2,3}(?:-[A-Za-z0-9]{2,8})*$/;

export function captionPolicyProblems(record: Testimonial): string[] {
  const problems: string[] = [];
  const video = record.video;
  if (!video) return problems;

  if (video.audioContent === "silent") {
    if (!video.silenceNote || !video.silenceNote.trim()) {
      problems.push(
        "a silent video must document that fact in video.silenceNote",
      );
    }
    return problems;
  }

  const captions = video.captions;
  if (!captions) {
    problems.push(
      "audible video requires a synchronized WebVTT caption track; a transcript alone is not sufficient",
    );
    return problems;
  }

  problems.push(...captionTrackProblems(captions));
  return problems;
}

export function captionTrackProblems(captions: TestimonialCaptions): string[] {
  const problems: string[] = [];
  if (!captions.label || !captions.label.trim()) {
    problems.push("caption track needs a human-readable label");
  }
  if (!BCP47.test(captions.srcLang)) {
    problems.push(
      `caption track language "${captions.srcLang}" is not a BCP 47 tag`,
    );
  }
  if (!captions.src.startsWith("/")) {
    problems.push("caption track must be a site-relative path under /public");
  }
  if (!/\.vtt(?:[?#]|$)/.test(captions.src)) {
    problems.push("caption track must point at a .vtt file");
  }
  return problems;
}

export function assertCaptionPolicy(record: Testimonial): void {
  const problems = captionPolicyProblems(record);
  if (problems.length > 0) {
    throw new Error(
      `Testimonial "${record.id}" is not publishable: ${problems.join("; ")}.`,
    );
  }
}

/**
 * Basic WebVTT validation for a supplied caption file. This is intentionally
 * conservative: it checks the signature, at least one cue timing and at least
 * one non-empty cue text line. It does not claim full WebVTT conformance.
 */
export function webVttProblems(source: string): string[] {
  const problems: string[] = [];
  const text = source.replace(/^\uFEFF/, "").replace(/\r\n?/g, "\n");

  if (!/^WEBVTT(?:[ \t][^\n]*)?\n/.test(text)) {
    problems.push("missing WEBVTT signature");
  }

  const lines = text.split("\n");
  const timing = /^(?:\d{2}:)?\d{2}:\d{2}\.\d{3}[ \t]+-->[ \t]+(?:\d{2}:)?\d{2}:\d{2}\.\d{3}(?:[ \t].*)?$/;
  let cues = 0;
  let cuesWithText = 0;

  for (let index = 0; index < lines.length; index += 1) {
    if (!timing.test(lines[index])) continue;
    cues += 1;
    const next = lines[index + 1];
    if (next && next.trim()) cuesWithText += 1;
  }

  if (cues === 0) problems.push("no WebVTT cue timings");
  if (cues > 0 && cuesWithText === 0) problems.push("no caption cue text");

  return problems;
}

/** True only for a video that needs no caption track. */
export function isSilentVideo(video: TestimonialVideo): boolean {
  return video.audioContent === "silent";
}
