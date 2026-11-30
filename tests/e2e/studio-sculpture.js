/*
 * DEL-STUDIO-A â€” isolated liquid sculpture verification.
 *
 * Read-only checks against the development laboratory. Covers the Canvas
 * baseline, the WebGL candidate, the shared ticker, pause/resume, pointer
 * attraction/recovery, theme switching, reduced motion, offscreen and hidden-tab
 * suspension, context loss/restoration, the static fallback, mobile layout and
 * the production 404.
 *
 * Usage:
 *   HERO_BASE_URL=http://localhost:3000/ node tests/e2e/studio-sculpture.js
 */

const fs = require("node:fs");
const path = require("node:path");
const { chromium, launchOptions } = require("../lib/playwright");
const { out } = require("../lib/paths");

const BASE = process.env.HERO_BASE_URL || "http://localhost:3000/";
const OUT = out("studio-a");
const LAB = new URL("/dev/studio", BASE).href;

const failures = [];
const results = {};

function check(condition, message) {
  if (!condition) {
    failures.push(message);
    console.log(`FAIL ${message}`);
  }
}

async function open(browser, options = {}) {
  const context = await browser.newContext({
    viewport: options.viewport || { width: 1440, height: 1000 },
    deviceScaleFactor: 2,
    reducedMotion: options.reduced ? "reduce" : "no-preference",
    colorScheme: "light",
  });
  const page = await context.newPage();
  const errors = [];
  page.on("pageerror", (error) => errors.push(String(error)));
  page.on("console", (message) => {
    if (message.type() === "error") errors.push(message.text());
  });
  const response = await page.goto(options.url || LAB, {
    waitUntil: "networkidle",
  });
  if (response?.status() !== 404) {
    await page.evaluate(() => document.fonts.ready);
    await page.waitForTimeout(options.settle ?? 1200);
  }
  return { context, page, errors, status: response?.status() ?? 0 };
}

const READ = () => {
  const root = document.querySelector("[data-studio-sculpture]");
  let report = null;
  try {
    report = JSON.parse(
      document.querySelector("[data-studio-metrics]")?.textContent || "null",
    );
  } catch {
    report = null;
  }
  return {
    rect: root
      ? (() => {
          const box = root.getBoundingClientRect();
          return {
            width: +box.width.toFixed(1),
            height: +box.height.toFixed(1),
            left: +box.left.toFixed(1),
            right: +box.right.toFixed(1),
          };
        })()
      : null,
    mode: root?.getAttribute("data-mode") ?? null,
    theme: root?.getAttribute("data-theme") ?? null,
    renderer: root?.getAttribute("data-renderer") ?? null,
    running: root?.getAttribute("data-running") ?? null,
    visible: root?.getAttribute("data-visible") ?? null,
    frames: Number(root?.getAttribute("data-frames") ?? 0),
    time: Number(root?.getAttribute("data-time") ?? 0),
    pointer: root?.getAttribute("data-pointer") ?? null,
    panes: [...document.querySelectorAll("[data-sculpture-pane]")].map((pane) => {
      const canvas = pane.querySelector("canvas");
      return {
        kind: pane.getAttribute("data-sculpture-pane"),
        status: pane.getAttribute("data-pane-status"),
        canvas: canvas
          ? {
              width: canvas.width,
              height: canvas.height,
              clientWidth: canvas.clientWidth,
              clientHeight: canvas.clientHeight,
              opacity: getComputedStyle(canvas).opacity,
            }
          : null,
        fallback: Boolean(pane.querySelector("[data-studio-fallback]")),
        fallbackImage:
          pane.querySelector('[data-studio-fallback-image="light"]') &&
          getComputedStyle(
            pane.querySelector('[data-studio-fallback-image="light"]'),
          ).display !== "none",
      };
    }),
    metrics: report?.metrics ?? null,
    status: report?.status ?? null,
    overflowX:
      document.documentElement.scrollWidth >
      document.documentElement.clientWidth + 1,
    errors: [],
  };
};

