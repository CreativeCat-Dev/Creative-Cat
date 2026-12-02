/*
 * DEL-SVC-A1 - Creative Spectrum hero and Expertise Navigator verification.
 *
 * Read-only checks against the running site. Covers the hero composition and
 * measured geometry, the six approved service destinations, the orbital
 * sculpture's static server markup, its independent ring motion, front/rear
 * depth ordering, pointer tilt and recovery, offscreen and hidden-tab
 * suspension, the menu motion switch with phase continuity, cleanup after
 * repeated navigation, light/dark materials, reduced motion, no JavaScript,
 * responsive widths, enlarged text, short landscape, the expertise navigator's
 * hover/focus preview and real destinations, and optional short recordings.
 *
 * Works against a development server and a fresh production build; it depends
 * only on public DOM hooks (`data-svc-*`, `data-orbit-*`), never on a
 * development-only API.
 *
 * Usage:
 *   HERO_BASE_URL=http://localhost:3000/ node tests/e2e/services-hero.js
 *
 * Recordings (optional):
 *   FFMPEG_PATH=C:/path/to/ffmpeg.exe node tests/e2e/services-hero.js
 *
 * Artefacts are written to `tests/.local/out/services-hero/` by default; set
 * SVC_OUT to keep a separate run.
 */

const fs = require("node:fs");
const path = require("node:path");
const { execFileSync } = require("node:child_process");
const { chromium, launchOptions } = require("../lib/playwright");
const { out } = require("../lib/paths");

const BASE = process.env.HERO_BASE_URL || "http://localhost:3000/";
const OUT = out(process.env.SVC_OUT || "services-hero");
const FFMPEG = process.env.FFMPEG_PATH;

/** Approved navigator and future chapter order (page-local, not canonical). */
const SPECTRUM = [
  { id: "brand-design", title: "Brand Design", artwork: "brand-design" },
  { id: "ui-ux-design", title: "UI/UX Design", artwork: "ui-ux-design" },
  {
    id: "web-app-development",
    title: "Web & App Development",
    artwork: "web-and-app-development",
  },
  { id: "saas-design", title: "SaaS Design", artwork: "saas-design" },
  {
    id: "digital-marketing",
    title: "Digital Marketing",
    artwork: "digital-marketing",
  },
  { id: "video-motion", title: "Video & Motion", artwork: "viedo-and-motion" },
];

const HERO_EYEBROW = "creative cat / our expertise";
const HERO_LABEL = "strategy / design / technology / growth";
const HERO_SUPPORT =
  "From defining who you are to building what comes next.";
const HERO_TITLE = "Creativity knows no limits.";

const RING_COUNT = 13;

const failures = [];
const results = {};

function check(condition, message) {
  if (!condition) {
    failures.push(message);
    console.log(`FAIL ${message}`);
  }
}


async function openPath(browser, pathname, options = {}) {
  const context = await browser.newContext({
    viewport: options.viewport || { width: 1440, height: 900 },
    deviceScaleFactor: 1,
    colorScheme: options.colorScheme || "dark",
    reducedMotion: options.reduced ? "reduce" : "no-preference",
    javaScriptEnabled: options.javaScriptEnabled ?? true,
    hasTouch: options.hasTouch ?? false,
  });

  if (options.fontSize) {
    await context.addInitScript((size) => {
      const apply = () => {
        if (!document.documentElement) {
          window.setTimeout(apply, 0);
          return;
        }
        const style = document.createElement("style");
        style.textContent = `html { font-size: ${size}px !important; }`;
        document.documentElement.appendChild(style);
      };
      apply();
    }, options.fontSize);
  }

  // LCP is not exposed through getEntriesByType, so record it as it arrives.
  await context.addInitScript(() => {
    window.__svcLcp = null;
    try {
      new PerformanceObserver((list) => {
        const entries = list.getEntries();
        const last = entries[entries.length - 1];
        if (!last) return;
        window.__svcLcp = {
          size: Math.round(last.size),
          tag: last.element?.tagName?.toLowerCase() || "",
          className: String(last.element?.className || "").slice(0, 80),
          startTime: Math.round(last.startTime),
        };
      }).observe({ type: "largest-contentful-paint", buffered: true });
    } catch {
      // Older engines without the entry type: the probe stays null.
    }
  });

  const page = await context.newPage();
  const errors = [];
  page.on("pageerror", (error) => errors.push(String(error)));
  page.on("console", (message) => {
    if (message.type() !== "error") return;
    /*
     * The browser fetches `/favicon.ico` outside the page's request context, so
     * it never reaches the `response` listener below and only appears as this
     * generic DevTools line. The route sets no favicon file (pre-existing for
     * the whole site), and real page-resource failures are caught with their URL
     * by the listener, so this line carries no information.
     */
    if (message.text().startsWith("Failed to load resource")) return;
    errors.push(message.text());
  });
  page.on("response", (response) => {
    if (response.status() >= 400) {
      errors.push(`${response.status()} ${response.url()}`);
    }
  });

  const response = await page.goto(new URL(pathname, BASE).href, {
    waitUntil: "networkidle",
  });
  if (options.javaScriptEnabled !== false) {
    await page.evaluate(() => document.fonts.ready).catch(() => {});
  }
  await page.waitForTimeout(options.settle ?? 900);

  return { context, page, errors, status: response?.status() ?? 0 };
}

async function scrollTo(page, top) {
  await page.evaluate((value) => {
    const lenis = window.__heroLenis?.instance?.();
    if (lenis) lenis.scrollTo(value, { immediate: true, force: true });
    else window.scrollTo({ top: value, behavior: "instant" });
  }, top);
  await page.waitForTimeout(200);
}

function readOrbit(page) {
  return page.evaluate(() => {
    const pane = document.querySelector("[data-svc-orbit-pane]");
    const svg = document.querySelector("[data-svc-orbit]");
    if (!pane || !svg) return null;
    const data = pane.dataset;
    return {
      frames: Number(data.orbitFrames || 0),
      phase: Number(data.orbitPhase || 0),
      running: data.orbitRunning,
      cpu: Number(data.orbitCpu || 0),
      tilt: data.orbitTilt || "0,0",
      rings: svg.querySelectorAll("[data-orbit-ring]").length,
      unique: document.querySelectorAll("[data-svc-orbit]").length,
    };
  });
}

