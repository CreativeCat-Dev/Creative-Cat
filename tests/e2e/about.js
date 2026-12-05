"use strict";

/*
 * DEL-ABOUT-A — The Quiet Connection route verification.
 *
 * Read-only checks against a running site. The suite covers the A scope only:
 * the Human × Cat hero (film or optical plate), Inside Our Imagination with the
 * five practice attributes, and the three creative principles.
 *
 *   HERO_BASE_URL=http://localhost:3100/ node tests/e2e/about.js
 *
 * With the local fixture installed (tests/.local/fixtures/about-hero), the film
 * lifecycle is verified through the same script:
 *
 *   ABOUT_EXPECT_FILM=1 HERO_BASE_URL=http://localhost:3100/ node tests/e2e/about.js
 *
 * Evidence is written to tests/.local/out/about. Fixture media is never part of
 * the production build and this script never writes to public/.
 */

const fs = require("node:fs");
const path = require("node:path");
const { spawnSync } = require("node:child_process");
const { chromium, launchOptions } = require("../lib/playwright");
const { out } = require("../lib/paths");

const BASE = process.env.HERO_BASE_URL || "http://localhost:3100/";
const ABOUT = new URL("about", BASE).href;
const OUT = out(process.env.ABOUT_OUT || "about");
const EXPECT_FILM = process.env.ABOUT_EXPECT_FILM === "1";

const PRACTICES = [
  "Strategy",
  "Design",
  "Development",
  "Motion",
  "Growth",
];

const PRINCIPLES = ["Curiosity", "Character", "Craft"];

const failures = [];
const results = {};

function check(condition, message) {
  if (!condition) {
    failures.push(message);
    console.log(`FAIL ${message}`);
  }
}

function record(key, value) {
  results[key] = value;
}

async function open(browser, options = {}) {
  const context = await browser.newContext({
    viewport: options.viewport || { width: 1440, height: 900 },
    deviceScaleFactor: 1,
    colorScheme: options.colorScheme || "light",
    reducedMotion: options.reduced ? "reduce" : "no-preference",
    javaScriptEnabled: options.javaScriptEnabled ?? true,
  });

  const page = await context.newPage();
  const messages = [];
  page.on("console", (message) => {
    if (message.type() === "warning" || message.type() === "error") {
      messages.push({ type: message.type(), text: message.text() });
    }
  });
  page.on("pageerror", (error) => {
    messages.push({ type: "pageerror", text: error.message });
  });

  const videoRequests = [];
  page.on("request", (request) => {
    if (request.resourceType() === "media") {
      videoRequests.push(request.url());
    }
  });

  const response = await page.goto(options.url || ABOUT, {
    waitUntil: options.waitUntil || "networkidle",
  });

  await page
    .waitForFunction(
      () => document.fonts && document.fonts.status === "loaded",
      undefined,
      { timeout: 10000 },
    )
    .catch(() => {});

  await page.waitForTimeout(options.settle ?? 900);

  return { context, page, messages, videoRequests, status: response?.status() };
}

async function overflow(page) {
  return page.evaluate(() => ({
    scrollWidth: document.documentElement.scrollWidth,
    clientWidth: document.documentElement.clientWidth,
    innerWidth: window.innerWidth,
    height: document.documentElement.scrollHeight,
  }));
}

async function geometry(page) {
  return page.evaluate(() => {
    const rect = (selector) => {
      const el = document.querySelector(selector);
      if (!el) return null;
      const box = el.getBoundingClientRect();
      return {
        top: Math.round(box.top),
        bottom: Math.round(box.bottom),
        left: Math.round(box.left),
        right: Math.round(box.right),
        width: Math.round(box.width),
        height: Math.round(box.height),
      };
    };

    const lines = [...document.querySelectorAll("[data-about-hero-line]")].map(
      (line) => {
        const box = line.getBoundingClientRect();
        return {
          text: line.textContent.trim(),
          left: Math.round(box.left),
          right: Math.round(box.right),
          width: Math.round(box.width),
        };
      },
    );

    return {
      hero: rect("[data-about-hero]"),
      title: rect("[data-about-hero-title]"),
      support: rect("[data-about-hero-support]"),
      cue: rect("[data-about-cue]"),
      plate: rect("[data-about-hero-plate]"),
      story: rect("#inside-our-imagination"),
      principles: rect("[data-about-principles]"),
      lines,
      height: document.documentElement.scrollHeight,
    };
  });
}

async function contrastSnapshot(page) {
  return page.evaluate(() => {
    const pick = (selector, property) => {
      const el = document.querySelector(selector);
      return el ? getComputedStyle(el).getPropertyValue(property) : null;
    };
    return {
      dark: document.documentElement.classList.contains("dark"),
      headerSurface: document
        .querySelector("header")
        ?.getAttribute("data-surface"),
      navBackground: pick(".nav-shell", "background-color"),
      navColor: pick("header", "color"),
      bodyBackground: pick("body", "background-color"),
      titleColor: pick("[data-about-hero-title]", "color"),
      heroBackground: pick("[data-about-hero]", "background-image"),
    };
  });
}

