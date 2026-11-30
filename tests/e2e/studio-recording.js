/*
 * DEL-STUDIO-A — short recording of the WebGL candidate.
 *
 * Captures the isolated laboratory's WebGL pane only:
 *   hold -> slow pointer orbit -> right attraction -> left attraction
 *   -> pointer leaves -> recovery hold.
 *
 * The sculpture's own time, not the capture cadence, drives the organic motion.
 *
 * Usage:
 *   HERO_BASE_URL=http://localhost:3000/ \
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
  path.join(__dirname, "..", ".local", "out", "studio-a");
const FRAMES = path.join(OUT, "frames");
const TARGET = path.join(OUT, "studio.mp4");
const FPS = 15;

if (!FFMPEG || !fs.existsSync(FFMPEG)) {
  console.error(
    "Set FFMPEG_PATH to a full ffmpeg binary, for example:\n" +
      "  C:/Users/<you>/AppData/Local/Programs/Stremio/ffmpeg.exe",
  );
  process.exit(1);
}

const sleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms));

(async () => {
  fs.rmSync(FRAMES, { recursive: true, force: true });
  fs.mkdirSync(FRAMES, { recursive: true });

  const browser = await chromium.launch(launchOptions());
  const context = await browser.newContext({
    viewport: { width: 1440, height: 1000 },
    deviceScaleFactor: 2,
  });
  const page = await context.newPage();
  await page.goto(new URL("/dev/studio", BASE).href, {
    waitUntil: "networkidle",
  });
  await page.evaluate(() => document.fonts.ready);
  await page.waitForTimeout(1400);

  const stage = page.locator("[data-studio-sculpture]");
  const box = await stage.boundingBox();
  if (!box) throw new Error("sculpture stage missing");

  let frame = 0;
  const capture = async () => {
    await stage.screenshot({
      path: path.join(FRAMES, `frame-${String(frame).padStart(4, "0")}.png`),
    });
    frame += 1;
  };

  const hold = async (count, delay = 55) => {
    for (let i = 0; i < count; i += 1) {
      await sleep(delay);
      await capture();
    }
  };

  let mouse = { x: box.x + box.width / 2, y: box.y + box.height / 2 };
  const moveTo = async (x, y, steps = 8) => {
    const start = mouse;
    for (let i = 1; i <= steps; i += 1) {
      const t = i / steps;
      await page.mouse.move(
        start.x + (x - start.x) * t,
        start.y + (y - start.y) * t,
        { steps: 1 },
      );
      await sleep(45);
      await capture();
    }
    mouse = { x, y };
  };

  // Opening hold: the sculpture alone.
  await hold(18, 60);

  // Slow orbit around the pane.
  const cx = box.x + box.width / 2;
  const cy = box.y + box.height / 2;
  for (let i = 0; i < 42; i += 1) {
    const angle = (i / 42) * Math.PI * 2;
    mouse = {
      x: cx + Math.cos(angle) * box.width * 0.3,
      y: cy + Math.sin(angle) * box.height * 0.24,
    };
    await page.mouse.move(mouse.x, mouse.y, { steps: 1 });
    await sleep(50);
    await capture();
  }

  // Right and left attraction, then leave.
  await moveTo(box.x + box.width * 0.78, box.y + box.height * 0.34, 7);
  await hold(12, 65);
  await moveTo(box.x + box.width * 0.22, box.y + box.height * 0.66, 9);
  await hold(12, 65);
  await page.mouse.move(4, 4);
  await hold(22, 65);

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
      "-vf",
      "scale=720:720:flags=lanczos",
      "-c:v",
      "libx264",
      "-crf",
      "19",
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