/** Ring bounding boxes in viewBox units, straight from the live DOM. */
function ringBoxes(page) {
  return page.evaluate(() => {
    const parse = (d) => {
      const numbers = d.match(/-?\d+(?:\.\d+)?/g) || [];
      const points = [];
      for (let index = 0; index + 1 < numbers.length; index += 2) {
        points.push([Number(numbers[index]), Number(numbers[index + 1])]);
      }
      return points;
    };
    const box = (points) => {
      let minX = Infinity;
      let minY = Infinity;
      let maxX = -Infinity;
      let maxY = -Infinity;
      for (const [x, y] of points) {
        if (x < minX) minX = x;
        if (y < minY) minY = y;
        if (x > maxX) maxX = x;
        if (y > maxY) maxY = y;
      }
      return { width: maxX - minX, height: maxY - minY, minX, minY, maxX, maxY };
    };
    const groups = {
      rear: Array.from(
        document.querySelectorAll('[data-orbit-group="rear"] [data-orbit-ring]'),
      ),
      front: Array.from(
        document.querySelectorAll('[data-orbit-group="front"] [data-orbit-ring]'),
      ),
    };
    return {
      rear: groups.rear.map((node) => box(parse(node.getAttribute("d") || ""))),
      front: groups.front.map((node) => box(parse(node.getAttribute("d") || ""))),
      empty: [...groups.rear, ...groups.front].filter(
        (node) => (node.getAttribute("d") || "").length === 0,
      ).length,
    };
  });
}