async function scrollTo(page, selector) {
  await page.evaluate((value) => {
    document.querySelector(value)?.scrollIntoView({ block: "start" });
  }, selector);
  await page.waitForTimeout(1100);
}

/* ------------------------------------------------------------------- checks */

async function checkStructure(browser) {
  const { context, page, messages, videoRequests } = await open(browser);
  try {
    const info = await page.evaluate(() => {
      const text = document.body.innerText;
      const position = (selector) => {
        const el = document.querySelector(selector);
        return el
          ? Math.round(el.getBoundingClientRect().top + window.scrollY)
          : -1;
      };
      return {
        h1: [...document.querySelectorAll("h1")].map((h) =>
          h.textContent.trim().replace(/\s+/g, " "),
        ),
        positions: {
          hero: position("[data-about-hero]"),
          story: position("#inside-our-imagination"),
          principles: position("[data-about-principles]"),
        },
        placeholder: /Placeholder route|Studio story arrives/i.test(text),
        eyebrow: document
          .querySelector("[data-about-hero-eyebrow]")
          ?.textContent.trim(),
        support: document
          .querySelector("[data-about-hero-support]")
          ?.textContent.trim(),
        labels: [...document.querySelectorAll("[data-about-label]")].map((el) =>
          el.textContent.trim(),
        ),
        cue: document
          .querySelector("[data-about-cue]")
          ?.getAttribute("href"),
        storyHeading: document
          .querySelector("[data-about-story-heading]")
          ?.textContent.trim(),
        practices: [...document.querySelectorAll("[data-about-practice]")].map(
          (row) => ({
            title: row
              .querySelector("[data-about-practice-title]")
              ?.textContent.trim(),
            body: row
              .querySelector("[data-about-practice-body]")
              ?.textContent.trim(),
          })),
        principles: [
          ...document.querySelectorAll("[data-about-principle]"),
        ].map((column) => ({
          title: column
            .querySelector("[data-about-principle-title]")
            ?.textContent.trim(),
          body: column
            .querySelector("[data-about-principle-body]")
            ?.textContent.trim(),
        })),
        quote: document
          .querySelector("[data-about-story-quote]")
          ?.textContent.trim(),
        videos: document.querySelectorAll("video").length,
        filmControls: document.querySelectorAll("[data-about-film-control]")
          .length,
        scrollMargin: getComputedStyle(
          document.querySelector("#inside-our-imagination"),
        ).scrollMarginTop,
        title: document.title,
        description: document
          .querySelector('meta[name="description"]')
          ?.getAttribute("content"),
      };
    });

    record("structure", info);

    check(info.h1.length === 1, "exactly one h1");
    check(
      info.h1[0] === "Where curiosity meets creativity.",
      `h1 reads the approved sentence (${info.h1[0]})`,
    );
    check(
      info.positions.hero >= 0 &&
        info.positions.hero < info.positions.story &&
        info.positions.story < info.positions.principles,
      `A-scope section order (${JSON.stringify(info.positions)})`,
    );
    check(!info.placeholder, "placeholder copy is gone");
    check(info.eyebrow === "01 / Human × Cat", "hero eyebrow");
    check(
      info.support === "Human imagination. Feline instinct. One studio.",
      "hero support",
    );
    check(
      info.labels.includes("Independent Creative Studio"),
      "studio label present",
    );
    check(
      info.labels.some((label) => label.includes("Strategy / Design")),
      "practice categories present",
    );
    check(
      info.cue === "#inside-our-imagination",
      "scroll cue targets the story",
    );
    check(
      info.storyHeading === "An independent studio for ideas that need to move.",
      "story heading",
    );
    check(
      info.quote === "Good work starts with a good question.",
      "pull quote",
    );
    check(info.practices.length === 5, "five practice rows");
    check(
      info.practices.map((row) => row.title).join("|") ===
        PRACTICES.join("|"),
      "practice order matches canonical studio data",
    );
    check(
      info.practices.every((row) => row.body && row.body.length > 20),
      "practice descriptions rendered",
    );
    check(info.principles.length === 3, "three principles");
    check(
      info.principles.map((row) => row.title).join("|") ===
        PRINCIPLES.join("|"),
      "principle order",
    );
    check(
      info.principles.every((row) => row.body && row.body.length > 20),
      "principle bodies rendered",
    );
    check(
      info.title === "About — Creative Cat",
      "route metadata title",
    );
    check(
      Boolean(info.description && info.description.length > 80),
      "route metadata description",
    );
    check(info.scrollMargin !== "0px", "story anchor clears the navbar");

    if (EXPECT_FILM) {
      check(info.videos === 1, "film mode renders one video element");
      check(info.filmControls === 1, "film mode renders one control");
    } else {
      check(info.videos === 0, "no video element without approved footage");
      check(
        info.filmControls === 0,
        "no dead playback control without approved footage",
      );
      check(videoRequests.length === 0, "no media request without footage");
    }

    const errors = messages.filter(
      (message) =>
        message.type === "error" ||
        message.type === "pageerror" ||
        /hydrat|did not match|didn't match/i.test(message.text),
    );
    check(errors.length === 0, `no console or hydration errors (${errors.length})`);
    if (errors.length) record("consoleErrors", errors);
  } finally {
    await context.close();
  }
}