async function clickText(page, text) {
  await page
    .locator("button")
    .filter({ hasText: new RegExp(`^${text}$`) })
    .first()
    .click();
  await page.waitForTimeout(700);
}

async function chooseRenderer(page, label) {
  await page
    .getByRole("button", { name: label, exact: true })
    .first()
    .click();
  await page.waitForTimeout(900);
}

async function read(page) {
  return page.evaluate(READ);
}

async function runLab(browser) {
  const tag = "lab";
  const { context, page, errors, status } = await open(browser);
  results.labStatus = status;
  if (status === 404) {
    check(true, `${tag}: production laboratory 404`);
    results.production404 = true;
    await context.close();
    return;
  }

  check(status === 200, `${tag}: /dev/studio returned ${status}`);

  // Default WebGL candidate.
  const webgl = await read(page);
  check(webgl.mode === "webgl", `${tag}: default mode ${webgl.mode}`);
  check(webgl.renderer === "webgl", `${tag}: default renderer ${webgl.renderer}`);
  check(webgl.running === "true", `${tag}: default not running`);
  check(webgl.panes.length === 1, `${tag}: default pane count ${webgl.panes.length}`);
  check(
    webgl.panes[0]?.status === "live",
    `${tag}: default pane ${webgl.panes[0]?.status}`,
  );
  check(
    webgl.panes[0]?.canvas?.opacity === "1",
    `${tag}: canvas not revealed`,
  );
  check(
    (webgl.panes[0]?.canvas?.width ?? 0) > 0 &&
      (webgl.panes[0]?.canvas?.height ?? 0) > 0,
    `${tag}: canvas backing store ${JSON.stringify(webgl.panes[0]?.canvas)}`,
  );
  check(
    (webgl.panes[0]?.canvas?.width ?? 0) <= 620 * 1.5 + 2,
    `${tag}: desktop DPR exceeds 1.5 (${webgl.panes[0]?.canvas?.width})`,
  );
  check(webgl.status?.drawCalls === 1, `${tag}: draw calls ${webgl.status?.drawCalls}`);
  check(
    (webgl.metrics?.medianMs ?? 99) >= 5,
    `${tag}: median interval ${webgl.metrics?.medianMs}`,
  );
  check(
    (webgl.metrics?.medianMs ?? 99) <= 30,
    `${tag}: median interval above 30ms (${webgl.metrics?.medianMs})`,
  );
  check(
    (webgl.metrics?.cpuMs ?? 99) < 10,
    `${tag}: CPU submission ${webgl.metrics?.cpuMs}ms`,
  );
  check(webgl.metrics?.gpuTiming === "unsupported", `${tag}: GPU timing not honest`);

  // Frames advance.
  await page.waitForTimeout(700);
  const advanced = await read(page);
  check(advanced.frames > webgl.frames, `${tag}: frames did not advance`);
  await page
    .locator("[data-studio-sculpture]")
    .screenshot({ path: path.join(OUT, "webgl-light.png") });

  // Pause / resume.
  await clickText(page, "Pause animation");
  const paused = await read(page);
  check(paused.running === "false", `${tag}: pause did not stop the ticker state`);
  const pausedFrames = paused.frames;
  await page.waitForTimeout(900);
  const stillPaused = await read(page);
  check(
    stillPaused.frames === pausedFrames,
    `${tag}: frames advanced while paused (${pausedFrames} -> ${stillPaused.frames})`,
  );
  await clickText(page, "Resume animation");
  await page.waitForTimeout(700);
  const resumed = await read(page);
  check(resumed.frames > stillPaused.frames, `${tag}: resume did not advance`);

  // Pointer attraction and time-based recovery.
  const fine = await page.evaluate(
    () => window.matchMedia("(hover: hover) and (pointer: fine)").matches,
  );
  if (fine) {
    const box = await page.locator("[data-studio-sculpture]").boundingBox();
    if (box) {
      await page.mouse.move(box.x + box.width * 0.78, box.y + box.height * 0.3);
      await page.waitForTimeout(600);
      const right = await read(page);
      const [rx] = (right.pointer || "0,0").split(",").map(Number);
      check(rx > 0.1, `${tag}: pointer did not attract right (${right.pointer})`);
      await page.mouse.move(box.x + box.width * 0.2, box.y + box.height * 0.7);
      await page.waitForTimeout(600);
      const left = await read(page);
      const [lx] = (left.pointer || "0,0").split(",").map(Number);
      check(lx < -0.1, `${tag}: pointer did not attract left (${left.pointer})`);
      await page.mouse.move(2, 2);
      await page.waitForTimeout(1300);
      const recovered = await read(page);
      const [cx, cy] = (recovered.pointer || "0,0").split(",").map(Number);
      check(
        Math.abs(cx) < 0.06 && Math.abs(cy) < 0.06,
        `${tag}: pointer did not recover (${recovered.pointer})`,
      );
    }
  }

  // Dark theme.
  await clickText(page, "dark");
  const dark = await read(page);
  check(dark.theme === "dark", `${tag}: dark theme ${dark.theme}`);
  const paneBackground = await page.evaluate(
    () =>
      getComputedStyle(
        document.querySelector('[data-sculpture-pane="webgl"]'),
      ).backgroundColor,
  );
  check(
    paneBackground === "rgb(21, 14, 52)",
    `${tag}: dark pane surface ${paneBackground}`,
  );
  await page
    .locator("[data-studio-sculpture]")
    .screenshot({ path: path.join(OUT, "webgl-dark.png") });
  await clickText(page, "light");

  // Canvas baseline.
  await chooseRenderer(page, "Canvas");
  const canvas = await read(page);
  check(canvas.mode === "canvas", `${tag}: canvas mode ${canvas.mode}`);
  check(canvas.renderer === "canvas", `${tag}: canvas renderer ${canvas.renderer}`);
  check(canvas.panes.length === 1, `${tag}: canvas pane count ${canvas.panes.length}`);
  check(
    canvas.panes[0]?.kind === "canvas",
    `${tag}: canvas pane ${canvas.panes[0]?.kind}`,
  );
  check(
    (canvas.metrics?.cpuMs ?? 0) > (webgl.metrics?.cpuMs ?? 0),
    `${tag}: canvas CPU was not higher (${canvas.metrics?.cpuMs} vs ${webgl.metrics?.cpuMs})`,
  );
  await page
    .locator("[data-studio-sculpture]")
    .screenshot({ path: path.join(OUT, "canvas-light.png") });
  await clickText(page, "dark");
  await page
    .locator("[data-studio-sculpture]")
    .screenshot({ path: path.join(OUT, "canvas-dark.png") });
  await clickText(page, "light");

  // Compare.
  await chooseRenderer(page, "Compare");
  const compare = await read(page);
  check(compare.mode === "both", `${tag}: compare mode ${compare.mode}`);
  check(compare.panes.length === 2, `${tag}: compare pane count ${compare.panes.length}`);
  check(
    compare.panes.map((pane) => pane.kind).join(",") === "canvas,webgl",
    `${tag}: compare panes ${compare.panes.map((pane) => pane.kind).join(",")}`,
  );
  check(compare.status?.drawCalls === 2, `${tag}: compare draw calls ${compare.status?.drawCalls}`);
  await page
    .locator("[data-studio-sculpture]")
    .screenshot({ path: path.join(OUT, "compare-light.png") });
  await clickText(page, "dark");
  await page
    .locator("[data-studio-sculpture]")
    .screenshot({ path: path.join(OUT, "compare-dark.png") });
  await clickText(page, "light");

  // Static fallback preview.
  await chooseRenderer(page, "Fallback");
  const fallback = await read(page);
  check(fallback.renderer === "fallback", `${tag}: fallback renderer ${fallback.renderer}`);
  check(
    fallback.panes[0]?.status === "fallback",
    `${tag}: fallback pane ${fallback.panes[0]?.status}`,
  );
  const fallbackVisible = await page.evaluate(() => {
    const image = document.querySelector('[data-studio-fallback-image="light"]');
    if (!image) return null;
    const style = getComputedStyle(image);
    return {
      display: style.display,
      background: style.backgroundImage,
      box: image.getBoundingClientRect().width,
    };
  });
  check(
    fallbackVisible?.background.includes("sculpture-fallback-light.webp"),
    `${tag}: fallback image ${fallbackVisible?.background}`,
  );
  check(
    (fallbackVisible?.box ?? 0) > 100,
    `${tag}: fallback box ${fallbackVisible?.box}`,
  );
  await page
    .locator("[data-studio-sculpture]")
    .screenshot({ path: path.join(OUT, "fallback-light.png") });
  await clickText(page, "dark");
  await page
    .locator("[data-studio-sculpture]")
    .screenshot({ path: path.join(OUT, "fallback-dark.png") });
  await clickText(page, "light");
  await chooseRenderer(page, "WebGL");

  // Reduced motion.
  await page.getByLabel("Reduced motion (single still)").check();
  await page.waitForTimeout(500);
  const reduced = await read(page);
  check(reduced.running === "false", `${tag}: reduced motion still running`);
  const reducedFrames = reduced.frames;
  await page.waitForTimeout(900);
  const reducedStill = await read(page);
  check(
    reducedStill.frames === reducedFrames,
    `${tag}: reduced motion advanced (${reducedFrames} -> ${reducedStill.frames})`,
  );
  await page
    .locator("[data-studio-sculpture]")
    .screenshot({ path: path.join(OUT, "reduced.png") });
  await page.getByLabel("Reduced motion (single still)").uncheck();
  await page.waitForTimeout(600);

  // Offscreen suspension.
  await page.evaluate(() =>
    window.scrollTo({ top: document.body.scrollHeight, behavior: "instant" }),
  );
  await page.waitForTimeout(700);
  const offscreen = await read(page);
  check(offscreen.visible === "false", `${tag}: offscreen visibility ${offscreen.visible}`);
  check(offscreen.running === "false", `${tag}: offscreen still running`);
  await page.evaluate(() => window.scrollTo({ top: 0, behavior: "instant" }));
  await page.waitForTimeout(700);

  // Hidden tab suspension.
  await page.evaluate(() => {
    Object.defineProperty(document, "hidden", {
      configurable: true,
      get: () => true,
    });
    document.dispatchEvent(new Event("visibilitychange"));
  });
  await page.waitForTimeout(500);
  const hidden = await read(page);
  check(hidden.running === "false", `${tag}: hidden tab still running`);
  await page.evaluate(() => {
    delete document.hidden;
    document.dispatchEvent(new Event("visibilitychange"));
  });
  await page.waitForTimeout(700);

  // Context loss and restoration.
  await page.getByRole("button", { name: "Lose context" }).click();
  await page.waitForTimeout(700);
  const lost = await read(page);
  check(
    lost.renderer === "fallback" || lost.status?.webgl === "lost",
    `${tag}: context loss not reflected (${lost.renderer}/${lost.status?.webgl})`,
  );
  await page.getByRole("button", { name: "Restore context" }).click();
  await page.waitForTimeout(1400);
  const restored = await read(page);
  check(
    restored.renderer === "webgl",
    `${tag}: context not restored (${restored.renderer}/${restored.status?.webgl})`,
  );
  const restoredFrames = restored.frames;
  await page.waitForTimeout(700);
  const restoredAdvanced = await read(page);
  check(
    restoredAdvanced.frames > restoredFrames,
    `${tag}: restored renderer did not advance`,
  );

  // Unmount and remount: navigating away must remove the ticker, observers and
  // listeners, and returning must build a fresh scene without console errors.
  await page.goto(new URL("/", BASE).href, { waitUntil: "networkidle" });
  await page.waitForTimeout(500);
  await page.goto(LAB, { waitUntil: "networkidle" });
  await page.waitForTimeout(1100);
  const remounted = await read(page);
  check(remounted.renderer === "webgl", `${tag}: remount renderer ${remounted.renderer}`);
  const remountedFrames = remounted.frames;
  await page.waitForTimeout(700);
  const remountedAdvanced = await read(page);
  check(
    remountedAdvanced.frames > remountedFrames,
    `${tag}: remount did not animate`,
  );

  check(errors.length === 0, `${tag}: console errors ${errors.join(" | ")}`);
  results.webgl = webgl.metrics;
  results.canvas = canvas.metrics;
  results.compare = compare.metrics;
  results.fallback = fallbackVisible;
  results.pointer = fine;

  await page.screenshot({ path: path.join(OUT, "lab-full.png"), fullPage: true });
  await context.close();
}