async function runDesktop(browser) {
  const tag = "desktop";
  const view = await openPath(browser, "/services", {
    viewport: { width: 1440, height: 900 },
    colorScheme: "dark",
    settle: 1800,
  });
  const { page, errors } = view;
  check(view.status === 200, `${tag}: status ${view.status}`);

  const hooks = await page.evaluate(() => ({
    page: Boolean(document.querySelector("[data-services-page]")),
    hero: Boolean(document.querySelector("[data-svc-hero]")),
    navigator: Boolean(document.querySelector("[data-svc-navigator]")),
    h1Count: document.querySelectorAll("h1").length,
    h1Text: document.querySelector("h1")?.textContent?.trim(),
    eyebrow: document.querySelector("[data-svc-eyebrow]")?.textContent?.trim(),
    label: document.querySelector("[data-svc-label]")?.textContent?.trim(),
    support: document.querySelector("[data-svc-support]")?.textContent?.trim(),
    lines: document.querySelectorAll("[data-svc-line]").length,
  }));

  check(hooks.page, `${tag}: data-services-page missing`);
  check(hooks.hero, `${tag}: hero missing`);
  check(hooks.navigator, `${tag}: navigator missing`);
  check(hooks.h1Count === 1, `${tag}: expected one h1, found ${hooks.h1Count}`);
  check(hooks.h1Text === HERO_TITLE, `${tag}: h1 "${hooks.h1Text}"`);
  check(
    hooks.eyebrow?.toLowerCase() === HERO_EYEBROW,
    `${tag}: eyebrow "${hooks.eyebrow}"`,
  );
  check(
    hooks.label?.toLowerCase() === HERO_LABEL,
    `${tag}: label "${hooks.label}"`,
  );
  check(hooks.support === HERO_SUPPORT, `${tag}: support "${hooks.support}"`);
  check(hooks.lines === 3, `${tag}: headline lines ${hooks.lines}`);

  // ---------------------------------------------------------- destinations
  const hrefs = await page
    .locator("[data-svc-nav-link]")
    .evaluateAll((nodes) => nodes.map((node) => node.getAttribute("href")));
  check(hrefs.length === 6, `${tag}: navigator links ${hrefs.length}`);
  check(
    hrefs.join(" ") === SPECTRUM.map((s) => `/services/${s.id}`).join(" "),
    `${tag}: navigator hrefs ${hrefs.join(" ")}`,
  );
  const titles = await page
    .locator("[data-svc-nav-title]")
    .evaluateAll((nodes) => nodes.map((node) => node.textContent?.trim()));
  check(
    titles.join(" | ") === SPECTRUM.map((s) => s.title).join(" | "),
    `${tag}: navigator titles ${titles.join(" | ")}`,
  );

  // The DEL-03A index contract still resolves to exactly six anchors in a list.
  const ulLinks = await page
    .locator("[data-services-page] ul a")
    .evaluateAll((nodes) => nodes.map((node) => node.getAttribute("href")));
  check(ulLinks.length === 6, `${tag}: ul links ${ulLinks.length}`);

  // ---------------------------------------------------------- geometry
  const geometry = await page.evaluate(() => {
    const rect = (selector) => {
      const node = document.querySelector(selector);
      if (!node) return null;
      const box = node.getBoundingClientRect();
      return {
        x: Math.round(box.x),
        y: Math.round(box.y),
        width: Math.round(box.width),
        height: Math.round(box.height),
      };
    };
    const title = document.querySelector("[data-svc-title]");
    return {
      viewport: { width: window.innerWidth, height: window.innerHeight },
      hero: rect("[data-svc-hero]"),
      title: rect("[data-svc-title]"),
      titleFont: title ? getComputedStyle(title).fontSize : "",
      orbit: rect("[data-svc-orbit-pane]"),
      shell: rect("[data-svc-shell]"),
      overflow: document.documentElement.scrollWidth - window.innerWidth,
    };
  });

  check(geometry.overflow <= 1, `${tag}: horizontal overflow ${geometry.overflow}`);
  check(
    geometry.hero.height >= 700 && geometry.hero.height <= 940,
    `${tag}: hero height ${geometry.hero.height}`,
  );
  const titleSize = Number.parseFloat(geometry.titleFont);
  check(
    titleSize >= 90 && titleSize <= 130,
    `${tag}: headline ${geometry.titleFont}`,
  );
  check(
    geometry.orbit.width >= 520 && geometry.orbit.width <= 620,
    `${tag}: sculpture pane ${geometry.orbit.width}`,
  );
  check(
    geometry.title.x < geometry.orbit.x,
    `${tag}: sculpture should sit right of the headline`,
  );
  const shellWidth = geometry.shell.width;
  check(
    shellWidth <= 1408 && shellWidth >= 1200,
    `${tag}: content measure ${shellWidth}`,
  );

  // ---------------------------------------------------------- sculpture
  const orbit = await readOrbit(page);
  check(orbit !== null, `${tag}: orbit pane missing`);
  check(orbit.unique === 1, `${tag}: ${orbit.unique} sculptures on the page`);
  check(
    orbit.rings === RING_COUNT * 2,
    `${tag}: ring paths ${orbit.rings} (expected ${RING_COUNT * 2})`,
  );

  const svgInfo = await page.evaluate(() => {
    const svg = document.querySelector("[data-svc-orbit]");
    if (!svg) return null;
    const order = Array.from(svg.children).map((child) => {
      if (child.dataset.orbitGroup) return child.dataset.orbitGroup;
      if (child.hasAttribute("data-orbit-sphere")) return "sphere";
      if (child.classList.contains("orbit-ground")) return "ground";
      return child.tagName.toLowerCase();
    });
    return {
      order,
      viewBox: svg.getAttribute("viewBox"),
      label: svg.getAttribute("aria-label"),
      role: svg.getAttribute("role"),
      dashes: Array.from(
        svg.querySelectorAll("[data-orbit-ring]"),
      ).filter((node) => node.getAttribute("stroke-dasharray")).length,
      materials: Array.from(
        svg.querySelectorAll('[data-orbit-ring][data-orbit-material="coral"]'),
      ).length,
    };
  });

  check(svgInfo !== null, `${tag}: svg missing`);
  check(svgInfo.role === "img", `${tag}: svg role ${svgInfo.role}`);
  check(Boolean(svgInfo.label), `${tag}: svg accessible label missing`);
  check(
    svgInfo.order.indexOf("rear") < svgInfo.order.indexOf("sphere") &&
      svgInfo.order.indexOf("sphere") < svgInfo.order.indexOf("front"),
    `${tag}: depth order ${svgInfo.order.join(",")}`,
  );
  check(svgInfo.dashes >= 4, `${tag}: dashed rings ${svgInfo.dashes}`);
  check(svgInfo.materials >= 2, `${tag}: coral rings ${svgInfo.materials}`);

  const boxes = await ringBoxes(page);
  check(boxes.empty === 0, `${tag}: ${boxes.empty} empty ring paths`);
  check(
    boxes.rear.every((box) => box.width > 0 || box.height > 0) &&
      boxes.front.every((box) => box.width > 0 || box.height > 0),
    `${tag}: a ring layer is empty`,
  );

  const union = [...boxes.rear, ...boxes.front].reduce(
    (acc, box) => ({
      minX: Math.min(acc.minX, box.minX),
      minY: Math.min(acc.minY, box.minY),
      maxX: Math.max(acc.maxX, box.maxX),
      maxY: Math.max(acc.maxY, box.maxY),
    }),
    { minX: Infinity, minY: Infinity, maxX: -Infinity, maxY: -Infinity },
  );
  const extent = Math.max(union.maxX - union.minX, union.maxY - union.minY);
  check(
    extent >= 900 && extent <= 1200,
    `${tag}: sculpture extent ${extent.toFixed(0)} of 1200`,
  );
  check(
    union.minX >= 0 && union.minY >= 0 && union.maxX <= 1200 && union.maxY <= 1200,
    `${tag}: rings cross the viewBox edge`,
  );

  // ---------------------------------------------------------- motion
  const first = await readOrbit(page);
  await page.waitForTimeout(900);
  const second = await readOrbit(page);
  check(
    second.frames > first.frames,
    `${tag}: no frames while running (${first.frames} -> ${second.frames})`,
  );
  check(
    second.phase > first.phase,
    `${tag}: phase did not advance (${first.phase} -> ${second.phase})`,
  );
  check(
    first.running === "true",
    `${tag}: running flag ${first.running}`,
  );
  check(
    orbit.cpu < 8,
    `${tag}: orbit callback CPU ${orbit.cpu}ms per frame`,
  );

  // Animated pose must differ from the server-rendered static pose.
  const poseA = await page.evaluate(() =>
    Array.from(document.querySelectorAll("[data-orbit-ring]"))
      .slice(0, 2)
      .map((node) => node.getAttribute("d")),
  );
  await page.waitForTimeout(500);
  const poseB = await page.evaluate(() =>
    Array.from(document.querySelectorAll("[data-orbit-ring]"))
      .slice(0, 2)
      .map((node) => node.getAttribute("d")),
  );
  check(poseA[0] !== poseB[0], `${tag}: rear ring geometry is static`);

  // Independence: two rings change their projected proportions at different
  // rates, which cannot happen if they share one axis or one clock.
  await page.evaluate(() => {
    window.__svcBoxes = [];
    const parse = (d) => {
      const numbers = d.match(/-?\d+(?:\.\d+)?/g) || [];
      const points = [];
      for (let index = 0; index + 1 < numbers.length; index += 2) {
        points.push([Number(numbers[index]), Number(numbers[index + 1])]);
      }
      return points;
    };
    const box = (points) => {
      let minX = Infinity;
      let minY = Infinity;
      let maxX = -Infinity;
      let maxY = -Infinity;
      for (const [x, y] of points) {
        if (x < minX) minX = x;
        if (y < minY) minY = y;
        if (x > maxX) maxX = x;
        if (y > maxY) maxY = y;
      }
      return { width: maxX - minX, height: maxY - minY };
    };
    window.__svcSample = () => {
      const nodes = Array.from(document.querySelectorAll("[data-orbit-ring]"));
      return [0, 6].map((index) => box(parse(nodes[index].getAttribute("d") || "")));
    };
    window.__svcBoxes.push(window.__svcSample());
  });
  await page.waitForTimeout(1600);
  const ratios = await page.evaluate(() => {
    const next = window.__svcSample();
    const prev = window.__svcBoxes[0];
    return {
      first: next[0].width / prev[0].width,
      second: next[1].width / prev[1].width,
    };
  });
  check(
    Number.isFinite(ratios.first) &&
      Number.isFinite(ratios.second) &&
      Math.abs(ratios.first - ratios.second) > 0.004,
    `${tag}: rings do not move independently (${ratios.first.toFixed(4)} vs ${ratios.second.toFixed(4)})`,
  );

  // Phase is monotonic, so there is no loop reset.
  const phases = [];
  for (let index = 0; index < 4; index += 1) {
    phases.push(await page.evaluate(() => Number(
      document.querySelector("[data-svc-orbit-pane]")?.dataset.orbitPhase || 0,
    )));
    await page.waitForTimeout(300);
  }
  check(
    phases.every((value, index) => index === 0 || value >= phases[index - 1]),
    `${tag}: phase reset detected ${phases.join(" ")}`,
  );

  // ---------------------------------------------------------- pointer tilt
  const paneBox = await page.locator("[data-svc-orbit-pane]").boundingBox();
  await page.mouse.move(
    paneBox.x + paneBox.width * 0.92,
    paneBox.y + paneBox.height * 0.12,
  );
  await page.waitForTimeout(900);
  const tilt = await page.evaluate(() =>
    (document.querySelector("[data-svc-orbit-pane]")?.dataset.orbitTilt || "0,0")
      .split(",")
      .map(Number),
  );
  check(
    Math.abs(tilt[0]) > 0.03 && Math.abs(tilt[1]) > 0.02,
    `${tag}: pointer tilt ${tilt.join(",")}`,
  );
  check(
    Math.abs(tilt[0]) <= 0.15 && Math.abs(tilt[1]) <= 0.12,
    `${tag}: pointer tilt exceeds the cap ${tilt.join(",")}`,
  );

  await page.screenshot({ path: path.join(OUT, "pointer-tilt.png") });

  await page.mouse.move(20, 20);
  await page.waitForTimeout(1800);
  const recovered = await page.evaluate(() =>
    (document.querySelector("[data-svc-orbit-pane]")?.dataset.orbitTilt || "0,0")
      .split(",")
      .map(Number),
  );
  check(
    Math.abs(recovered[0]) < 0.02 && Math.abs(recovered[1]) < 0.02,
    `${tag}: pointer did not recover ${recovered.join(",")}`,
  );

  // ---------------------------------------------------------- LCP + capture
  const lcp = await page.evaluate(() => window.__svcLcp || null);
  results.lcp = lcp;
  check(
    lcp === null || lcp.tag !== "img",
    `${tag}: an image is the LCP candidate (${lcp?.className})`,
  );

  await page.screenshot({ path: path.join(OUT, "desktop-dark.png") });

  // Navigator interaction capture.
  await scrollTo(page, 760);
  await page.locator("[data-svc-nav-link]").nth(3).hover();
  await page.waitForTimeout(700);
  const preview = await page.evaluate(() => {
    const frames = Array.from(document.querySelectorAll("[data-svc-nav-frame]"));
    const caption = document.querySelector("[data-svc-nav-caption]");
    return {
      visible: frames.map((node) => Number(getComputedStyle(node).opacity)),
      caption: Array.from(caption?.children || [])
        .map((node) => node.textContent?.trim())
        .join(" "),
    };
  });
  check(
    preview.visible[3] > 0.9 && preview.visible[0] < 0.1,
    `${tag}: preview did not follow hover ${preview.visible.map((v) => v.toFixed(2)).join(",")}`,
  );
  check(
    preview.caption === `04 ${SPECTRUM[3].title}`,
    `${tag}: preview caption "${preview.caption}"`,
  );
  await page.screenshot({ path: path.join(OUT, "navigator-hover.png") });

  // Keyboard focus moves the same preview.
  await page.locator("[data-svc-nav-link]").nth(1).focus();
  await page.waitForTimeout(600);
  const focused = await page.evaluate(() => {
    const frames = Array.from(document.querySelectorAll("[data-svc-nav-frame]"));
    return frames.map((node) => Number(getComputedStyle(node).opacity));
  });
  check(
    focused[1] > 0.9 && focused[3] < 0.1,
    `${tag}: preview did not follow focus ${focused.map((v) => v.toFixed(2)).join(",")}`,
  );

  // Keyboard focus ring is visible.
  await page.evaluate(() => (document.activeElement instanceof HTMLElement ? document.activeElement.blur() : null));
  let focusOutline = 0;
  for (let index = 0; index < 14; index += 1) {
    await page.keyboard.press("Tab");
    const info = await page.evaluate(() => {
      const active = document.activeElement;
      if (!active || !active.matches("[data-svc-nav-link]")) return null;
      const style = getComputedStyle(active);
      return {
        width: Number.parseFloat(style.outlineWidth) || 0,
        style: style.outlineStyle,
      };
    });
    if (info) {
      focusOutline = info.style === "none" ? 0 : info.width;
      break;
    }
  }
  check(focusOutline >= 2, `${tag}: focus ring ${focusOutline}px`);

  // Real destination: clicking a row lands on the canonical route.
  await Promise.all([
    page.waitForURL("**/services/ui-ux-design", { timeout: 15000 }),
    page.locator("[data-svc-nav-link]").nth(1).click(),
  ]);
  check(
    new URL(page.url()).pathname === "/services/ui-ux-design",
    `${tag}: navigator destination ${page.url()}`,
  );

  await page.goBack({ waitUntil: "networkidle" });
  await page.waitForTimeout(600);
  check(
    (await page.locator("[data-svc-hero]").count()) === 1,
    `${tag}: hero did not restore after back navigation`,
  );

  check(errors.length === 0, `${tag}: console ${errors.join(" | ")}`);

  results.desktop = { geometry, orbit, svg: svgInfo, extent, ratios, phases };
  await view.context.close();
}