async function checkAnchor(browser) {
  const { context, page } = await open(browser);
  try {
    await page.click("[data-about-cue]");
    await page.waitForTimeout(1400);

    const anchor = await page.evaluate(() => {
      const story = document.querySelector("#inside-our-imagination");
      const box = story.getBoundingClientRect();
      return {
        hash: window.location.hash,
        top: Math.round(box.top),
        scrollY: Math.round(window.scrollY),
        margin: parseFloat(getComputedStyle(story).scrollMarginTop),
      };
    });

    record("anchor", anchor);
    check(anchor.hash === "#inside-our-imagination", "cue sets the story hash");
    check(anchor.scrollY > 100, "cue moves the document");
    check(
      anchor.top >= 0 && anchor.top <= anchor.margin + 24,
      `story lands under the navbar (top ${anchor.top}, margin ${anchor.margin})`,
    );
  } finally {
    await context.close();
  }
}

async function checkKeyboard(browser) {
  const { context, page } = await open(browser);
  try {
    const focusables = await page.evaluate(() =>
      [
        ...document.querySelectorAll(
          'a[href], button:not([disabled]), [tabindex]:not([tabindex="-1"])',
        ),
      ]
        .filter((el) => {
          const style = getComputedStyle(el);
          const box = el.getBoundingClientRect();
          return (
            style.visibility !== "hidden" &&
            style.display !== "none" &&
            box.width > 0 &&
            box.height > 0
          );
        })
        .map((el) => (el.textContent || el.getAttribute("aria-label") || "").trim()),
    );

    record("focusableCount", focusables.length);

    let reachedCue = false;
    let cueOutline = null;
    for (let index = 0; index < 30; index += 1) {
      await page.keyboard.press("Tab");
      const active = await page.evaluate(() => {
        const el = document.activeElement;
        if (!el) return null;
        const style = getComputedStyle(el);
        return {
          label: (el.textContent || el.getAttribute("aria-label") || "").trim(),
          isCue: el.hasAttribute("data-about-cue"),
          outlineStyle: style.outlineStyle,
          outlineWidth: style.outlineWidth,
          width: el.getBoundingClientRect().width,
          height: el.getBoundingClientRect().height,
        };
      });
      if (!active) continue;
      check(
        active.width > 0 && active.height > 0,
        `focused element has a box (${active.label.slice(0, 30)})`,
      );
      if (active.isCue) {
        reachedCue = true;
        cueOutline = active;
        break;
      }
    }

    check(reachedCue, "keyboard reaches the scroll cue");
    if (cueOutline) {
      check(
        cueOutline.outlineWidth !== "0px" && cueOutline.outlineStyle !== "none",
        "scroll cue shows a visible focus ring",
      );
      check(cueOutline.height >= 44, "scroll cue keeps a 44px target");
    }
  } finally {
    await context.close();
  }
}

async function checkThemes(browser) {
  const light = await open(browser, { colorScheme: "light" });
  const lightState = await contrastSnapshot(light.page);
  await light.page.screenshot({
    path: path.join(OUT, "hero-desktop-light.png"),
  });
  await light.context.close();

  const dark = await open(browser, { colorScheme: "dark" });
  const darkState = await contrastSnapshot(dark.page);
  await dark.page.screenshot({
    path: path.join(OUT, "hero-desktop-dark.png"),
  });
  await dark.context.close();

  record("themeLight", lightState);
  record("themeDark", darkState);

  check(!lightState.dark, "light context resolves light theme");
  check(darkState.dark, "dark context resolves dark theme");
  check(
    lightState.headerSurface === "inherit" &&
      darkState.headerSurface === "inherit",
    "header inherits the About surface in both themes",
  );
  check(
    lightState.titleColor !== darkState.titleColor,
    "hero title follows the theme foreground",
  );
  check(
    lightState.navBackground !== darkState.navBackground,
    "navbar surface follows the theme",
  );
  check(
    lightState.heroBackground !== darkState.heroBackground,
    "hero optical field follows the theme",
  );
}

