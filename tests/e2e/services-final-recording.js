/*
 * DEL-SVC-A5 - complete Services route recording.
 *
 * Captures the real implemented route at 1440x900/15fps: hero, all seven
 * chapters including the compact Mobile band, a capability disclosure, the
 * Creative Thread, Expertise in Action hover, the development testimonial video
 * dialog (when fixtures exist), the FAQ disclosures and the footer handoff.
 *
 * Usage:
 *   FFMPEG_PATH=C:/path/to/ffmpeg.exe HERO_BASE_URL=http://localhost:3000/ \
 *     node tests/e2e/services-final-recording.js
 *
 * Output: tests/.local/out/services-final/services-final.mp4
 */

const fs = require("node:fs");
const path = require("node:path");
const { execFileSync } = require("node:child_process");
const { chromium, launchOptions } = require("../lib/playwright");
const { out } = require("../lib/paths");

const BASE = process.env.HERO_BASE_URL || "http://localhost:3000/";
const OUT = out(process.env.FINAL_OUT || "services-final");
const FFMPEG = process.env.FFMPEG_PATH;
const MODE = BASE.includes(":3000") ? "development" : "production";

if (!FFMPEG || !fs.existsSync(FFMPEG)) {
  console.log("SKIP recording: set FFMPEG_PATH to a full ffmpeg build");
  process.exit(0);
}

const framesDir = path.join(OUT, "frames");
const target = path.join(OUT, "services-final.mp4");
fs.rmSync(framesDir, { recursive: true, force: true });
fs.mkdirSync(framesDir, { recursive: true });

async function scroll(page, value) {
  await page.evaluate((y) => {
    const lenis = window.__heroLenis?.instance?.();
    if (lenis) lenis.scrollTo(y, { immediate: true, force: true });
    else window.scrollTo({ top: y, behavior: "instant" });
  }, value);
}

(async () => {
  const browser = await chromium.launch(launchOptions());
  const context = await browser.newContext({ viewport: { width: 1440, height: 900 } });
  const page = await context.newPage();
  await page.goto(new URL("services", BASE).href, { waitUntil: "networkidle" });
  await page.waitForTimeout(1100);
  await page
    .addStyleTag({ content: "nextjs-portal{display:none!important}" })
    .catch(() => {});

  let frame = 0;
  const capture = async (settle = 70) => {
    await page.waitForTimeout(settle);
    await page.screenshot({
      path: path.join(framesDir, `frame-${String(frame).padStart(4, "0")}.png`),
    });
    frame += 1;
  };
  const hold = async (count, settle = 80) => {
    for (let index = 0; index < count; index += 1) await capture(settle);
  };
  const travel = async (from, to, steps = 8, settle = 55) => {
    for (let index = 1; index <= steps; index += 1) {
      await scroll(page, from + ((to - from) * index) / steps);
      await capture(settle);
    }
  };

  const tops = await page.evaluate(() => {
    const top = (selector) => {
      const node = document.querySelector(selector);
      return node ? node.getBoundingClientRect().top + window.scrollY : 0;
    };
    const height = document.documentElement.scrollHeight;
    return {
      brand: top('[data-chapter-id="brand-design"]'),
      mobile: top('[data-chapter-id="mobile-applications"]'),
      process: top("[data-service-process]"),
      proof: top("[data-service-proof]"),
      testimonials: top("[data-testimonials]"),
      faq: top("[data-service-faq]"),
      footer: top("footer"),
      height,
    };
  });

  await hold(8, 110);

  // Hero into Brand Design.
  await travel(0, Math.max(0, tops.brand - 100), 8);
  await hold(6);

  // Capability disclosure.
  await page.evaluate(() =>
    document
      .querySelectorAll('[data-chapter-id="brand-design"] [data-svc-cap-toggle]')[1]
      ?.click(),
  );
  await hold(12, 65);
  await page.evaluate(() =>
    document
      .querySelectorAll('[data-chapter-id="brand-design"] [data-svc-cap-toggle]')[1]
      ?.click(),
  );
  await hold(6);

  // All seven chapters, with a longer look at the compact Mobile band.
  await travel(
    await page.evaluate(() => window.scrollY),
    Math.max(0, tops.mobile - 120),
    10,
  );
  await hold(10, 85);
  await travel(Math.max(0, tops.mobile - 120), Math.max(0, tops.process - 120), 10);
  await hold(5);

  // Creative Thread selection.
  await page.evaluate(() => document.querySelectorAll("[data-proc-tab]")[2]?.click());
  await hold(12, 75);

  // Expertise in Action hover.
  await travel(Math.max(0, tops.process - 120), Math.max(0, tops.proof - 100), 7);
  await hold(4);
  const proofBox = await page.locator("[data-proof-item]").first().boundingBox();
  if (proofBox) {
    await page.mouse.move(proofBox.x + proofBox.width / 2, proofBox.y + proofBox.height / 2);
    await hold(8, 85);
    await page.mouse.move(8, 8);
    await hold(4);
  }

  // Testimonial dialog when the development fixtures are mounted.
  if (MODE === "development") {
    await travel(Math.max(0, tops.proof - 100), Math.max(0, tops.testimonials - 90), 6);
    await hold(4);
    const play = page.locator("[data-tt-play]").first();
    if (await play.count()) {
      await page.evaluate(() => document.querySelector("[data-tt-play]")?.click());
      await page.waitForFunction(() => Boolean(document.querySelector("[data-tt-dialog][open]")), null, {
        timeout: 5000,
      });
      await hold(14, 75);
      await page.keyboard.press("Escape");
      await page.waitForFunction(() => !document.querySelector("[data-tt-dialog]"), null, {
        timeout: 5000,
      });
      await hold(4);
    }
  }

  // FAQ disclosures.
  await travel(
    await page.evaluate(() => window.scrollY),
    Math.max(0, tops.faq - 100),
    8,
  );
  await hold(6);
  await page.evaluate(() => document.querySelectorAll("[data-faq-summary]")[1]?.click());
  await hold(12, 65);
  await page.evaluate(() => document.querySelectorAll("[data-faq-summary]")[2]?.click());
  await hold(12, 65);
  await page.evaluate(() => document.querySelectorAll("[data-faq-summary]")[2]?.click());
  await hold(6);

  // Footer handoff.
  await travel(
    await page.evaluate(() => window.scrollY),
    Math.max(0, tops.footer - 260),
    6,
  );
  await hold(6);
  await scroll(page, tops.height);
  await hold(10, 95);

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
      "15",
      "-i",
      path.join(framesDir, "frame-%04d.png"),
      "-c:v",
      "libx264",
      "-crf",
      "21",
      "-pix_fmt",
      "yuv420p",
      "-movflags",
      "+faststart",
      target,
    ],
    { stdio: "inherit" },
  );

  console.log(
    JSON.stringify(
      { path: target, frames: frame, seconds: +(frame / 15).toFixed(1), mode: MODE },
      null,
      1,
    ),
  );
})().catch((error) => {
  console.error(error);
  process.exit(1);
});