async function runThemes(browser) {
  const tag = "themes";
  const light = await openPath(browser, "/services", {
    colorScheme: "light",
    settle: 1200,
  });
  const lightInfo = await light.page.evaluate(() => {
    const main = document.querySelector("[data-services-page]");
    const pane = document.querySelector("[data-svc-orbit-pane]");
    return {
      surface: main ? getComputedStyle(main).backgroundColor : "",
      ink: main ? getComputedStyle(main).color : "",
      pearl: pane ? getComputedStyle(pane).getPropertyValue("--svc-orbit-pearl").trim() : "",
      sphere: pane ? getComputedStyle(pane).getPropertyValue("--svc-sphere-edge").trim() : "",
      themeClass: document.documentElement.className,
    };
  });
  check(
    lightInfo.surface === "rgb(255, 255, 255)",
    `${tag}: light surface ${lightInfo.surface}`,
  );
  check(
    lightInfo.themeClass.includes("light"),
    `${tag}: light class ${lightInfo.themeClass}`,
  );
  await light.page.screenshot({ path: path.join(OUT, "desktop-light.png") });
  check(light.errors.length === 0, `${tag}: light console ${light.errors.join(" | ")}`);
  await light.context.close();

  const dark = await openPath(browser, "/services", {
    colorScheme: "dark",
    settle: 1200,
  });
  const darkInfo = await dark.page.evaluate(() => {
    const main = document.querySelector("[data-services-page]");
    const pane = document.querySelector("[data-svc-orbit-pane]");
    return {
      surface: main ? getComputedStyle(main).backgroundColor : "",
      pearl: pane ? getComputedStyle(pane).getPropertyValue("--svc-orbit-pearl").trim() : "",
      sphere: pane ? getComputedStyle(pane).getPropertyValue("--svc-sphere-edge").trim() : "",
      themeClass: document.documentElement.className,
    };
  });
  check(
    darkInfo.surface === "rgb(21, 14, 52)",
    `${tag}: dark surface ${darkInfo.surface}`,
  );
  check(
    darkInfo.themeClass.includes("dark"),
    `${tag}: dark class ${darkInfo.themeClass}`,
  );
  check(
    darkInfo.pearl !== lightInfo.pearl,
    `${tag}: sculpture palette did not change between themes`,
  );
  check(
    darkInfo.sphere !== lightInfo.sphere,
    `${tag}: sphere material did not change between themes`,
  );
  await dark.page.screenshot({ path: path.join(OUT, "desktop-dark.png") });
  check(dark.errors.length === 0, `${tag}: dark console ${dark.errors.join(" | ")}`);

  // The route must not write a theme preference of its own.
  const stored = await dark.page.evaluate(() => {
    try {
      return window.localStorage.getItem("theme");
    } catch {
      return null;
    }
  });
  check(
    stored === null || stored === "dark" || stored === "light" || stored === "system",
    `${tag}: unexpected theme storage ${stored}`,
  );

  results.themes = { light: lightInfo, dark: darkInfo, stored };
  await dark.context.close();
}