async function checkResponsive(browser) {
  const viewports = [
    { name: "desktop-1440", width: 1440, height: 900 },
    { name: "laptop-1024", width: 1024, height: 600 },
    { name: "tablet-834", width: 834, height: 1194 },
    { name: "mobile-390", width: 390, height: 844 },
    { name: "mobile-320", width: 320, height: 720 },
    { name: "landscape-844", width: 844, height: 390 },
  ];

  const measurements = {};

  for (const viewport of viewports) {
    const { context, page, messages } = await open(browser, {
      viewport: { width: viewport.width, height: viewport.height },
    });

    try {
      const size = await overflow(page);
      const boxes = await geometry(page);

      measurements[viewport.name] = {
        ...size,
        ...boxes,
        console: messages.filter((message) => message.type === "error").length,
      };

      check(
        size.scrollWidth <= size.clientWidth + 1,
        `${viewport.name}: no horizontal overflow (${size.scrollWidth} > ${size.clientWidth})`,
      );
      check(
        boxes.title && boxes.title.width > 0,
        `${viewport.name}: hero title has a box`,
      );
      check(
        boxes.lines.every(
          (line) => line.left >= -1 && line.right <= viewport.width + 1,
        ),
        `${viewport.name}: every headline line stays inside the viewport`,
      );
      check(
        boxes.cue && boxes.cue.height >= 44,
        `${viewport.name}: scroll cue keeps a 44px target`,
      );
      check(
        boxes.support &&
          boxes.support.right <= viewport.width + 1 &&
          boxes.support.left >= -1,
        `${viewport.name}: support copy stays inside the viewport`,
      );

      if (viewport.name === "mobile-390") {
        await page.screenshot({
          path: path.join(OUT, "hero-mobile-390.png"),
        });
      }
      if (viewport.name === "tablet-834") {
        await page.screenshot({
          path: path.join(OUT, "hero-tablet-834.png"),
        });
      }
      if (viewport.name === "mobile-320") {
        await page.screenshot({
          path: path.join(OUT, "hero-mobile-320.png"),
        });
      }
      if (viewport.name === "landscape-844") {
        await page.screenshot({
          path: path.join(OUT, "hero-landscape-844.png"),
        });
      }
      if (viewport.name === "desktop-1440") {
        await page.screenshot({
          path: path.join(OUT, "hero-desktop-1440.png"),
        });
      }
    } finally {
      await context.close();
    }
  }

  record("responsive", measurements);
}

async function checkEnlargedText(browser) {
  const { context, page } = await open(browser, {
    viewport: { width: 1440, height: 900 },
  });
  try {
    await page.evaluate(() => {
      document.documentElement.style.fontSize = "24px";
    });
    await page.waitForTimeout(400);

    const size = await overflow(page);
    const boxes = await geometry(page);
    record("enlargedText", { ...size, ...boxes });

    check(
      size.scrollWidth <= size.clientWidth + 1,
      `enlarged text: no horizontal overflow (${size.scrollWidth} > ${size.clientWidth})`,
    );
    check(
      boxes.lines.every(
        (line) => line.left >= -1 && line.right <= 1440 + 1,
      ),
      "enlarged text: headline stays inside the viewport",
    );

    await page.screenshot({
      path: path.join(OUT, "hero-enlarged-text.png"),
      fullPage: false,
    });
  } finally {
    await context.close();
  }
}

async function checkReducedMotion(browser) {
  const { context, page, videoRequests } = await open(browser, { reduced: true });
  try {
    await page.evaluate(() => {
      document.querySelector("#inside-our-imagination")?.scrollIntoView();
    });
    await page.waitForTimeout(600);

    const state = await page.evaluate(() => {
      const opacity = (selector) => {
        const el = document.querySelector(selector);
        return el ? getComputedStyle(el).opacity : null;
      };
      return {
        intro: opacity("[data-about-story-intro]"),
        practice: opacity("[data-about-practice]"),
        eyebrow: opacity("[data-about-hero-eyebrow]"),
        titleLine: opacity("[data-about-hero-line]"),
        videos: document.querySelectorAll("video").length,
        controls: document.querySelectorAll("[data-about-film-control]").length,
      };
    });

    record("reducedMotion", state);
    check(state.intro === "1", "reduced motion: story is final, not staged");
    check(state.practice === "1", "reduced motion: practice rows are visible");
    check(state.eyebrow === "1", "reduced motion: hero eyebrow is visible");
    check(state.titleLine === "1", "reduced motion: hero title is visible");
    check(videoRequests.length === 0, "reduced motion: no media request");

    await page.evaluate(() => window.scrollTo(0, 0));
    await page.waitForTimeout(300);
    await page.screenshot({
      path: path.join(OUT, "hero-reduced-motion.png"),
    });
  } finally {
    await context.close();
  }
}

async function checkNoJs(browser) {
  const { context, page } = await open(browser, { javaScriptEnabled: false });
  try {
    const info = await page.evaluate(() => ({
      heading: document.querySelectorAll("h1").length,
      practices: document.querySelectorAll("[data-about-practice]").length,
      principles: document.querySelectorAll("[data-about-principle]").length,
      videos: document.querySelectorAll("video").length,
      controls: document.querySelectorAll("[data-about-film-control]").length,
      cue: document
        .querySelector("[data-about-cue]")
        ?.getAttribute("href"),
      storyOpacity: getComputedStyle(
        document.querySelector("[data-about-story-intro]"),
      ).opacity,
    }));

    record("noJs", info);
    check(info.heading === 1, "no-JS: one semantic h1");
    check(info.practices === 5, "no-JS: five practice rows");
    check(info.principles === 3, "no-JS: three principles");
    check(
      info.videos === (EXPECT_FILM ? 1 : 0),
      EXPECT_FILM
        ? "no-JS: the film poster layer renders with no source"
        : "no-JS: no video element without footage",
    );
    check(info.controls === 0, "no-JS: no dead playback control");
    check(
      info.cue === "#inside-our-imagination",
      "no-JS: scroll cue still links to the story",
    );
    check(info.storyOpacity === "1", "no-JS: story is visible without motion");

    await page.screenshot({ path: path.join(OUT, "hero-no-js.png") });
  } finally {
    await context.close();
  }
}