async function runReducedPreference(browser) {
  const tag = "reduced-preference";
  const { context, page, errors } = await open(browser, { reduced: true });
  const state = await read(page);
  check(state.running === "false", `${tag}: did not start static`);
  const frames = state.frames;
  await page.waitForTimeout(900);
  const still = await read(page);
  check(still.frames === frames, `${tag}: advanced while reduced`);
  await page
    .locator("[data-studio-sculpture]")
    .screenshot({ path: path.join(OUT, "reduced-preference.png") });
  check(errors.length === 0, `${tag}: console errors ${errors.join(" | ")}`);
  await context.close();
}

async function runMobile(browser) {
  const tag = "mobile";
  const { context, page, errors } = await open(browser, {
    viewport: { width: 390, height: 844 },
  });
  const state = await read(page);
  check(state.overflowX === false, `${tag}: horizontal overflow`);
  check(
    (state.rect?.width ?? 999) <= 390,
    `${tag}: stage width ${state.rect?.width}`,
  );
  check(state.renderer === "webgl", `${tag}: renderer ${state.renderer}`);
  await page
    .locator("[data-studio-sculpture]")
    .screenshot({ path: path.join(OUT, "mobile-webgl.png") });
  check(errors.length === 0, `${tag}: console errors ${errors.join(" | ")}`);
  await context.close();
}