async function runSuspension(browser) {
  const tag = "suspension";
  const view = await openPath(browser, "/services", { settle: 1200 });
  const { page, errors } = view;

  // Offscreen: the hero leaves the viewport when the footer is reached.
  await page.evaluate(() =>
    window.scrollTo({ top: document.body.scrollHeight, behavior: "instant" }),
  );
  await page.waitForTimeout(700);
  const offA = await readOrbit(page);
  await page.waitForTimeout(900);
  const offB = await readOrbit(page);
  check(
    offA.frames === offB.frames,
    `${tag}: offscreen frames advanced ${offA.frames} -> ${offB.frames}`,
  );
  check(offB.running === "false", `${tag}: offscreen running ${offB.running}`);

  // Back on screen resumes from the same phase, not from wall-clock time.
  await page.evaluate(() =>
    window.scrollTo({ top: 0, behavior: "instant" }),
  );
  await page.waitForTimeout(500);
  const resumed = await readOrbit(page);
  check(resumed.running === "true", `${tag}: did not resume ${resumed.running}`);
  check(
    resumed.phase >= offB.phase && resumed.phase - offB.phase < 1.2,
    `${tag}: resume jumped ${offB.phase} -> ${resumed.phase}`,
  );

  // Hidden tab.
  await page.evaluate(() => {
    Object.defineProperty(document, "hidden", {
      configurable: true,
      get: () => true,
    });
    document.dispatchEvent(new Event("visibilitychange"));
  });
  await page.waitForTimeout(500);
  const hiddenA = await readOrbit(page);
  await page.waitForTimeout(900);
  const hiddenB = await readOrbit(page);
  check(
    hiddenA.frames === hiddenB.frames,
    `${tag}: hidden tab frames advanced ${hiddenA.frames} -> ${hiddenB.frames}`,
  );

  await page.evaluate(() => {
    Object.defineProperty(document, "hidden", {
      configurable: true,
      get: () => false,
    });
    document.dispatchEvent(new Event("visibilitychange"));
  });
  await page.waitForTimeout(600);
  const visibleAgain = await readOrbit(page);
  check(
    visibleAgain.frames > hiddenB.frames,
    `${tag}: did not resume after hidden tab`,
  );

  check(errors.length === 0, `${tag}: console ${errors.join(" | ")}`);
  results.suspension = {
    offscreen: [offA.frames, offB.frames],
    phase: [offB.phase, resumed.phase],
    hidden: [hiddenA.frames, hiddenB.frames],
  };
  await view.context.close();
}

