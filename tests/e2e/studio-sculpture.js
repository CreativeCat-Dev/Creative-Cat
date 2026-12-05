/*
 * DEL-STUDIO-B.1 — We Are Creative Cat homepage verification.
 *
 * Read-only checks against the running site. Covers the section placement, the
 * sticky stage, the sculpture-only opening, the typography-only composition,
 * the delayed central card stack, the intermediate spread, the final evenly
 * spaced cards and their shared internal divider/heading/description line,
 * reverse state restoration, natural release, independent
 * sculpture motion, pointer attraction, live theme switching, the menu pause
 * preference, context loss/restoration (development only), the enlarged static
 * fallback, no-WebGL, reduced motion, no JavaScript, enlarged text,
 * tablet/mobile, and the retired laboratory routes.
 *
 * Works against a development server and a fresh production build. Development
 * exposes `window.__studio`; production does not, so the suite uses public DOM
 * geometry and the `data-studio-*` contract instead.
 *
 * Usage:
 *   HERO_BASE_URL=http://localhost:3000/ node tests/e2e/studio-sculpture.js
 */

const fs = require("node:fs");
const path = require("node:path");
const { chromium, launchOptions } = require("../lib/playwright");
const { out } = require("../lib/paths");

const BASE = process.env.HERO_BASE_URL || "http://localhost:3000/";
const OUT = out("studio-b");

const failures = [];
const results = {};

function check(condition, message) {
  if (!condition) {
    failures.push(message);
    console.log(`FAIL ${message}`);
  }
}

function near(actual, expected, tolerance) {
  return Math.abs(actual - expected) <= tolerance;
}