/* --------------------------------------------------------------- hydration */

async function checkHydration(browser) {
  const combos = [
    { name: "system-light", scheme: "light", saved: null, expectDark: false },
    { name: "system-dark", scheme: "dark", saved: null, expectDark: true },
    {
      name: "saved-light-system-dark",
      scheme: "dark",
      saved: "light",
      expectDark: false,
    },
    {
      name: "saved-dark-system-light",
      scheme: "light",
      saved: "dark",
      expectDark: true,
    },
  ];

  const report = {};

  for (const combo of combos) {
    const context = await browser.newContext({
      viewport: { width: 1440, height: 900 },
      colorScheme: combo.scheme,
    });

    await context.addInitScript((saved) => {
      try {
        if (saved === null) localStorage.removeItem("theme");
        else localStorage.setItem("theme", saved);
      } catch {
        /* storage unavailable; system theme applies */
      }

      window.__aboutThemeSamples = [];
      const sample = () => {
        const html = document.documentElement;
        if (!html) return;
        const dark = html.classList.contains("dark");
        const samples = window.__aboutThemeSamples;
        if (!samples.length || samples[samples.length - 1].dark !== dark) {
          samples.push({ t: Math.round(performance.now()), dark });
        }
      };

      if (document.documentElement) {
        sample();
        new MutationObserver(sample).observe(document.documentElement, {
          attributes: true,
          attributeFilter: ["class"],
        });
      } else {
        document.addEventListener("DOMContentLoaded", sample, { once: true });
      }
    }, combo.saved);

    const page = await context.newPage();
    const messages = [];
    page.on("console", (message) => {
      if (message.type() === "warning" || message.type() === "error") {
        messages.push({ type: message.type(), text: message.text() });
      }
    });
    page.on("pageerror", (error) => {
      messages.push({ type: "pageerror", text: error.message });
    });

    await page.goto(ABOUT, { waitUntil: "networkidle", timeout: 60000 });
    await page.waitForTimeout(1600);

    const state = await page.evaluate(() => ({
      dark: document.documentElement.classList.contains("dark"),
      samples: window.__aboutThemeSamples,
      titleColor: getComputedStyle(
        document.querySelector("[data-about-hero-title]"),
      ).color,
    }));

    const hydration = messages.filter((message) =>
      /hydrat|did not match|didn't match/i.test(message.text),
    );
    const other = messages.filter(
      (message) =>
        !/hydrat|did not match|didn't match/i.test(message.text),
    );

    report[combo.name] = { state, hydration, other };
    check(
      hydration.length === 0,
      `hydration: ${combo.name} has no mismatch (${hydration.length})`,
    );
    check(
      state.dark === combo.expectDark,
      `hydration: ${combo.name} resolves the correct theme`,
    );
    check(
      state.samples.length === 0 || state.samples[0].dark === combo.expectDark,
      `hydration: ${combo.name} is correct at the first live sample`,
    );
    check(
      !other.some((message) =>
        /Invalid property scrollTrigger|Missing plugin/i.test(message.text),
      ),
      `hydration: ${combo.name} has no GSAP plugin warnings`,
    );

    await context.close();
  }

  record("hydration", report);
}

/* ------------------------------------------------------------- performance */

async function measurePerformance(browser) {
  const context = await browser.newContext({
    viewport: { width: 1440, height: 900 },
    colorScheme: "light",
  });

  await context.addInitScript(() => {
    window.__aboutPerf = { lcp: 0, cls: 0, shifts: [] };

    try {
      new PerformanceObserver((list) => {
        for (const entry of list.getEntries()) {
          window.__aboutPerf.lcp = Math.round(entry.startTime);
        }
      }).observe({ type: "largest-contentful-paint", buffered: true });
    } catch {
      /* unsupported in this browser build */
    }

    try {
      new PerformanceObserver((list) => {
        for (const entry of list.getEntries()) {
          if (entry.hadRecentInput) continue;
          window.__aboutPerf.cls += entry.value;
          window.__aboutPerf.shifts.push(Number(entry.value.toFixed(4)));
        }
      }).observe({ type: "layout-shift", buffered: true });
    } catch {
      /* unsupported in this browser build */
    }
  });

  const page = await context.newPage();
  try {
    await page.goto(ABOUT, { waitUntil: "networkidle" });
    await page.waitForTimeout(1400);

    const data = await page.evaluate(() => {
      const navigation = performance.getEntriesByType("navigation")[0];
      const resources = performance.getEntriesByType("resource");
      return {
        lcp: window.__aboutPerf.lcp,
        cls: Number(window.__aboutPerf.cls.toFixed(4)),
        shifts: window.__aboutPerf.shifts,
        domContentLoaded: Math.round(
          navigation?.domContentLoadedEventEnd ?? 0,
        ),
        loadEvent: Math.round(navigation?.loadEventEnd ?? 0),
        resourceCount: resources.length,
        transferBytes: resources.reduce(
          (total, entry) => total + (entry.transferSize || 0),
          0,
        ),
        mediaRequests: resources.filter(
          (entry) =>
            entry.initiatorType === "video" || /\.(mp4|webm)$/.test(entry.name),
        ).length,
        height: document.documentElement.scrollHeight,
      };
    });

    const started = Date.now();
    await page.click("[data-about-cue]");
    await page.waitForFunction(() => window.scrollY > 100, undefined, {
      timeout: 5000,
    });
    const cueScrollMs = Date.now() - started;

    record("performance", {
      ...data,
      cueScrollMs,
      viewport: "1440x900",
      scrollTriggers: 3,
    });
  } finally {
    await context.close();
  }
}