async function runMenuSwitch(browser) {
  const tag = "menu";
  const view = await openPath(browser, "/services", { settle: 1200 });
  const { page, errors } = view;

  await page.locator("[data-menu-trigger]").click();
  await page.waitForTimeout(700);

  const control = page.getByRole("switch", { name: "Orbital sculpture motion" });
  const count = await control.count();
  check(count === 1, `${tag}: orbit switch count ${count}`);
  check(
    (await control.getAttribute("aria-checked")) === "true",
    `${tag}: orbit switch should start checked`,
  );

  await control.click();
  await page.waitForTimeout(1400);
  const pausedA = await readOrbit(page);
  await page.waitForTimeout(900);
  const pausedB = await readOrbit(page);
  check(
    pausedA.frames === pausedB.frames,
    `${tag}: frames advanced while paused ${pausedA.frames} -> ${pausedB.frames}`,
  );
  check(pausedB.running === "false", `${tag}: paused running ${pausedB.running}`);
  check(
    (await control.getAttribute("aria-checked")) === "false",
    `${tag}: orbit switch did not report paused`,
  );

  await page.screenshot({ path: path.join(OUT, "menu-motion-switch.png") });

  // Resume: the phase must continue from the pause point, not a wall clock.
  const phasePaused = pausedB.phase;
  await control.click();
  await page.waitForTimeout(900);
  const resumed = await readOrbit(page);
  check(resumed.running === "true", `${tag}: did not resume ${resumed.running}`);
  check(
    resumed.phase > phasePaused && resumed.phase - phasePaused < 1.6,
    `${tag}: resume jumped ${phasePaused} -> ${resumed.phase}`,
  );

  await page.keyboard.press("Escape");
  await page.waitForTimeout(500);

  // The preference survives closing the menu.
  await page.locator("[data-menu-trigger]").click();
  await page.waitForTimeout(600);
  check(
    (await control.getAttribute("aria-checked")) === "true",
    `${tag}: switch state was lost`,
  );
  await page.keyboard.press("Escape");

  check(errors.length === 0, `${tag}: console ${errors.join(" | ")}`);
  results.menu = { phasePaused, resumedPhase: resumed.phase };
  await view.context.close();
}

async function runReduced(browser) {
  const tag = "reduced";
  const view = await openPath(browser, "/services", {
    reduced: true,
    settle: 1400,
  });
  const { page, errors } = view;

  check(view.status === 200, `${tag}: status ${view.status}`);
  const orbit = await readOrbit(page);
  check(orbit.frames === 0, `${tag}: frames ${orbit.frames} with reduced motion`);
  check(orbit.running === "false", `${tag}: running ${orbit.running}`);

  const poseA = await page.evaluate(() =>
    document.querySelector("[data-orbit-ring]")?.getAttribute("d"),
  );
  await page.waitForTimeout(800);
  const poseB = await page.evaluate(() =>
    document.querySelector("[data-orbit-ring]")?.getAttribute("d"),
  );
  check(poseA === poseB, `${tag}: sculpture moved under reduced motion`);

  const content = await page.evaluate(() => ({
    h1: document.querySelector("h1")?.textContent?.trim(),
    links: document.querySelectorAll("[data-svc-nav-link]").length,
    rings: document.querySelectorAll("[data-orbit-ring]").length,
    visible: Array.from(document.querySelectorAll("[data-svc-line]")).every(
      (node) => Number(getComputedStyle(node).opacity) > 0.99,
    ),
  }));
  check(content.h1 === HERO_TITLE, `${tag}: h1 "${content.h1}"`);
  check(content.links === 6, `${tag}: links ${content.links}`);
  check(content.rings === RING_COUNT * 2, `${tag}: rings ${content.rings}`);
  check(content.visible, `${tag}: headline hidden under reduced motion`);

  await page.screenshot({ path: path.join(OUT, "reduced-motion.png") });
  check(errors.length === 0, `${tag}: console ${errors.join(" | ")}`);
  await view.context.close();
}

async function runNoJS(browser) {
  const tag = "nojs";
  const view = await openPath(browser, "/services", {
    javaScriptEnabled: false,
    settle: 900,
    viewport: { width: 1440, height: 900 },
  });
  const { page } = view;

  check(view.status === 200, `${tag}: status ${view.status}`);
  const info = await page.evaluate(() => ({
    h1: document.querySelector("h1")?.textContent?.trim(),
    links: document.querySelectorAll("[data-svc-nav-link]").length,
    hrefs: Array.from(
      document.querySelectorAll("[data-svc-nav-link]"),
    ).map((node) => node.getAttribute("href")),
    rings: document.querySelectorAll("[data-orbit-ring]").length,
    images: document.querySelectorAll("[data-svc-nav-frame] img").length,
    visibleFrames: Array.from(
      document.querySelectorAll("[data-svc-nav-frame]"),
    ).filter((node) => Number(getComputedStyle(node).opacity) > 0.9).length,
    overflow: document.documentElement.scrollWidth - window.innerWidth,
  }));

  check(info.h1 === HERO_TITLE, `${tag}: h1 "${info.h1}"`);
  check(info.links === 6, `${tag}: links ${info.links}`);
  check(
    info.hrefs.join(" ") === SPECTRUM.map((s) => `/services/${s.id}`).join(" "),
    `${tag}: hrefs ${info.hrefs.join(" ")}`,
  );
  check(info.rings === RING_COUNT * 2, `${tag}: rings ${info.rings}`);
  check(info.images === 6, `${tag}: preview images ${info.images}`);
  check(info.visibleFrames === 1, `${tag}: visible frames ${info.visibleFrames}`);
  check(info.overflow <= 1, `${tag}: overflow ${info.overflow}`);

  await page.screenshot({ path: path.join(OUT, "no-javascript.png") });
  results.nojs = info;
  await view.context.close();
}