async function runNoWebGL() {
  const tag = "no-webgl";
  const base = launchOptions();
  const browser = await chromium.launch({
    ...base,
    args: [...(base.args || []), "--disable-webgl", "--disable-webgl2"],
  });
  const { context, page, errors } = await open(browser);
  const state = await read(page);
  check(state.renderer === "fallback", `${tag}: renderer ${state.renderer}`);
  check(
    state.status?.webgl === "fallback",
    `${tag}: status ${state.status?.webgl}`,
  );
  const fallbackVisible = await page.evaluate(() => {
    const image = document.querySelector('[data-studio-fallback-image="light"]');
    return image ? getComputedStyle(image).display !== "none" : false;
  });
  check(fallbackVisible, `${tag}: fallback image hidden`);
  await page
    .locator("[data-studio-sculpture]")
    .screenshot({ path: path.join(OUT, "no-webgl.png") });
  check(errors.length === 0, `${tag}: console errors ${errors.join(" | ")}`);
  await context.close();
  await browser.close();
}

async function runRoutes() {
  const context = await chromium.launch(launchOptions());
  const browser = context;
  const page = await browser.newPage();
  for (const route of ["/dev/studio", "/dev/studio/capture"]) {
    const response = await page.request.get(new URL(route, BASE).href);
    const isDev = BASE.includes("3000");
    check(
      isDev ? response.ok() : response.status() === 404,
      `${isDev ? "dev" : "prod"} ${route} returned ${response.status()}`,
    );
  }
  await browser.close();
}

(async () => {
  fs.mkdirSync(OUT, { recursive: true });
  const browser = await chromium.launch(launchOptions());

  await runLab(browser);
  if (results.labStatus !== 404) {
    await runReducedPreference(browser);
    await runMobile(browser);
    await runNoWebGL();
  }

  await browser.close();
  await runRoutes();

  fs.writeFileSync(
    path.join(OUT, "report.json"),
    JSON.stringify(
      { base: BASE, generated: new Date().toISOString(), failures, results },
      null,
      1,
    ),
  );

  console.log(JSON.stringify({ base: BASE, failures, results }, null, 1));
  process.exit(failures.length > 0 ? 1 : 0);
})().catch((error) => {
  console.error(error);
  process.exit(1);
});