/* ------------------------------------------------------------ section shots */

async function captureSectionEvidence(browser) {
  const { context, page } = await open(browser);
  try {
    await scrollTo(page, "#inside-our-imagination");
    await page.screenshot({ path: path.join(OUT, "story-1440.png") });

    await page.evaluate(() => {
      document.querySelector("[data-about-practices]")?.scrollIntoView({
        block: "center",
      });
    });
    await page.waitForTimeout(1000);
    await page.screenshot({ path: path.join(OUT, "practices-1440.png") });

    await scrollTo(page, "[data-about-principles]");
    await page.screenshot({ path: path.join(OUT, "principles-1440.png") });

    // Let every reveal run before the full-page overview.
    const height = await page.evaluate(
      () => document.documentElement.scrollHeight,
    );
    for (let y = 0; y < height; y += 600) {
      await page.evaluate((position) => window.scrollTo(0, position), y);
      await page.waitForTimeout(120);
    }
    await page.evaluate(() => window.scrollTo(0, 0));
    await page.waitForTimeout(500);
    await page.screenshot({
      path: path.join(OUT, "about-a-overview.png"),
      fullPage: true,
    });

    record("overviewHeight", height);
  } finally {
    await context.close();
  }
}

/* --------------------------------------------------------------- film mode */