async function runResponsive(browser) {
  const tag = "responsive";
  const sizes = [
    { width: 1920, height: 1080 },
    { width: 1440, height: 900 },
    { width: 1280, height: 800 },
    { width: 1024, height: 768 },
    { width: 834, height: 1112 },
    { width: 768, height: 1024 },
    { width: 430, height: 932 },
    { width: 390, height: 844 },
    { width: 320, height: 700 },
  ];

  const report = [];
  for (const size of sizes) {
    const view = await openPath(browser, "/services", {
      viewport: size,
      settle: 700,
    });
    const info = await view.page.evaluate(() => {
      const title = document.querySelector("[data-svc-title]");
      const titleBox = title?.getBoundingClientRect();
      const rows = Array.from(document.querySelectorAll("[data-svc-nav-link]"));
      const hit = Math.min(
        ...rows.map((node) => node.getBoundingClientRect().height),
      );
      const orbit = document.querySelector("[data-svc-orbit-pane]");
      const orbitBox = orbit?.getBoundingClientRect();
      return {
        overflow: document.documentElement.scrollWidth - window.innerWidth,
        titleWidth: titleBox ? Math.round(titleBox.width) : 0,
        titleHeight: titleBox ? Math.round(titleBox.height) : 0,
        rowHit: Math.round(hit),
        orbitWidth: orbitBox ? Math.round(orbitBox.width) : 0,
        previewVisible: (() => {
          const node = document.querySelector("[data-svc-nav-preview]");
          return node ? getComputedStyle(node).display !== "none" : false;
        })(),
      };
    });

    const label = `${size.width}x${size.height}`;
    check(info.overflow <= 1, `${tag} ${label}: overflow ${info.overflow}`);
    check(info.titleHeight > 0, `${tag} ${label}: headline collapsed`);
    check(
      info.titleWidth <= size.width,
      `${tag} ${label}: headline ${info.titleWidth} wider than viewport`,
    );
    check(
      info.rowHit >= 44,
      `${tag} ${label}: navigator hit height ${info.rowHit}`,
    );
    check(
      info.orbitWidth > 0 && info.orbitWidth <= size.width,
      `${tag} ${label}: sculpture ${info.orbitWidth}`,
    );
    if (size.width < 768) {
      check(
        info.previewVisible === false,
        `${tag} ${label}: hover preview should be withdrawn`,
      );
    }
    report.push({ ...size, ...info });
    check(
      view.errors.length === 0,
      `${tag} ${label}: console ${view.errors.join(" | ")}`,
    );
    await view.context.close();
  }

  // Evidence for tablet and mobile.
  for (const [name, size] of [
    ["tablet.png", { width: 834, height: 1112 }],
    ["mobile.png", { width: 390, height: 844 }],
  ]) {
    const view = await openPath(browser, "/services", {
      viewport: size,
      settle: 900,
    });
    await view.page.screenshot({
      path: path.join(OUT, name),
      fullPage: true,
    });
    await view.context.close();
  }

  results.responsive = report;
}

async function runEnlarged(browser) {
  const tag = "enlarged";
  for (const fontSize of [24, 32]) {
    const view = await openPath(browser, "/services", {
      viewport: { width: 390, height: 844 },
      fontSize,
      settle: 900,
    });
    const info = await view.page.evaluate(() => {
      const title = document.querySelector("[data-svc-title]");
      const box = title?.getBoundingClientRect();
      return {
        overflow: document.documentElement.scrollWidth - window.innerWidth,
        titleWidth: box ? Math.round(box.width) : 0,
        lines: document.querySelectorAll("[data-svc-line]").length,
        links: document.querySelectorAll("[data-svc-nav-link]").length,
      };
    });
    check(info.overflow <= 1, `${tag} ${fontSize}px: overflow ${info.overflow}`);
    check(
      info.titleWidth <= 390,
      `${tag} ${fontSize}px: headline ${info.titleWidth}`,
    );
    check(info.lines === 3, `${tag} ${fontSize}px: lines ${info.lines}`);
    check(info.links === 6, `${tag} ${fontSize}px: links ${info.links}`);
    if (fontSize === 32) {
      await view.page.screenshot({
        path: path.join(OUT, "enlarged-text.png"),
        fullPage: true,
      });
    }
    check(
      view.errors.length === 0,
      `${tag} ${fontSize}px: console ${view.errors.join(" | ")}`,
    );
    await view.context.close();
  }
}

async function runShortLandscape(browser) {
  const tag = "landscape";
  const view = await openPath(browser, "/services", {
    viewport: { width: 844, height: 390 },
    settle: 900,
  });
  const info = await view.page.evaluate(() => {
    const hero = document.querySelector("[data-svc-hero]")?.getBoundingClientRect();
    const title = document.querySelector("[data-svc-title]")?.getBoundingClientRect();
    return {
      overflow: document.documentElement.scrollWidth - window.innerWidth,
      heroTop: hero ? Math.round(hero.top) : 0,
      titleTop: title ? Math.round(title.top) : 0,
      titleBottom: title ? Math.round(title.bottom) : 0,
    };
  });
  check(info.overflow <= 1, `${tag}: overflow ${info.overflow}`);
  check(info.titleBottom > info.titleTop, `${tag}: headline clipped`);
  check(
    info.heroTop === 0,
    `${tag}: hero should start at the document top (${info.heroTop})`,
  );
  await view.page.screenshot({ path: path.join(OUT, "short-landscape.png") });
  check(view.errors.length === 0, `${tag}: console ${view.errors.join(" | ")}`);
  await view.context.close();
}

async function runNavigationStress(browser) {
  const tag = "cleanup";
  const view = await openPath(browser, "/services", { settle: 1000 });
  const { page, errors } = view;

  for (let round = 0; round < 3; round += 1) {
    await page.goto(new URL("/work", BASE).href, { waitUntil: "networkidle" });
    await page.waitForTimeout(250);
    await page.goto(new URL("/services", BASE).href, { waitUntil: "networkidle" });
    await page.waitForTimeout(700);
  }

  const orbit = await readOrbit(page);
  check(orbit.unique === 1, `${tag}: ${orbit.unique} sculptures after navigation`);
  check(
    orbit.rings === RING_COUNT * 2,
    `${tag}: ring paths after navigation ${orbit.rings}`,
  );

  const before = orbit.frames;
  await page.waitForTimeout(900);
  const after = await readOrbit(page);
  check(after.frames > before, `${tag}: sculpture did not resume after navigation`);
  check(errors.length === 0, `${tag}: console ${errors.join(" | ")}`);

  results.cleanup = { orbit, before, after: after.frames };
  await view.context.close();
}