async function open(browser, options = {}) {
  const context = await browser.newContext({
    viewport: options.viewport || { width: 1440, height: 900 },
    deviceScaleFactor: options.dpr ?? 2,
    reducedMotion: options.reduced ? "reduce" : "no-preference",
    javaScriptEnabled: options.javaScriptEnabled ?? true,
    colorScheme: "light",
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

  const page = await context.newPage();
  const errors = [];
  page.on("pageerror", (error) => errors.push(String(error)));
  page.on("console", (message) => {
    if (message.type() === "error") errors.push(message.text());
  });

  const url = options.hash ? BASE.replace(/#.*$/, "") + options.hash : BASE;
  const response = await page.goto(url, { waitUntil: "networkidle" });
  if (options.javaScriptEnabled !== false) {
    await page.evaluate(() => document.fonts.ready).catch(() => {});
  }
  await page.waitForTimeout(options.settle ?? 1400);
  return { context, page, errors, status: response?.status() ?? 0 };
}

const READ = () => {
  const root = document.querySelector("[data-studio]");
  const stage = document.querySelector("[data-studio-stage]");
  const sculpture = document.querySelector("[data-studio-sculpture]");
  const pane = document.querySelector('[data-sculpture-pane="webgl"]');
  const canvas = pane?.querySelector("canvas");
  const cards = [...document.querySelectorAll("[data-studio-card]")];
  const rect = (element) => {
    if (!element) return null;
    const box = element.getBoundingClientRect();
    return {
      top: +box.top.toFixed(1),
      left: +box.left.toFixed(1),
      right: +box.right.toFixed(1),
      bottom: +box.bottom.toFixed(1),
      width: +box.width.toFixed(1),
      height: +box.height.toFixed(1),
    };
  };
  return {
    stage: rect(stage),
    section: rect(root),
    sculpture: rect(sculpture),
    pane: rect(pane),
    cardRects: cards.map(rect),
    motion: root?.dataset.studioMotion ?? null,
    progress: Number(root?.dataset.studioProgress ?? 0),
    theme: sculpture?.dataset.theme ?? null,
    renderer: sculpture?.dataset.renderer ?? null,
    running: sculpture?.dataset.running ?? null,
    visible: sculpture?.dataset.visible ?? null,
    frames: Number(sculpture?.dataset.frames ?? 0),
    time: Number(sculpture?.dataset.time ?? 0),
    pointer: sculpture?.dataset.pointer ?? null,
    paneStatus: pane?.dataset.paneStatus ?? null,
    canvas: canvas
      ? {
          width: canvas.width,
          height: canvas.height,
          clientWidth: canvas.clientWidth,
          clientHeight: canvas.clientHeight,
          opacity: getComputedStyle(canvas).opacity,
        }
      : null,
    fallbackDisplay: (() => {
      const image = pane?.querySelector('[data-studio-fallback-image="light"]');
      return image ? getComputedStyle(image).display : null;
    })(),
    fallbackBackground: (() => {
      const image = pane?.querySelector('[data-studio-fallback-image="light"]');
      return image ? getComputedStyle(image).backgroundImage : null;
    })(),
    fallbackSize: (() => {
      const image = pane?.querySelector('[data-studio-fallback-image="light"]');
      return image ? getComputedStyle(image).backgroundSize : null;
    })(),
    fallbackPosition: (() => {
      const image = pane?.querySelector('[data-studio-fallback-image="light"]');
      return image ? getComputedStyle(image).backgroundPosition : null;
    })(),
    cardOpacity: cards.map((card) => +getComputedStyle(card).opacity),
    cardVisibility: cards.map((card) => getComputedStyle(card).visibility),
    cardPointerEvents: cards.map((card) => getComputedStyle(card).pointerEvents),
    cardDescriptions: cards.map(
      (card) =>
        card.querySelector("[data-studio-card-desc]")?.textContent?.trim() ??
        "",
    ),
    cardInternals: cards.map((card) => {
      const body = card.querySelector("[data-studio-card-body]");
      const heading = card.querySelector("[data-studio-card-title]");
      const desc = card.querySelector("[data-studio-card-desc]");
      const box = card.getBoundingClientRect();
      return {
        cardTop: +box.top.toFixed(2),
        cardBottom: +box.bottom.toFixed(2),
        divider: +body.getBoundingClientRect().top.toFixed(2),
        heading: +heading.getBoundingClientRect().top.toFixed(2),
        desc: +desc.getBoundingClientRect().top.toFixed(2),
        descBottom: +desc.getBoundingClientRect().bottom.toFixed(2),
      };
    }),
    headingRect: rect(document.querySelector("[data-studio-type]")),
    wordRects: ["we", "cat"].map((word) =>
      rect(document.querySelector(`[data-studio-word="${word}"]`)),
    ),
    wordOpacity: ["we", "cat"].map((word) => {
      const element = document.querySelector(`[data-studio-word="${word}"]`);
      return element ? +getComputedStyle(element).opacity : null;
    }),
    wordVisibility: ["we", "cat"].map((word) => {
      const element = document.querySelector(`[data-studio-word="${word}"]`);
      return element ? getComputedStyle(element).visibility : null;
    }),
    heading: document.querySelector("[data-studio-type]")?.textContent ?? "",
    h2: document.querySelectorAll("[data-studio] h2").length,
    h3: document.querySelectorAll("[data-studio] h3").length,
    cardCount: cards.length,
    sectionBackground: root ? getComputedStyle(root).backgroundColor : null,
    cardBackground: cards[0] ? getComputedStyle(cards[0]).backgroundColor : null,
    headingColor: (() => {
      const heading = document.querySelector("[data-studio-type]");
      return heading ? getComputedStyle(heading).color : null;
    })(),
    overflowX:
      document.documentElement.scrollWidth >
      document.documentElement.clientWidth + 1,
    scrollY: window.scrollY,
    dev: Boolean(window.__studio),
  };
};

async function read(page) {
  return page.evaluate(READ);
}

/** Public geometry; works without development hooks. */
async function scrollToProgress(page, progress, settle = 700) {
  await page.evaluate((value) => {
    const root = document.querySelector("[data-studio]");
    if (!root) return;
    const start = root.getBoundingClientRect().top + window.scrollY;
    const travel = Math.max(0, root.offsetHeight - window.innerHeight);
    const top = start + Math.max(0, Math.min(1, value)) * travel;
    const lenis = window.__heroLenis?.instance?.();
    if (lenis) lenis.scrollTo(top, { immediate: true, force: true });
    else window.scrollTo({ top, behavior: "instant" });
  }, progress);
  await page.waitForTimeout(settle);
}

async function scrollTop(page) {
  await page.evaluate(() => {
    const lenis = window.__heroLenis?.instance?.();
    if (lenis) lenis.scrollTo(0, { immediate: true, force: true });
    else window.scrollTo({ top: 0, behavior: "instant" });
  });
  await page.waitForTimeout(600);
}

async function openMenu(page) {
  await page.evaluate(() => {
    document.querySelector("[data-menu-trigger]")?.click();
  });
  await page.waitForTimeout(500);
}

async function closeMenu(page) {
  await page.getByRole("button", { name: "Close", exact: true }).click();
  await page.waitForTimeout(700);
}

async function toggleSculptureMotion(page) {
  await openMenu(page);
  const control = page.getByRole("switch", { name: "Sculpture motion" });
  await control.click();
  await page.waitForTimeout(500);
  await closeMenu(page);
}

async function sampleRaf(page) {
  return page.evaluate(
    () =>
      new Promise((resolve) => {
        const times = [];
        let last = performance.now();
        const tick = (now) => {
          times.push(now - last);
          last = now;
          if (times.length >= 120) {
            const sorted = [...times].sort((a, b) => a - b);
            resolve({
              samples: times.length,
              medianMs: +sorted[Math.floor(sorted.length * 0.5)].toFixed(2),
              p95Ms: +sorted[Math.floor(sorted.length * 0.95)].toFixed(2),
              dropped: times.filter((time) => time > 20).length,
              delayed: times.filter((time) => time > 33.4).length,
              fps: +(
                1000 /
                (times.reduce((total, time) => total + time, 0) / times.length)
              ).toFixed(1),
            });
          } else {
            requestAnimationFrame(tick);
          }
        };
        requestAnimationFrame(tick);
      }),
  );
}

async function hideHeaderForEvidence(page) {
  await page.addStyleTag({
    content: "header { display: none !important; }",
  });
}

async function checkHeaderClearance(page, tag) {
  const state = await page.evaluate(() => {
    const header = document.querySelector("header");
    const heading =
      document.querySelector('[data-studio-word="we"]') ||
      document.querySelector("[data-studio-type]");
    if (!header || !heading) return null;
    const headerBox = header.getBoundingClientRect();
    const headingBox = heading.getBoundingClientRect();
    return {
      headerBottom: +headerBox.bottom.toFixed(1),
      headingTop: +headingBox.top.toFixed(1),
    };
  });
  check(
    Boolean(state) && (state?.headingTop ?? 0) >= (state?.headerBottom ?? 0) - 1,
    `${tag}: heading does not clear the navbar ${JSON.stringify(state)}`,
  );
}

async function runDesktop(browser) {
  const tag = "desktop";
  const { context, page, errors } = await open(browser, {
    hash: "#studio",
    settle: 1600,
  });

  const initial = await read(page);
  await checkHeaderClearance(page, tag);
  check(initial.motion === "on", `${tag}: enhanced motion ${initial.motion}`);
  check(initial.h2 === 1, `${tag}: h2 count ${initial.h2}`);
  check(initial.h3 === 5, `${tag}: h3 count ${initial.h3}`);
  check(initial.cardCount === 5, `${tag}: card count ${initial.cardCount}`);
  check(
    initial.heading.replace(/\s+/g, " ").trim() === "We are Creative Cat",
    `${tag}: heading "${initial.heading.replace(/\s+/g, " ").trim()}"`,
  );
  check(
    initial.sectionBackground === "rgb(233, 231, 239)",
    `${tag}: light section ${initial.sectionBackground}`,
  );
  check(initial.renderer === "webgl", `${tag}: renderer ${initial.renderer}`);
  check(initial.paneStatus === "live", `${tag}: pane ${initial.paneStatus}`);
  check(initial.running === "true", `${tag}: running ${initial.running}`);
  check(
    near((initial.section?.height ?? 0) / 900, 1.7, 0.02),
    `${tag}: section height ${initial.section?.height}`,
  );
  check(
    near(initial.stage?.top ?? -99, 0, 2),
    `${tag}: stage top ${initial.stage?.top}`,
  );
  check(
    (initial.canvas?.width ?? 0) <= 620 * 1.5 + 2 &&
      (initial.canvas?.width ?? 0) > 0,
    `${tag}: canvas backing ${initial.canvas?.width}`,
  );

  // Phase 1 (0–15%): sculpture-only. The enlarged sculpture is live and moving,
  // the headings are staged at zero opacity (but stay in the accessibility
  // tree), and all five cards are transparent without intercepting pointers.
  check(
    initial.wordVisibility.every((value) => value === "visible") &&
      initial.wordOpacity.every((value) => value === 0),
    `${tag}: type visibility in sculpture-only state ${JSON.stringify({
      visibility: initial.wordVisibility,
      opacity: initial.wordOpacity,
    })}`,
  );
  check(
    initial.cardOpacity.every((value) => value === 0) &&
      initial.cardVisibility.every((value) => value === "visible") &&
      initial.cardPointerEvents.every((value) => value === "none"),
    `${tag}: cards visible in sculpture-only state ${JSON.stringify({
      opacity: initial.cardOpacity,
      visibility: initial.cardVisibility,
      pointerEvents: initial.cardPointerEvents,
    })}`,
  );
  // The opening settle scales the wrapper to 0.97, so compare the layout width
  // (canvas client width), not the transformed pane rect.
  check(
    initial.canvas?.clientWidth === 620,
    `${tag}: sculpture pane not at reference width ${initial.canvas?.clientWidth}`,
  );
  check(
    (initial.fallbackSize || "").startsWith("140%") &&
      initial.fallbackPosition === "50% 48.5%",
    `${tag}: fallback not scaled to the live geometry ${initial.fallbackSize} / ${initial.fallbackPosition}`,
  );
  await page.screenshot({ path: path.join(OUT, "light-initial.png") });

  // Independent sculpture motion while the scroll position is fixed.
  const beforeFrames = initial.frames;
  await page.waitForTimeout(900);
  const stillScrolling = await read(page);
  check(
    stillScrolling.frames > beforeFrames,
    `${tag}: sculpture did not advance while scroll was fixed`,
  );
  check(
    stillScrolling.progress === initial.progress,
    `${tag}: progress moved while asserting sculpture motion`,
  );

  // Pointer attraction: test above the cards, where the canvas is exposed.
  const fine = await page.evaluate(
    () => window.matchMedia("(hover: hover) and (pointer: fine)").matches,
  );
  if (fine) {
    const pane = initial.pane;
    const canvasY = (pane?.top ?? 0) + 60;
    await page.mouse.move(720, canvasY);
    await page.waitForTimeout(650);
    const topPointer = await read(page);
    const [, py] = (topPointer.pointer || "0,0").split(",").map(Number);
    check(py < -0.2, `${tag}: pointer did not attract upward (${topPointer.pointer})`);
    await page.mouse.move(950, canvasY);
    await page.waitForTimeout(650);
    const rightPointer = await read(page);
    const [rx] = (rightPointer.pointer || "0,0").split(",").map(Number);
    check(rx > 0.15, `${tag}: pointer did not attract right (${rightPointer.pointer})`);
    await page.mouse.move(4, 4);
    await page.waitForTimeout(1200);
    const recovered = await read(page);
    const [cx, cy] = (recovered.pointer || "0,0").split(",").map(Number);
    check(
      Math.abs(cx) < 0.08 && Math.abs(cy) < 0.08,
      `${tag}: pointer did not recover (${recovered.pointer})`,
    );
  }

  // Phase 3 (30–40%): complete typography and sculpture, no cards.
  await scrollToProgress(page, 0.34);
  const intro = await read(page);
  check(
    intro.progress >= 0.3 && intro.progress <= 0.4,
    `${tag}: intro progress ${intro.progress}`,
  );
  check(
    intro.wordVisibility.every((value) => value === "visible") &&
      intro.wordOpacity.every((value) => value === 1),
    `${tag}: type not fully revealed ${JSON.stringify({
      visibility: intro.wordVisibility,
      opacity: intro.wordOpacity,
    })}`,
  );
  check(
    intro.cardOpacity.every((value) => value === 0) &&
      intro.cardVisibility.every((value) => value === "visible") &&
      intro.cardPointerEvents.every((value) => value === "none"),
    `${tag}: cards appeared before 40% ${JSON.stringify({
      opacity: intro.cardOpacity,
      visibility: intro.cardVisibility,
      pointerEvents: intro.cardPointerEvents,
    })}`,
  );
  // Settled heading geometry is the accepted geometry: 108/64 and
  // right/bottom 1376/868.5 at 1440x900 from the unchanged type rules.
  check(
    near(intro.wordRects[0]?.top ?? -99, 108, 2) &&
      near(intro.wordRects[0]?.left ?? -99, 64, 2),
    `${tag}: We are geometry ${JSON.stringify(intro.wordRects[0])}`,
  );
  check(
    near(intro.wordRects[1]?.right ?? -99, 1376, 2) &&
      near(intro.wordRects[1]?.bottom ?? -99, 868.5, 2),
    `${tag}: Creative Cat geometry ${JSON.stringify(intro.wordRects[1])}`,
  );
  await page.screenshot({ path: path.join(OUT, "light-typography.png") });

  // Phase 4 (40–50%): the five cards arrive as the central stack.
  await scrollToProgress(page, 0.49);
  const stacked = await read(page);
  const stackedCentres = stacked.cardRects.map(
    (box) => (box.left + box.right) / 2,
  );
  const stackedSpread = Math.max(...stackedCentres) - Math.min(...stackedCentres);
  check(
    stacked.progress >= 0.42 && stacked.progress <= 0.52,
    `${tag}: stack progress ${stacked.progress}`,
  );
  check(
    stacked.cardOpacity.every((value) => value > 0.85) &&
      stacked.cardVisibility.every((value) => value === "visible") &&
      stacked.cardPointerEvents.every((value) => value === "auto"),
    `${tag}: cards not arrived ${JSON.stringify({
      opacity: stacked.cardOpacity,
      pointerEvents: stacked.cardPointerEvents,
    })}`,
  );
  check(stackedSpread < 90, `${tag}: stack spread ${stackedSpread}`);
  check(
    stacked.cardRects.every((box) => box.width > 0 && box.height > 0),
    `${tag}: stack card boxes`,
  );
  await page.screenshot({ path: path.join(OUT, "light-stacked.png") });

  // Phase 5 (50–82%): the existing horizontal expansion, retimed only.
  await scrollToProgress(page, 0.66);
  const mid = await read(page);
  const midCentres = mid.cardRects.map((box) => (box.left + box.right) / 2);
  const midSpread = Math.max(...midCentres) - Math.min(...midCentres);
  check(mid.progress >= 0.58 && mid.progress <= 0.74, `${tag}: mid progress ${mid.progress}`);
  check(midSpread > stackedSpread + 60, `${tag}: mid spread ${midSpread}`);
  check(midSpread < (mid.stage?.width ?? 0) * 0.85, `${tag}: mid overtravelled ${midSpread}`);
  await page.screenshot({ path: path.join(OUT, "light-intermediate.png") });

  // Final evenly spaced composition.
  await scrollToProgress(page, 1);
  const final = await read(page);
  const finalCentres = final.cardRects.map(
    (box) => (box.left + box.right) / 2,
  );
  const gaps = final.cardRects.slice(1).map((box, index) => {
    const previous = final.cardRects[index];
    return box.left - previous.right;
  });
  check(final.progress === 1, `${tag}: final progress ${final.progress}`);
  check(
    gaps.every((gap) => gap >= 15 && gap <= 25),
    `${tag}: final gaps ${gaps.map((gap) => gap.toFixed(1)).join(",")}`,
  );
  const ratio = final.cardRects[0].width / final.cardRects[0].height;
  check(
    ratio >= 0.79 && ratio <= 0.86,
    `${tag}: card aspect ${ratio.toFixed(3)}`,
  );
  check(
    finalCentres.every(
      (centre, index) => index === 0 || centre > finalCentres[index - 1],
    ),
    `${tag}: final centres not ordered`,
  );
  check(
    (final.pane?.top ?? 0) < final.cardRects[0].top - 40,
    `${tag}: sculpture not visible above cards`,
  );
  check(
    (final.pane?.bottom ?? 0) > final.cardRects[0].bottom + 40,
    `${tag}: sculpture not visible below cards`,
  );
  check(
    near(final.stage?.top ?? -99, 0, 2),
    `${tag}: stage released early (${final.stage?.top})`,
  );
  // The settled type geometry must be identical to the introduction phase.
  check(
    final.wordRects.every(
      (box, index) =>
        near(box.top, intro.wordRects[index].top, 1) &&
        near(box.left, intro.wordRects[index].left, 1) &&
        near(box.width, intro.wordRects[index].width, 1) &&
        near(box.height, intro.wordRects[index].height, 1),
    ),
    `${tag}: type geometry drifted ${JSON.stringify(final.wordRects)}`,
  );

  // Internal editorial alignment: all five dividers, heading tops and
  // description starts share one line in the expanded composition.
  const spreadOf = (key) => {
    const values = final.cardInternals.map(
      (entry) => entry[key] - entry.cardTop,
    );
    return Math.max(...values) - Math.min(...values);
  };
  check(
    spreadOf("divider") <= 1,
    `${tag}: divider spread ${spreadOf("divider").toFixed(2)}px`,
  );
  check(
    spreadOf("heading") <= 1,
    `${tag}: heading spread ${spreadOf("heading").toFixed(2)}px`,
  );
  check(
    spreadOf("desc") <= 1,
    `${tag}: description start spread ${spreadOf("desc").toFixed(2)}px`,
  );
  check(
    final.cardInternals.every(
      (entry, index) =>
        entry.descBottom <= entry.cardBottom + 0.5 &&
        (final.cardDescriptions[index]?.length ?? 0) > 40,
    ),
    `${tag}: description clipped or incomplete`,
  );
  await page.screenshot({ path: path.join(OUT, "light-final.png") });
  await page.locator("[data-studio-cards]").screenshot({
    path: path.join(OUT, "cards-closeup.png"),
  });

  // Performance while the sculpture and the spread are active together.
  await scrollToProgress(page, 0.66, 2200);
  const raf = await sampleRaf(page);
  const devMetrics = await page.evaluate(() =>
    window.__studio?.metrics ? window.__studio.metrics() : null,
  );
  const devStatus = await page.evaluate(() =>
    window.__studio?.status ? window.__studio.status() : null,
  );
  check(raf.medianMs <= 20, `${tag}: integrated median ${raf.medianMs}ms`);
  check(raf.p95Ms <= 34, `${tag}: integrated p95 ${raf.p95Ms}ms`);
  results.performance = { raf, devMetrics, devStatus };

  // Reverse scrolling restores the states in reverse order: expansion ->
  // central stack -> hidden cards -> withdrawn typography -> sculpture.
  await scrollToProgress(page, 0.49);
  const reverseStack = await read(page);
  check(
    reverseStack.cardVisibility.every((value) => value === "visible") &&
      reverseStack.wordVisibility.every((value) => value === "visible"),
    `${tag}: reverse did not restore the central stack`,
  );
  await scrollToProgress(page, 0.34);
  const reverseIntro = await read(page);
  check(
    reverseIntro.cardOpacity.every((value) => value === 0) &&
      reverseIntro.cardVisibility.every((value) => value === "visible") &&
      reverseIntro.cardPointerEvents.every((value) => value === "none") &&
      reverseIntro.wordVisibility.every((value) => value === "visible"),
    `${tag}: reverse did not withdraw the cards before the type`,
  );
  await scrollToProgress(page, 0);
  const reversed = await read(page);
  check(reversed.progress === 0, `${tag}: reverse progress ${reversed.progress}`);
  check(
    reversed.wordVisibility.every((value) => value === "visible") &&
      reversed.wordOpacity.every((value) => value === 0) &&
      reversed.cardOpacity.every((value) => value === 0) &&
      reversed.cardVisibility.every((value) => value === "visible") &&
      reversed.cardPointerEvents.every((value) => value === "none"),
    `${tag}: reverse did not return to the sculpture-only state`,
  );

  // Natural sticky release after the reading state.
  await scrollToProgress(page, 1);
  await page.evaluate(() => {
    const lenis = window.__heroLenis?.instance?.();
    const top = window.scrollY + 180;
    if (lenis) lenis.scrollTo(top, { immediate: true, force: true });
    else window.scrollBy(0, 180);
  });
  await page.waitForTimeout(700);
  const released = await read(page);
  check(
    (released.stage?.top ?? 0) < -60,
    `${tag}: stage did not release (${released.stage?.top})`,
  );

  // Pause and resume through the menu preference.
  await scrollToProgress(page, 1);
  await toggleSculptureMotion(page);
  await page.waitForTimeout(500);
  const paused = await read(page);
  check(paused.running === "false", `${tag}: pause did not stop the ticker`);
  const pausedFrames = paused.frames;
  await page.waitForTimeout(900);
  const pausedStill = await read(page);
  check(
    pausedStill.frames === pausedFrames,
    `${tag}: frames advanced while paused (${pausedFrames} -> ${pausedStill.frames})`,
  );

  // Theme switch while paused: the material must recolour without restarting.
  await openMenu(page);
  await page
    .locator("[data-menu-panel]")
    .getByRole("button", { name: "Switch to dark theme" })
    .click();
  await page.waitForTimeout(900);
  await closeMenu(page);
  await scrollToProgress(page, 1);
  const darkPaused = await read(page);
  check(darkPaused.theme === "dark", `${tag}: paused theme ${darkPaused.theme}`);
  check(
    darkPaused.cardBackground === "rgb(30, 22, 66)",
    `${tag}: dark card ${darkPaused.cardBackground}`,
  );
  check(
    darkPaused.sectionBackground === "rgb(21, 14, 52)",
    `${tag}: dark section ${darkPaused.sectionBackground}`,
  );
  check(
    darkPaused.headingColor === "rgb(255, 255, 255)",
    `${tag}: dark heading ${darkPaused.headingColor}`,
  );
  check(
    darkPaused.frames === pausedStill.frames,
    `${tag}: paused theme switch advanced frames`,
  );
  await page.screenshot({ path: path.join(OUT, "dark-final.png") });

  await toggleSculptureMotion(page);
  await page.waitForTimeout(700);
  const resumed = await read(page);
  check(resumed.running === "true", `${tag}: resume did not restart`);
  check(resumed.frames > darkPaused.frames, `${tag}: resume did not advance`);

  // Context loss and restoration (development hook only).
  const hasDev = await page.evaluate(() => Boolean(window.__studio));
  if (hasDev) {
    await page.evaluate(() => window.__studio?.loseContext());
    await page.waitForTimeout(800);
    const lost = await read(page);
    check(
      lost.renderer === "fallback" || lost.paneStatus === "fallback",
      `${tag}: context loss not reflected (${lost.renderer}/${lost.paneStatus})`,
    );
    check(
      (lost.fallbackBackground || "").includes("sculpture-fallback"),
      `${tag}: fallback image after loss`,
    );
    await page.evaluate(() => window.__studio?.restoreContext());
    await page.waitForTimeout(1500);
    const restored = await read(page);
    check(
      restored.renderer === "webgl" && restored.paneStatus === "live",
      `${tag}: context not restored (${restored.renderer}/${restored.paneStatus})`,
    );
    const restoredFrames = restored.frames;
    await page.waitForTimeout(700);
    const restoredAdvanced = await read(page);
    check(
      restoredAdvanced.frames > restoredFrames,
      `${tag}: restored renderer did not advance`,
    );
  } else {
    results.contextLoss = "skipped: development hook unavailable";
  }

  // Offscreen suspension.
  await scrollTop(page);
  await page.waitForTimeout(900);
  const offscreen = await read(page);
  check(offscreen.visible === "false", `${tag}: offscreen visible ${offscreen.visible}`);
  check(offscreen.running === "false", `${tag}: offscreen still running`);

  check(errors.length === 0, `${tag}: console errors ${errors.join(" | ")}`);
  results.desktop = {
    initialCardVisibility: initial.cardVisibility,
    initialWordVisibility: initial.wordVisibility,
    introWordRects: intro.wordRects,
    finalWordRects: final.wordRects,
    stackedSpread,
    midSpread,
    gaps: gaps.map((gap) => +gap.toFixed(1)),
    aspect: +ratio.toFixed(3),
    sectionHeight: initial.section?.height,
    stageHeight: initial.stage?.height,
    pane: initial.pane,
    canvas: initial.canvas,
    fallbackSize: initial.fallbackSize,
    fallbackPosition: initial.fallbackPosition,
    alignment: {
      dividerSpread: +spreadOf("divider").toFixed(2),
      headingSpread: +spreadOf("heading").toFixed(2),
      descStartSpread: +spreadOf("desc").toFixed(2),
    },
  };

  await context.close();
}

async function runReduced(browser) {
  const tag = "reduced";
  const { context, page, errors } = await open(browser, {
    reduced: true,
    hash: "#studio",
  });
  const state = await read(page);
  await checkHeaderClearance(page, tag);
  check(state.motion === "off", `${tag}: motion ${state.motion}`);
  check(state.running === "false", `${tag}: running ${state.running}`);
  check(state.cardCount === 5, `${tag}: cards ${state.cardCount}`);
  const frames = state.frames;
  await page.waitForTimeout(900);
  const still = await read(page);
  check(still.frames === frames, `${tag}: sculpture advanced while reduced`);
  const centres = still.cardRects.map((box) => (box.left + box.right) / 2);
  check(
    new Set(still.cardRects.map((box) => Math.round(box.left))).size === 5,
    `${tag}: cards not spread in natural flow`,
  );
  check(
    centres.every((centre, index) => index === 0 || centre > centres[index - 1]),
    `${tag}: reduced card order`,
  );
  check(still.h2 === 1 && still.h3 === 5, `${tag}: heading structure`);
  await hideHeaderForEvidence(page);
  await page.locator("[data-studio]").screenshot({
    path: path.join(OUT, "reduced.png"),
  });
  check(errors.length === 0, `${tag}: console errors ${errors.join(" | ")}`);
  results.reduced = { motion: state.motion, cardCount: state.cardCount };
  await context.close();
}

async function runEnlarged(browser) {
  const tag = "enlarged";
  const { context, page, errors } = await open(browser, {
    fontSize: 24,
    hash: "#studio",
  });
  const state = await read(page);
  await checkHeaderClearance(page, tag);
  check(state.motion === "off", `${tag}: motion ${state.motion}`);
  check(state.cardCount === 5, `${tag}: cards ${state.cardCount}`);
  check(state.overflowX === false, `${tag}: horizontal overflow`);
  check(
    state.cardInternals.every(
      (entry, index) =>
        entry.descBottom <= entry.cardBottom + 0.5 &&
        (state.cardDescriptions[index]?.length ?? 0) > 40,
    ),
    `${tag}: description clipped or incomplete`,
  );
  await page.screenshot({ path: path.join(OUT, "enlarged-text.png") });
  check(errors.length === 0, `${tag}: console errors ${errors.join(" | ")}`);
  results.enlarged = { motion: state.motion, overflowX: state.overflowX };
  await context.close();
}

async function runNoJS(browser) {
  const tag = "no-js";
  const { context, page, errors } = await open(browser, {
    javaScriptEnabled: false,
    hash: "#studio",
  });
  const html = await page.content();
  const articleCount = (html.match(/<article[^>]*data-studio-card/g) || []).length;
  const h2Count = (html.match(/<h2/g) || []).length;
  const h3Count = (html.match(/<h3/g) || []).length;
  check(articleCount === 5, `${tag}: article count ${articleCount}`);
  check(h2Count >= 1, `${tag}: h2 count ${h2Count}`);
  check(h3Count >= 5, `${tag}: h3 count ${h3Count}`);
  check(
    ["Strategy", "Design", "Development", "Motion", "Growth"].every((title) =>
      html.includes(title),
    ),
    `${tag}: card copy missing`,
  );
  check(
    html.includes("data-studio-fallback-image"),
    `${tag}: fallback markup missing`,
  );
  check(html.includes("data-studio-motion=\"off\""), `${tag}: server motion state missing`);
  await page.locator("[data-studio]").scrollIntoViewIfNeeded().catch(() => {});
  await page.waitForTimeout(700);
  await page.screenshot({ path: path.join(OUT, "no-js.png") });
  check(errors.length === 0, `${tag}: console errors ${errors.join(" | ")}`);
  results.noJs = { articleCount, h2Count, h3Count };
  await context.close();
}

async function runNoWebGL() {
  const tag = "no-webgl";
  const base = launchOptions();
  const noGl = await chromium.launch({
    ...base,
    args: [...(base.args || []), "--disable-webgl", "--disable-webgl2"],
  });
  const { context, page, errors } = await open(noGl, {
    hash: "#studio",
    settle: 1200,
  });
  await scrollToProgress(page, 1);
  const state = await read(page);
  check(state.renderer === "fallback", `${tag}: renderer ${state.renderer}`);
  check(state.paneStatus === "fallback", `${tag}: pane ${state.paneStatus}`);
  check(
    (state.fallbackBackground || "").includes("sculpture-fallback-light.webp"),
    `${tag}: fallback background ${state.fallbackBackground}`,
  );
  check(
    state.fallbackDisplay !== "none",
    `${tag}: fallback display ${state.fallbackDisplay}`,
  );
  check(
    (state.fallbackSize || "").startsWith("140%") &&
      state.fallbackPosition === "50% 48.5%",
    `${tag}: fallback scale ${state.fallbackSize} / ${state.fallbackPosition}`,
  );
  check(state.cardCount === 5, `${tag}: cards ${state.cardCount}`);
  await page.screenshot({ path: path.join(OUT, "fallback.png") });
  check(errors.length === 0, `${tag}: console errors ${errors.join(" | ")}`);
  results.noWebgl = {
    renderer: state.renderer,
    paneStatus: state.paneStatus,
    fallbackDisplay: state.fallbackDisplay,
  };
  await context.close();
  await noGl.close();
}

async function runMobile(browser) {
  const tag = "mobile";
  const { context, page, errors } = await open(browser, {
    viewport: { width: 390, height: 844 },
    hash: "#studio",
  });
  const state = await read(page);
  await checkHeaderClearance(page, tag);
  check(state.motion === "off", `${tag}: motion ${state.motion}`);
  check(state.overflowX === false, `${tag}: horizontal overflow`);
  check(state.cardCount === 5, `${tag}: cards ${state.cardCount}`);
  check(
    state.cardRects.every((box) => box.left >= 0 && box.right <= 390),
    `${tag}: card outside viewport`,
  );
  check(
    (state.pane?.width ?? 999) <= 390,
    `${tag}: sculpture width ${state.pane?.width}`,
  );
  check(
    state.cardInternals.every(
      (entry, index) =>
        entry.descBottom <= entry.cardBottom + 0.5 &&
        (state.cardDescriptions[index]?.length ?? 0) > 40,
    ),
    `${tag}: description clipped or incomplete`,
  );
  await page.screenshot({ path: path.join(OUT, "mobile-intro.png") });
  await page.evaluate(() => {
    const card = document.querySelector("[data-studio-card]");
    const top = card.getBoundingClientRect().top + window.scrollY - 80;
    const lenis = window.__heroLenis?.instance?.();
    if (lenis) lenis.scrollTo(top, { immediate: true, force: true });
    else window.scrollTo({ top, behavior: "instant" });
  });
  await page.waitForTimeout(700);
  await page.screenshot({ path: path.join(OUT, "mobile-cards.png") });
  check(errors.length === 0, `${tag}: console errors ${errors.join(" | ")}`);
  results.mobile = {
    motion: state.motion,
    paneWidth: state.pane?.width,
    overflowX: state.overflowX,
  };
  await context.close();
}

async function runTablet(browser) {
  const tag = "tablet";
  const { context, page, errors } = await open(browser, {
    viewport: { width: 834, height: 1112 },
    hash: "#studio",
  });
  const state = await read(page);
  await checkHeaderClearance(page, tag);
  check(state.motion === "off", `${tag}: motion ${state.motion}`);
  check(state.overflowX === false, `${tag}: horizontal overflow`);
  check(state.cardCount === 5, `${tag}: cards ${state.cardCount}`);
  check(
    state.cardRects.every((box) => box.left >= 0 && box.right <= 834),
    `${tag}: card outside viewport`,
  );
  // Within each tablet grid row, the divider, heading and description start
  // must share a line. The full-width final card is its own row.
  const rows = new Map();
  for (const entry of state.cardInternals) {
    const key = Math.round(entry.cardTop);
    if (!rows.has(key)) rows.set(key, []);
    rows.get(key).push(entry);
  }
  for (const row of rows.values()) {
    for (const key of ["divider", "heading", "desc"]) {
      const values = row.map((entry) => entry[key] - entry.cardTop);
      const spread = Math.max(...values) - Math.min(...values);
      check(
        spread <= 1,
        `${tag}: ${key} row spread ${spread.toFixed(2)}px`,
      );
    }
  }
  check(
    state.cardInternals.every(
      (entry, index) =>
        entry.descBottom <= entry.cardBottom + 0.5 &&
        (state.cardDescriptions[index]?.length ?? 0) > 40,
    ),
    `${tag}: description clipped or incomplete`,
  );
  await page.screenshot({ path: path.join(OUT, "tablet-intro.png") });
  check(errors.length === 0, `${tag}: console errors ${errors.join(" | ")}`);
  results.tablet = { motion: state.motion, overflowX: state.overflowX };
  await context.close();
}

async function runRoutes() {
  const browser = await chromium.launch(launchOptions());
  const page = await browser.newPage();
  for (const route of ["/dev/studio", "/dev/studio/capture"]) {
    const response = await page.request.get(new URL(route, BASE).href);
    check(response.status() === 404, `route ${route} returned ${response.status()}`);
  }
  await browser.close();
}

(async () => {
  fs.mkdirSync(OUT, { recursive: true });
  const browser = await chromium.launch(launchOptions());

  await runDesktop(browser);
  await runReduced(browser);
  await runEnlarged(browser);
  await runNoJS(browser);
  await runMobile(browser);
  await runTablet(browser);
  await browser.close();

  await runNoWebGL();
  await runRoutes();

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