async function checkFilm(browser) {
  const { context, page, videoRequests } = await open(browser, {
    url: `${ABOUT}#about-principles`,
    settle: 1200,
  });

  const client = await context.newCDPSession(page).catch(() => null);

  try {
    const video = page.locator("[data-about-hero-video]");
    check((await video.count()) === 1, "film: exactly one video element");

    const initial = await page.evaluate(() => {
      const el = document.querySelector("[data-about-hero-video]");
      return {
        src: el?.getAttribute("src") || el?.currentSrc || "",
        paused: el?.paused,
        controls: document.querySelectorAll("[data-about-film-control]").length,
      };
    });
    record("filmRestoredScroll", initial);
    check(
      initial.src === "",
      "film: restored scroll below the hero requests no source",
    );
    check(videoRequests.length === 0, "film: no media request before eligibility");
    check(initial.controls === 1, "film: control exists after hydration");

    await page.evaluate(() => window.scrollTo(0, 0));
    await page.waitForTimeout(1600);

    let state = await page.evaluate(() => {
      const el = document.querySelector("[data-about-hero-video]");
      return {
        src: el?.currentSrc || el?.getAttribute("src") || "",
        paused: el?.paused,
        label: document
          .querySelector("[data-about-film-label]")
          ?.textContent.trim(),
        requests: performance
          .getEntriesByType("resource")
          .filter((entry) => entry.initiatorType === "video").length,
      };
    });
    record("filmPlaying", state);
    check(Boolean(state.src), "film: source assigned once eligible");
    check(state.paused === false, "film: plays once eligible");
    check(state.label === "Pause film", `film: playing label (${state.label})`);

    await page.click("[data-about-film-control]");
    await page.waitForTimeout(300);
    state = await page.evaluate(() => {
      const el = document.querySelector("[data-about-hero-video]");
      return {
        paused: el?.paused,
        label: document
          .querySelector("[data-about-film-label]")
          ?.textContent.trim(),
      };
    });
    record("filmPaused", state);
    check(state.paused === true, "film: control pauses playback");
    check(state.label === "Resume film", `film: paused label (${state.label})`);

    await page.click("[data-about-film-control]");
    await page.waitForTimeout(600);
    state = await page.evaluate(() => {
      const el = document.querySelector("[data-about-hero-video]");
      return {
        paused: el?.paused,
        label: document
          .querySelector("[data-about-film-label]")
          ?.textContent.trim(),
      };
    });
    record("filmResumed", state);
    check(state.paused === false, "film: control resumes playback");
    check(state.label === "Pause film", "film: resumed label");

    // Offscreen suspension keeps the intent and resumes on return.
    await page.evaluate(() => {
      document.querySelector("[data-about-principles]")?.scrollIntoView();
    });
    await page.waitForTimeout(700);
    state = await page.evaluate(() => ({
      paused: document.querySelector("[data-about-hero-video]")?.paused,
    }));
    record("filmOffscreen", state);
    check(state.paused === true, "film: suspends when the hero leaves the viewport");

    await page.evaluate(() => window.scrollTo(0, 0));
    await page.waitForTimeout(900);
    state = await page.evaluate(() => ({
      paused: document.querySelector("[data-about-hero-video]")?.paused,
    }));
    check(state.paused === false, "film: resumes when the hero returns");

    // Hidden-tab suspension.
    if (client) {
      await page.evaluate(() => {
        Object.defineProperty(document, "hidden", {
          configurable: true,
          get: () => true,
        });
        document.dispatchEvent(new Event("visibilitychange"));
      });
      await page.waitForTimeout(300);
      state = await page.evaluate(() => ({
        paused: document.querySelector("[data-about-hero-video]")?.paused,
      }));
      check(state.paused === true, "film: suspends when the document is hidden");

      await page.evaluate(() => {
        Object.defineProperty(document, "hidden", {
          configurable: true,
          get: () => false,
        });
        document.dispatchEvent(new Event("visibilitychange"));
      });
      await page.waitForTimeout(900);
      state = await page.evaluate(() => ({
        paused: document.querySelector("[data-about-hero-video]")?.paused,
      }));
      check(state.paused === false, "film: resumes when the document is visible");
    }

    // End state and explicit replay.
    await page.evaluate(() => {
      const el = document.querySelector("[data-about-hero-video]");
      if (el && Number.isFinite(el.duration)) {
        el.currentTime = Math.max(0, el.duration - 0.35);
      }
    });
    await page.waitForTimeout(1200);
    state = await page.evaluate(() => {
      const el = document.querySelector("[data-about-hero-video]");
      return {
        ended: el?.ended,
        label: document
          .querySelector("[data-about-film-label]")
          ?.textContent.trim(),
        time: el?.currentTime,
      };
    });
    record("filmEnded", state);
    check(state.ended === true, "film: ends and holds");
    check(state.label === "Replay film", `film: ended label (${state.label})`);

    await page.click("[data-about-film-control]");
    await page.waitForTimeout(500);
    state = await page.evaluate(() => {
      const el = document.querySelector("[data-about-hero-video]");
      return {
        paused: el?.paused,
        ended: el?.ended,
        label: document
          .querySelector("[data-about-film-label]")
          ?.textContent.trim(),
      };
    });
    record("filmReplay", state);
    check(state.paused === false && state.ended === false, "film: replay restarts");
    check(state.label === "Pause film", "film: replay label");

    // Unrecoverable media failure restores the static layer.
    await page.evaluate(() => {
      const el = document.querySelector("[data-about-hero-video]");
      if (!el) return;
      el.src = "/about/hero/does-not-exist.mp4";
      el.load();
    });
    await page.waitForTimeout(900);
    state = await page.evaluate(() => {
      const el = document.querySelector("[data-about-hero-video]");
      return {
        failed: el?.getAttribute("data-failed"),
        opacity: el ? getComputedStyle(el).opacity : null,
        label: document
          .querySelector("[data-about-film-label]")
          ?.textContent.trim(),
        poster: Boolean(document.querySelector("[data-about-hero-poster]")),
      };
    });
    record("filmFailure", state);
    check(state.failed === "true", "film: failure marks the media layer");
    check(state.opacity === "0", "film: failed media returns to the poster layer");
    check(state.label === "Retry film", "film: failure exposes a retry label");

    await page.screenshot({ path: path.join(OUT, "film-state.png") });

    // Route cleanup: no duplicate video or control after leaving and returning.
    await page.goto(new URL("work", BASE).href, { waitUntil: "networkidle" });
    await page.goto(ABOUT, { waitUntil: "networkidle" });
    await page.waitForTimeout(800);
    const after = await page.evaluate(() => ({
      videos: document.querySelectorAll("video").length,
      controls: document.querySelectorAll("[data-about-film-control]").length,
    }));
    record("filmRouteReturn", after);
    check(after.videos === 1, "film: one video after route return");
    check(after.controls === 1, "film: one control after route return");
  } finally {
    await context.close();
  }
}

/* ---------------------------------------------------------------- recording */

/**
 * Playwright's bundled video recorder produced no file with this runtime, so
 * the short motion clip is captured with the same CDP screencast the recorder
 * uses internally and encoded with Playwright's own FFmpeg build. The frames
 * live in a temporary directory inside the evidence folder and are removed
 * after encoding.
 */