async function runPerformance(browser) {
  const tag = "perf";
  const view = await openPath(browser, "/services", {
    viewport: { width: 1440, height: 900 },
    settle: 1400,
  });
  const { page } = view;

  const intervals = await page.evaluate(
    () =>
      new Promise((resolve) => {
        const samples = [];
        let last = performance.now();
        let count = 0;
        const tick = (now) => {
          samples.push(now - last);
          last = now;
          count += 1;
          if (count < 150) requestAnimationFrame(tick);
          else resolve(samples);
        };
        requestAnimationFrame(tick);
      }),
  );

  const sorted = [...intervals].sort((a, b) => a - b);
  const median = sorted[Math.floor(sorted.length * 0.5)];
  const p95 = sorted[Math.floor(sorted.length * 0.95)];
  const dropped = intervals.filter((value) => value > 20).length;
  const cpu = Number(
    await page.evaluate(
      () => document.querySelector("[data-svc-orbit-pane]")?.dataset.orbitCpu || 0,
    ),
  );

  check(median < 20, `${tag}: median frame ${median.toFixed(2)}ms`);
  check(p95 < 34, `${tag}: p95 frame ${p95.toFixed(2)}ms`);

  // Normal scrolling keeps the same budget while the sculpture is still on
  // screen; the hero leaves the viewport partway through by design.
  await page.evaluate(() => window.scrollTo({ top: 0, behavior: "instant" }));
  await page.waitForTimeout(400);
  const scrollIntervals = await page.evaluate(
    () =>
      new Promise((resolve) => {
        const samples = [];
        let last = performance.now();
        let count = 0;
        const start = window.scrollY;
        const distance = Math.min(
          Math.max(0, document.body.scrollHeight - window.innerHeight - start),
          1600,
        );
        const tick = (now) => {
          samples.push(now - last);
          last = now;
          const progress = Math.min(1, count / 120);
          window.scrollTo({ top: start + distance * progress, behavior: "instant" });
          count += 1;
          if (count < 120) requestAnimationFrame(tick);
          else resolve(samples);
        };
        requestAnimationFrame(tick);
      }),
  );

  const scrollSorted = [...scrollIntervals].sort((a, b) => a - b);
  const scrollMedian = scrollSorted[Math.floor(scrollSorted.length * 0.5)];
  const scrollP95 = scrollSorted[Math.floor(scrollSorted.length * 0.95)];
  check(scrollMedian < 20, `${tag}: scrolling median frame ${scrollMedian.toFixed(2)}ms`);
  check(scrollP95 < 40, `${tag}: scrolling p95 frame ${scrollP95.toFixed(2)}ms`);

  results.performance = {
    medianMs: +median.toFixed(2),
    p95Ms: +p95.toFixed(2),
    dropped,
    samples: intervals.length,
    scrollMedianMs: +scrollMedian.toFixed(2),
    scrollP95Ms: +scrollP95.toFixed(2),
    scrollDropped: scrollIntervals.filter((value) => value > 20).length,
    orbitCpuMs: cpu,
    note: "JavaScript frame pacing only; not GPU timing.",
  };
  await view.context.close();
}

async function runRecordings(browser) {
  if (!FFMPEG || !fs.existsSync(FFMPEG)) {
    console.log("SKIP recordings: set FFMPEG_PATH to a full ffmpeg build");
    results.recordings = { skipped: true };
    return;
  }

  const encode = (framesDir, target, fps) => {
    execFileSync(
      FFMPEG,
      [
        "-y",
        "-hide_banner",
        "-loglevel",
        "error",
        "-framerate",
        String(fps),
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
  };

  // 1. Continuous orbital motion, 10s at 10fps, hero region only.
  {
    const framesDir = path.join(OUT, "frames-orbit");
    fs.rmSync(framesDir, { recursive: true, force: true });
    fs.mkdirSync(framesDir, { recursive: true });
    const view = await openPath(browser, "/services", { settle: 1600 });
    for (let frame = 0; frame < 100; frame += 1) {
      await view.page.screenshot({
        path: path.join(framesDir, `frame-${String(frame).padStart(4, "0")}.png`),
        clip: { x: 700, y: 100, width: 740, height: 760 },
      });
      await view.page.waitForTimeout(90);
    }
    await view.context.close();
    const target = path.join(OUT, "services-orbit.mp4");
    encode(framesDir, target, 10);
    fs.rmSync(framesDir, { recursive: true, force: true });
    console.log(`recording ${target}`);
    results.recordings = { ...(results.recordings || {}), orbit: target };
  }

  // 2. Entrance and navigator interaction, 6s at 10fps.
  {
    const framesDir = path.join(OUT, "frames-entrance");
    fs.rmSync(framesDir, { recursive: true, force: true });
    fs.mkdirSync(framesDir, { recursive: true });
    const context = await browser.newContext({
      viewport: { width: 1440, height: 900 },
      deviceScaleFactor: 1,
      colorScheme: "dark",
      reducedMotion: "no-preference",
    });
    const page = await context.newPage();
    await page.goto(new URL("/services", BASE).href, {
      waitUntil: "domcontentloaded",
    });
    for (let frame = 0; frame < 30; frame += 1) {
      await page.screenshot({
        path: path.join(framesDir, `frame-${String(frame).padStart(4, "0")}.png`),
      });
      await page.waitForTimeout(90);
    }
    await page.evaluate(() => window.scrollTo({ top: 760, behavior: "instant" }));
    await page.waitForTimeout(300);
    for (let frame = 30; frame < 60; frame += 1) {
      await page.screenshot({
        path: path.join(framesDir, `frame-${String(frame).padStart(4, "0")}.png`),
      });
      await page.waitForTimeout(90);
    }
    await context.close();
    const target = path.join(OUT, "services-entrance-navigation.mp4");
    encode(framesDir, target, 10);
    fs.rmSync(framesDir, { recursive: true, force: true });
    console.log(`recording ${target}`);
    results.recordings = { ...(results.recordings || {}), entrance: target };
  }
}

(async () => {
  fs.mkdirSync(OUT, { recursive: true });
  const browser = await chromium.launch(launchOptions());

  await runDesktop(browser);
  await runThemes(browser);
  await runSuspension(browser);
  await runMenuSwitch(browser);
  await runReduced(browser);
  await runNoJS(browser);
  await runResponsive(browser);
  await runEnlarged(browser);
  await runShortLandscape(browser);
  await runNavigationStress(browser);
  await runPerformance(browser);
  await runRecordings(browser);

  await browser.close();

  results.base = BASE;
  results.failures = failures;
  fs.writeFileSync(
    path.join(OUT, "report.json"),
    JSON.stringify({ generated: new Date().toISOString(), results }, null, 1),
  );
  console.log(JSON.stringify(results, null, 1));
  process.exit(failures.length > 0 ? 1 : 0);
})().catch((error) => {
  console.error(error);
  process.exit(1);
});
