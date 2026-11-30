/*
 * DEL-STUDIO-B — complete We Are Creative Cat recording.
 *
 * Captures the real homepage sequence:
 *   Selected Work exit -> studio entrance -> independent sculpture motion
 *   -> central card stack -> horizontal expansion -> final reading state
 *   -> natural sticky release.
 *
 * Screenshot frames are encoded with a full ffmpeg build; Playwright's bundled
 * ffmpeg on this machine is muxer-only.
 *
 * Usage:
 *   HERO_BASE_URL=http://localhost:3100/ \
 *   FFMPEG_PATH=C:/Users/<you>/AppData/Local/Programs/Stremio/ffmpeg.exe \
 *   node tests/e2e/studio-recording.js
 */

const fs = require("node:fs");
const path = require("node:path");
const { execFileSync } = require("node:child_process");
const { chromium, launchOptions } = require("../lib/playwright");

const BASE = process.env.HERO_BASE_URL || "http://localhost:3000/";
const FFMPEG = process.env.FFMPEG_PATH;
const OUT =
  process.env.RECORD_OUT ||
  path.join(__dirname, "..", ".local", "out", "studio-b");
const FRAMES = path.join(OUT, "frames");
const TARGET = path.join(OUT, "studio.mp4");

const FPS = 15;
const VIEWPORT = { width: 1440, height: 900 };
const VH = VIEWPORT.height;

if (!FFMPEG || !fs.existsSync(FFMPEG)) {
  console.error(
    "Set FFMPEG_PATH to a full ffmpeg binary, for example:\n" +
      "  C:/Users/<you>/AppData/Local/Programs/Stremio/ffmpeg.exe",
  );
  process.exit(1);
}

const easeInOutCubic = (t) =>
  t < 0.5 ? 4 * t * t * t : 1 - (-2 * t + 2) ** 3 / 2;

(async () => {
  fs.rmSync(FRAMES, { recursive: true, force: true });
  fs.mkdirSync(FRAMES, { recursive: true });

  const browser = await chromium.launch(launchOptions());
  const context = await browser.newContext({
    viewport: VIEWPORT,
    deviceScaleFactor: 1,
  });
  const page = await context.newPage();
  await page.goto(BASE, { waitUntil: "networkidle" });
  await page.evaluate(() => document.fonts.ready);
  await page.waitForTimeout(1400);

  const scrollTo = async (top) => {
    await page.evaluate((value) => {
      const lenis = window.__heroLenis?.instance?.();
      if (lenis) lenis.scrollTo(value, { immediate: true, force: true });
      else window.scrollTo({ top: value, behavior: "instant" });
    }, top);
  };

  const studioProgress = (progress) =>
    page.evaluate((value) => {
      const root = document.querySelector("[data-studio]");
      if (!root) return window.scrollY;
      const start = root.getBoundingClientRect().top + window.scrollY;
      const travel = Math.max(0, root.offsetHeight - window.innerHeight);
      return start + Math.max(0, Math.min(1, value)) * travel;
    }, progress);

  const selectedWorkExit = await page.evaluate(() => {
    const section = document.querySelector("[data-selected-work]");
    if (!section) return window.scrollY;
    return (
      section.getBoundingClientRect().top +
      window.scrollY +
      section.offsetHeight -
      window.innerHeight * 0.7
    );
  });

  const studioStart = await studioProgress(0);
  const stack = await studioProgress(0.27);
  const mid = await studioProgress(0.55);
  const final = await studioProgress(1);

  let frame = 0;
  const capture = async (settle = 60) => {
    await page.waitForTimeout(settle);
    await page.screenshot({
      path: path.join(FRAMES, `frame-${String(frame).padStart(4, "0")}.png`),
    });
    frame += 1;
  };

  const camera = async (top) => {
    await scrollTo(top);
    await capture();
  };

  const walk = async (from, to, count) => {
    for (let index = 0; index < count; index += 1) {
      const t = easeInOutCubic(index / Math.max(1, count - 1));
      await camera(from + (to - from) * t);
    }
  };

  const hold = async (count, settle = 70) => {
    for (let index = 0; index < count; index += 1) await capture(settle);
  };

  // Selected Work closing project.
  await scrollTo(selectedWorkExit);
  await page.waitForTimeout(700);
  await hold(12);

  // Natural entrance into the studio.
  await walk(selectedWorkExit, studioStart, 20);
  await hold(12);

  // Sculpture motion in the opening stack.
  await walk(studioStart, stack, 16);
  await hold(10);

  // Central stack, then horizontal expansion.
  await walk(stack, mid, 24);
  await hold(8);
  await walk(mid, final, 28);
  await hold(18);

  // Natural sticky release into the footer.
  await walk(final, final + VH * 0.22, 14);
  await hold(8);

  await context.close();
  await browser.close();

  execFileSync(
    FFMPEG,
    [
      "-y",
      "-hide_banner",
      "-loglevel",
      "error",
      "-framerate",
      String(FPS),
      "-i",
      path.join(FRAMES, "frame-%04d.png"),
      "-c:v",
      "libx264",
      "-crf",
      "21",
      "-pix_fmt",
      "yuv420p",
      "-movflags",
      "+faststart",
      TARGET,
    ],
    { stdio: "inherit" },
  );

  fs.rmSync(FRAMES, { recursive: true, force: true });
  console.log(TARGET);
  console.log(`frames: ${frame}, ${(frame / FPS).toFixed(1)}s @ ${FPS}fps`);
})();