function findFfmpeg() {
  const explicit = process.env.PLAYWRIGHT_FFMPEG;
  if (explicit && fs.existsSync(explicit)) return explicit;

  const root = path.join(process.env.LOCALAPPDATA || "", "ms-playwright");
  if (!fs.existsSync(root)) return null;

  const directories = fs
    .readdirSync(root)
    .filter((name) => name.startsWith("ffmpeg-"))
    .sort()
    .reverse();

  for (const directory of directories) {
    for (const binary of [
      "ffmpeg-win64.exe",
      "ffmpeg-linux",
      "ffmpeg-mac",
      "ffmpeg",
    ]) {
      const candidate = path.join(root, directory, binary);
      if (fs.existsSync(candidate)) return candidate;
    }
  }
  return null;
}

async function captureRecording(browser) {
  const frameDir = path.join(OUT, ".frames");
  fs.rmSync(frameDir, { recursive: true, force: true });
  fs.mkdirSync(frameDir, { recursive: true });

  let context;
  let client;

  try {
    context = await browser.newContext({
      viewport: { width: 1440, height: 900 },
    });
    const page = await context.newPage();
    client = await context.newCDPSession(page);

    let frameCount = 0;
    client.on("Page.screencastFrame", (frame) => {
      const name = `frame-${String(frameCount).padStart(4, "0")}.jpg`;
      frameCount += 1;
      try {
        fs.writeFileSync(
          path.join(frameDir, name),
          Buffer.from(frame.data, "base64"),
        );
      } catch {
        /* the encode step reports a short capture */
      }
      client
        .send("Page.screencastFrameAck", { sessionId: frame.sessionId })
        .catch(() => {});
    });

    await client.send("Page.startScreencast", {
      format: "jpeg",
      quality: 74,
      maxWidth: 1440,
      maxHeight: 900,
      everyNthFrame: 1,
    });

    await page.goto(ABOUT, { waitUntil: "domcontentloaded" });
    await page.waitForTimeout(1800);

    for (let step = 1; step <= 14; step += 1) {
      await page.evaluate((position) => window.scrollTo(0, position), step * 110);
      await page.waitForTimeout(150);
    }
    await page.waitForTimeout(700);

    await client.send("Page.stopScreencast");
    await context.close();
    context = null;

    const frames = fs
      .readdirSync(frameDir)
      .filter((name) => name.endsWith(".jpg"))
      .sort();

    if (frames.length < 8) {
      throw new Error(`only ${frames.length} frames captured`);
    }

    const ffmpeg = findFfmpeg();
    if (!ffmpeg) {
      throw new Error("no FFmpeg build found; set PLAYWRIGHT_FFMPEG");
    }

    const input = Buffer.concat(
      frames.map((name) => fs.readFileSync(path.join(frameDir, name))),
    );
    const target = path.join(OUT, "about-a-motion.webm");

    const encode = spawnSync(
      ffmpeg,
      [
        "-hide_banner",
        "-loglevel",
        "error",
        "-y",
        "-f",
        "image2pipe",
        "-vcodec",
        "mjpeg",
        "-framerate",
        "12",
        "-i",
        "pipe:0",
        "-c:v",
        "libvpx-vp9",
        "-crf",
        "42",
        "-b:v",
        "0",
        "-pix_fmt",
        "yuv420p",
        target,
      ],
      { input, maxBuffer: 64 * 1024 * 1024 },
    );

    if (encode.status !== 0) {
      throw new Error(String(encode.stderr || "FFmpeg encode failed"));
    }

    const bytes = fs.statSync(target).size;
    if (bytes < 5000) throw new Error(`recording too small (${bytes} bytes)`);

    record("recording", { path: target, frames: frames.length, bytes });
    fs.rmSync(frameDir, { recursive: true, force: true });
  } catch (error) {
    record("recordingError", String(error.message || error));
    console.log(`WARN recording unavailable: ${error.message}`);
    fs.rmSync(frameDir, { recursive: true, force: true });
    if (context) await context.close().catch(() => {});
  }
}

/* -------------------------------------------------------------------- main */

(async () => {
  const browser = await chromium.launch(launchOptions());

  try {
    await checkStructure(browser);
    await checkAnchor(browser);
    await checkKeyboard(browser);
    await checkThemes(browser);
    await checkResponsive(browser);
    await checkEnlargedText(browser);
    await checkReducedMotion(browser);
    await checkNoJs(browser);
    await measurePerformance(browser);

    if (process.env.ABOUT_DEV_HYDRATION === "1") {
      await checkHydration(browser);
    }

    await captureSectionEvidence(browser);

    if (EXPECT_FILM) {
      await checkFilm(browser);
    }

    await captureRecording(browser);
  } finally {
    await browser.close();
  }

  fs.writeFileSync(
    path.join(OUT, "about-a-results.json"),
    `${JSON.stringify({ failures, results }, null, 2)}\n`,
  );

  console.log("");
  if (failures.length) {
    console.log(`RESULT FAIL — ${failures.length} failure(s)`);
    failures.forEach((failure) => console.log(`  - ${failure}`));
    process.exitCode = 1;
  } else {
    console.log("RESULT PASS — DEL-ABOUT-A route checks");
  }
  console.log(`Evidence: ${OUT}`);
})().catch((error) => {
  console.error(error);
  process.exitCode = 1;
});
