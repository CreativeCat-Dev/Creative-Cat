"use strict";

/*
 * DEL-HOME-FINAL-B — homepage accessibility and hydration correction checks.
 *
 * Read-only checks against a running site. Covers the three corrected systems
 * only:
 *
 *   1. Digital Capabilities: heading and all six service controls are in the
 *      accessibility tree and the Tab order before the scroll entrance; focus
 *      completes the entrance; flip faces add no focus targets.
 *   2. Studio: the heading resolves to "We are Creative Cat" and all five card
 *      descriptions are available before the reveal; card pointer interaction
 *      stays with the sculpture while the cards are transparent.
 *   3. Studio theme hydration: no server/client attribute mismatch for system
 *      light/dark and saved light/dark; the resolved theme is correct after
 *      mount; live switching recolours the existing renderer.
 *
 * It also captures the focused visual evidence under tests/.local/out/home-final.
 *
 * Usage:
 *   HERO_BASE_URL=http://localhost:3000/ node tests/e2e/home-final-a11y.js
 *
 * Development runs assert the hydration-warning absence. Production runs keep
 * the same assertions; React only logs the diagnostic in development.
 */

const fs = require("node:fs");
const path = require("node:path");
const { chromium, launchOptions } = require("../lib/playwright");
const { out } = require("../lib/paths");

const BASE = process.env.HERO_BASE_URL || "http://localhost:3000/";
const OUT = out(process.env.HOME_FINAL_OUT || "home-final");

const SERVICE_LINKS = [
  ["Brand Design", "/services/brand-design"],
  ["Digital Marketing", "/services/digital-marketing"],
  ["Web & App Development", "/services/web-app-development"],
  ["SaaS Design", "/services/saas-design"],
  ["Video & Motion", "/services/video-motion"],
  ["UI/UX Design", "/services/ui-ux-design"],
];

const failures = [];
const results = {};

function check(condition, message) {
  if (!condition) {
    failures.push(message);
    console.log(`FAIL ${message}`);
  }
}

/**
 * Records the theme attribute and pane status transitions from the first
 * document parse. The first "live" pane status is when the canvas becomes
 * visible; if the resolved theme arrives after that point a dark visitor could
 * have seen a light first frame.
 */
const THEME_JOURNEY = () => {
  const state = { events: [] };
  window.__themeJourney = state;
  let lastTheme;
  let lastStatus;

  const sample = () => {
    const sculpture = document.querySelector("[data-studio-sculpture]");
    const pane = document.querySelector("[data-sculpture-pane]");
    const theme = sculpture?.getAttribute("data-theme") ?? null;
    const status = pane?.getAttribute("data-pane-status") ?? null;
    const dark = document.documentElement.classList.contains("dark");
    const time = Math.round(performance.now());
    if (lastTheme !== theme) {
      lastTheme = theme;
      state.events.push({ t: time, kind: "theme", value: theme, dark });
    }
    if (lastStatus !== status) {
      lastStatus = status;
      state.events.push({ t: time, kind: "status", value: status, dark });
    }
  };

  const start = () => {
    sample();
    new MutationObserver(sample).observe(document.documentElement, {
      subtree: true,
      childList: true,
      attributes: true,
      attributeFilter: ["data-theme", "data-pane-status"],
    });
  };

  if (document.documentElement) start();
  else document.addEventListener("DOMContentLoaded", start, { once: true });
};

async function open(browser, options = {}) {
  const context = await browser.newContext({
    viewport: options.viewport || { width: 1440, height: 900 },
    deviceScaleFactor: 1,
    colorScheme: options.colorScheme || "light",
    reducedMotion: options.reduced ? "reduce" : "no-preference",
    javaScriptEnabled: options.javaScriptEnabled ?? true,
  });

  if (options.savedTheme !== undefined) {
    const theme = options.savedTheme;
    await context.addInitScript((value) => {
      try {
        if (value === null) localStorage.removeItem("theme");
        else localStorage.setItem("theme", value);
      } catch {
        /* storage unavailable; the default theme is used */
      }
    }, theme);
  }
  if (options.journey) await context.addInitScript(THEME_JOURNEY);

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

  const response = await page.goto(BASE, {
    waitUntil: options.waitUntil || "domcontentloaded",
  });
  if (options.javaScriptEnabled !== false) {
    // The site-local motion gate runs after hydration; focusing before it is
    // ready would test a different code path.
    await page
      .waitForFunction(
        () => {
          const section = document.querySelector("[data-capabilities]");
          if (!section) return false;
          return (
            section.getAttribute("data-cap-enhanced") === "true" ||
            section.getAttribute("data-cap-motion") === "off"
          );
        },
        undefined,
        { timeout: 15000 },
      )
      .catch(() => {});
  }
  await page.waitForTimeout(options.settle ?? 1200);
  return { context, page, messages, status: response?.status() };
}

function hydrationMessages(messages) {
  return messages.filter((message) =>
    /hydrat|did not match|didn't match/i.test(message.text),
  );
}

async function themeState(page) {
  return page.evaluate(() => {
    const sculpture = document.querySelector("[data-studio-sculpture]");
    const pane = document.querySelector("[data-sculpture-pane]");
    const canvas = pane?.querySelector("canvas");
    return {
      dark: document.documentElement.classList.contains("dark"),
      studioTheme: sculpture?.getAttribute("data-theme") ?? null,
      paneStatus: pane?.getAttribute("data-pane-status") ?? null,
      renderer: sculpture?.getAttribute("data-renderer") ?? null,
      canvasMarker: canvas?.getAttribute("data-final-marker") ?? null,
      scrollY: window.scrollY,
    };
  });
}

async function studioCards(page) {
  return page.evaluate(() =>
    [...document.querySelectorAll("[data-studio-card]")].map((card) => ({
      opacity: getComputedStyle(card).opacity,
      visibility: getComputedStyle(card).visibility,
      pointerEvents: getComputedStyle(card).pointerEvents,
      title:
        card.querySelector("[data-studio-card-title]")?.textContent?.trim() ?? "",
      description:
        card.querySelector("[data-studio-card-desc]")?.textContent?.trim() ?? "",
    })),
  );
}

async function studioWords(page) {
  return page.evaluate(() =>
    [...document.querySelectorAll("[data-studio-word]")].map((word) => ({
      opacity: getComputedStyle(word).opacity,
      visibility: getComputedStyle(word).visibility,
      text: word.textContent?.trim() ?? "",
    })),
  );
}

async function capabilityState(page) {
  return page.evaluate(() => ({
    heading: {
      text: document.querySelector("[data-cap-title]")?.textContent?.trim() ?? "",
      opacity: getComputedStyle(document.querySelector("[data-cap-title]")).opacity,
      visibility: getComputedStyle(document.querySelector("[data-cap-title]"))
        .visibility,
    },
    cards: [...document.querySelectorAll("[data-cap-card]")].map((card) => ({
      opacity: getComputedStyle(card).opacity,
      visibility: getComputedStyle(card).visibility,
      nav:
        card.querySelector("[data-cap-nav]")?.getAttribute("aria-label") ?? "",
      href: card.querySelector("[data-cap-nav]")?.getAttribute("href") ?? "",
    })),
  }));
}

async function scrollToStudio(page, progress) {
  await page.evaluate((value) => {
    const root = document.querySelector("[data-studio]");
    if (!root) return;
    const start = root.getBoundingClientRect().top + window.scrollY;
    const travel = Math.max(0, root.offsetHeight - window.innerHeight);
    window.scrollTo({
      top: start + Math.max(0, Math.min(1, value)) * travel,
      behavior: "instant",
    });
  }, progress);
  await page.waitForTimeout(750);
}

async function scrollToCapabilities(page) {
  await page.evaluate(() => {
    const root = document.querySelector("[data-capabilities]");
    if (!root) return;
    const top = root.getBoundingClientRect().top + window.scrollY - 80;
    window.scrollTo({ top, behavior: "instant" });
  });
  // The scroll entrance is a 0.6s intro plus a 0.7s staggered card rise; wait
  // for every card to finish rather than assuming a fixed delay.
  await page
    .waitForFunction(
      () => {
        const cards = [...document.querySelectorAll("[data-cap-card]")];
        return (
          cards.length === 6 &&
          cards.every((card) => getComputedStyle(card).opacity === "1")
        );
      },
      undefined,
      { timeout: 6000 },
    )
    .catch(() => {});
  await page.waitForTimeout(300);
}

async function runAccessibility(page) {
  await page.evaluate(() => window.scrollTo(0, 0));
  await page.waitForTimeout(300);

  const studioAria = await page.locator("[data-studio]").ariaSnapshot();
  const capsAria = await page.locator("[data-capabilities]").ariaSnapshot();
  const cards = await studioCards(page);
  const caps = await capabilityState(page);
  const startState = await page.evaluate(() => ({
    scrollY: window.scrollY,
    enhanced: document.querySelector("[data-capabilities]")?.dataset.capEnhanced,
    motion: document.querySelector("[data-capabilities]")?.dataset.capMotion,
  }));
  check(startState.scrollY === 0, `accessibility: page started at ${startState.scrollY}`);

  check(
    /region "We are Creative Cat"/.test(studioAria) ||
      /heading "We are Creative Cat"/.test(studioAria),
    "studio: heading does not resolve before reveal",
  );
  check(
    (await page.locator("[data-studio] h2").count()) === 1 &&
      (await page.locator("[data-studio] h3").count()) === 5,
    "studio: heading/card count changed",
  );
  cards.forEach((card, index) => {
    check(
      studioAria.includes(card.description.slice(0, 40)),
      `studio: card ${index} description absent before reveal`,
    );
    check(
      card.visibility === "visible" && card.opacity === "0",
      `studio: card ${index} staging ${card.visibility}/${card.opacity}`,
    );
    check(
      card.pointerEvents === "none",
      `studio: card ${index} intercepts pointers before arrival`,
    );
  });

  check(
    capsAria.includes("End-to-end digital capabilities."),
    "capabilities: heading absent before reveal",
  );
  // The production first paint can finish the offscreen entrance before this
  // read. The contract under test is semantic availability and visible
  // (not `visibility: hidden`) staging; the opacity-0 start is asserted
  // deterministically by tests/e2e/capabilities.js.
  check(
    caps.heading.visibility === "visible",
    `capabilities: heading visibility ${caps.heading.visibility}`,
  );
  caps.cards.forEach((card, index) => {
    check(
      capsAria.includes(`View ${SERVICE_LINKS[index][0]} service page`),
      `capabilities: service link ${index} absent before reveal`,
    );
    check(
      capsAria.includes(`Show ${SERVICE_LINKS[index][0]} details`),
      `capabilities: disclosure ${index} absent before reveal`,
    );
    check(
      card.visibility === "visible",
      `capabilities: card ${index} visibility ${card.visibility}`,
    );
    check(
      card.href === SERVICE_LINKS[index][1],
      `capabilities: card ${index} destination ${card.href}`,
    );
  });

  await page.screenshot({
    path: path.join(OUT, "before-scroll-accessibility-tree.png"),
    fullPage: false,
  });
  results.accessibility = {
    studioNamed: /region "We are Creative Cat"/.test(studioAria),
    studioCards: cards.length,
    capabilityLinks: caps.cards.filter((card) => card.nav).length,
    capabilityHeading: caps.heading.text,
    startState,
  };
  return { studioAria, capsAria };
}

async function runFocusReveal(browser) {
  const { context, page, messages, status } = await open(browser);
  check(status === 200, `focus reveal: status ${status}`);
  await page.evaluate(() => window.scrollTo(0, 0));

  const before = await page.evaluate(() => ({
    scrollY: window.scrollY,
    active: document.activeElement?.tagName ?? null,
  }));
  await page.evaluate(() => {
    document.querySelector("[data-cap-nav]")?.focus({ preventScroll: true });
  });
  await page.waitForTimeout(80);
  const focused = await capabilityState(page);
  const after = await page.evaluate(() => ({
    scrollY: window.scrollY,
    isServiceLink: document.activeElement?.hasAttribute("data-cap-nav") ?? false,
    activeLabel: document.activeElement?.getAttribute("aria-label") ?? "",
  }));

  check(before.scrollY === 0, `focus reveal: page started at ${before.scrollY}`);
  check(after.isServiceLink, "focus reveal: service link did not receive focus");
  check(after.scrollY === 0, `focus reveal: focus scrolled the page (${after.scrollY})`);
  check(
    focused.cards.every(
      (card) => card.opacity === "1" && card.visibility === "visible",
    ),
    `focus reveal: entrance not completed ${JSON.stringify(
      focused.cards.map((card) => card.opacity),
    )}`,
  );
  check(
    hydrationMessages(messages).length === 0,
    `focus reveal: hydration messages ${JSON.stringify(hydrationMessages(messages))}`,
  );

  await page.evaluate(() => {
    const card = document.querySelector("[data-cap-card]");
    card?.scrollIntoView({ block: "center", behavior: "instant" });
  });
  await page.waitForTimeout(400);
  await page.screenshot({
    path: path.join(OUT, "capabilities-keyboard-focus.png"),
  });
  results.focusReveal = { before, after, activeLabel: after.activeLabel };
  await context.close();
}

async function runKeyboardWalk(browser) {
  const { context, page, messages } = await open(browser);
  await page.evaluate(() => window.scrollTo(0, 0));
  await page.waitForTimeout(300);

  const seen = [];
  let capabilityFocus = null;

  for (let index = 0; index < 90; index += 1) {
    await page.keyboard.press("Tab");
    const item = await page.evaluate(() => {
      const active = document.activeElement;
      if (!(active instanceof HTMLElement)) return null;
      return {
        tag: active.tagName,
        label: (active.getAttribute("aria-label") || active.textContent || "")
          .trim()
          .replace(/\s+/g, " ")
          .slice(0, 60),
        href: active.getAttribute("href"),
        capabilityNav: active.hasAttribute("data-cap-nav"),
        capabilityDisclosure: active.hasAttribute("data-cap-disclosure"),
        inCapabilities: Boolean(active.closest("[data-capabilities]")),
        inFooter: Boolean(active.closest("footer, [data-footer]")),
      };
    });
    if (!item) continue;
    seen.push(item);

    if (item.capabilityNav && !capabilityFocus) {
      capabilityFocus = await page.evaluate(() => {
        const card = document.activeElement?.closest("[data-cap-card]");
        return card
          ? {
              opacity: getComputedStyle(card).opacity,
              visibility: getComputedStyle(card).visibility,
              label: document.activeElement?.getAttribute("aria-label") ?? "",
            }
          : null;
      });
      await page.waitForTimeout(600);
      await page.screenshot({
        path: path.join(OUT, "capabilities-tab-focus.png"),
      });
    }
    if (item.inFooter) break;
  }

  const footerIndex = seen.findIndex((item) => item.inFooter);
  const beforeFooter = footerIndex === -1 ? seen : seen.slice(0, footerIndex);
  const capabilityLinks = beforeFooter.filter((item) => item.capabilityNav);
  const capabilityControls = beforeFooter.filter(
    (item) => item.capabilityNav || item.capabilityDisclosure,
  );

  check(footerIndex > -1, "keyboard: footer was not reached");
  check(
    capabilityLinks.length === SERVICE_LINKS.length,
    `keyboard: ${capabilityLinks.length}/${SERVICE_LINKS.length} service links in Tab order`,
  );
  check(
    capabilityControls.length === SERVICE_LINKS.length * 2,
    `keyboard: ${capabilityControls.length} capability controls in Tab order`,
  );
  check(
    capabilityLinks.every(
      (item, index) => item.href === SERVICE_LINKS[index][1],
    ),
    `keyboard: service destinations ${capabilityLinks.map((item) => item.href).join(",")}`,
  );
  check(
    Boolean(capabilityFocus) &&
      capabilityFocus.opacity === "1" &&
      capabilityFocus.visibility === "visible",
    `keyboard: first service focus state ${JSON.stringify(capabilityFocus)}`,
  );

  const focusTargets = await page.evaluate(
    () =>
      document.querySelectorAll(
        "[data-cap-face] a, [data-cap-face] button, [data-cap-face] [tabindex]",
      ).length,
  );
  check(focusTargets === 0, `keyboard: flip faces add ${focusTargets} focus targets`);
  check(
    hydrationMessages(messages).length === 0,
    `keyboard: hydration messages ${JSON.stringify(hydrationMessages(messages))}`,
  );

  results.keyboard = {
    steps: seen.length,
    capabilityLinks: capabilityLinks.length,
    capabilityControls: capabilityControls.length,
    capabilityFocus,
    focusTargets,
    sequence: seen.map((item) => item.label || item.href || item.tag),
  };
  await context.close();
}

async function runHydrationMatrix(browser) {
  const cases = [
    {
      id: "system-light",
      colorScheme: "light",
      savedTheme: null,
      expected: "light",
    },
    {
      id: "system-dark",
      colorScheme: "dark",
      savedTheme: null,
      expected: "dark",
    },
    {
      id: "saved-light-system-dark",
      colorScheme: "dark",
      savedTheme: "light",
      expected: "light",
    },
    {
      id: "saved-dark-system-light",
      colorScheme: "light",
      savedTheme: "dark",
      expected: "dark",
    },
  ];

  const matrix = [];

  for (const item of cases) {
    const { context, page, messages, status } = await open(browser, {
      colorScheme: item.colorScheme,
      savedTheme: item.savedTheme,
      journey: true,
      settle: 1400,
    });

    const state = await themeState(page);
    const journey = await page.evaluate(() => window.__themeJourney?.events ?? []);
    const hydration = hydrationMessages(messages);

    check(status === 200, `${item.id}: status ${status}`);
    check(
      hydration.length === 0,
      `${item.id}: hydration mismatch ${JSON.stringify(hydration)}`,
    );
    check(
      state.dark === (item.expected === "dark"),
      `${item.id}: html dark ${state.dark}`,
    );
    check(
      state.studioTheme === item.expected,
      `${item.id}: studio theme ${state.studioTheme}`,
    );
    check(
      state.paneStatus === "live" && state.renderer === "webgl",
      `${item.id}: pane ${state.paneStatus}/${state.renderer}`,
    );

    const liveIndex = journey.findIndex(
      (event) => event.kind === "status" && event.value === "live",
    );
    const themesAtLive = journey
      .slice(0, liveIndex === -1 ? journey.length : liveIndex + 1)
      .filter((event) => event.kind === "theme")
      .map((event) => event.value);
    const themeAtLive = themesAtLive[themesAtLive.length - 1] ?? null;
    check(
      themeAtLive === item.expected,
      `${item.id}: theme at first live frame ${themeAtLive} (${JSON.stringify(
        journey,
      )})`,
    );

    await page.screenshot({
      path: path.join(OUT, `theme-${item.id}.png`),
    });
    await scrollToStudio(page, 0.34);
    await page.screenshot({
      path: path.join(OUT, `theme-${item.id}-studio.png`),
    });

    matrix.push({
      id: item.id,
      expected: item.expected,
      state,
      themeAtLive,
      journey,
      hydration,
    });
    await context.close();
  }

  results.hydration = matrix;
}

async function runThemeSwitch(browser) {
  const { context, page, messages } = await open(browser, {
    colorScheme: "dark",
    savedTheme: null,
  });

  await page.evaluate(() => {
    const canvas = document.querySelector("[data-sculpture-pane] canvas");
    canvas?.setAttribute("data-final-marker", "kept");
  });
  const before = await themeState(page);

  const button = page.getByRole("button", { name: "Switch to light theme" });
  await button.click();
  await page.waitForTimeout(1000);
  const after = await themeState(page);

  check(before.dark && before.studioTheme === "dark", "theme switch: dark start");
  check(!after.dark && after.studioTheme === "light", "theme switch: light end");
  check(
    after.canvasMarker === "kept" && after.renderer === "webgl",
    "theme switch: renderer was recreated",
  );
  check(
    hydrationMessages(messages).length === 0,
    `theme switch: hydration messages ${JSON.stringify(hydrationMessages(messages))}`,
  );

  await page.screenshot({ path: path.join(OUT, "theme-switch-light.png") });
  results.themeSwitch = { before, after };
  await context.close();
}

async function runNavigationCleanup(browser) {
  const { context, page, messages } = await open(browser);

  await scrollToStudio(page, 1);
  await page
    .waitForFunction(
      () =>
        document.querySelector("[data-sculpture-pane]")?.getAttribute(
          "data-pane-status",
        ) === "live",
      undefined,
      { timeout: 8000 },
    )
    .catch(() => {});

  const before = await page.evaluate(() => ({
    studios: document.querySelectorAll("[data-studio]").length,
    canvases: document.querySelectorAll("[data-sculpture-pane] canvas").length,
    renderer: document.querySelector("[data-studio-sculpture]")?.dataset.renderer,
    frames: Number(
      document.querySelector("[data-studio-sculpture]")?.dataset.frames ?? 0,
    ),
  }));

  await page.evaluate(() => {
    document.querySelector('a[href="/work/zero"]')?.click();
  });
  await page.waitForURL("**/work/zero", { timeout: 10000 }).catch(() => {});
  await page.waitForTimeout(700);
  await page.goBack({ waitUntil: "domcontentloaded" });
  await page.waitForTimeout(1200);

  await scrollToStudio(page, 1);
  await page
    .waitForFunction(
      () =>
        document.querySelector("[data-sculpture-pane]")?.getAttribute(
          "data-pane-status",
        ) === "live",
      undefined,
      { timeout: 8000 },
    )
    .catch(() => {});
  await page.waitForTimeout(400);

  const after = await page.evaluate(() => ({
    studios: document.querySelectorAll("[data-studio]").length,
    canvases: document.querySelectorAll("[data-sculpture-pane] canvas").length,
    cards: document.querySelectorAll("[data-studio-card]").length,
    renderer: document.querySelector("[data-studio-sculpture]")?.dataset.renderer,
    running: document.querySelector("[data-studio-sculpture]")?.dataset.running,
    frames: Number(
      document.querySelector("[data-studio-sculpture]")?.dataset.frames ?? 0,
    ),
  }));
  await page.waitForTimeout(1200);
  const framesLater = await page.evaluate(() =>
    Number(document.querySelector("[data-studio-sculpture]")?.dataset.frames ?? 0),
  );
  const frameDelta = framesLater - after.frames;

  check(after.studios === 1, `navigation: ${after.studios} studio sections`);
  check(after.canvases === 1, `navigation: ${after.canvases} sculpture canvases`);
  check(after.cards === 5, `navigation: ${after.cards} studio cards`);
  check(after.renderer === "webgl", `navigation: renderer ${after.renderer}`);
  check(after.running === "true", `navigation: ticker running ${after.running}`);
  check(
    frameDelta >= 20 && frameDelta <= 115,
    `navigation: frame delta ${frameDelta} (duplicate ticker or stalled)`,
  );
  check(
    hydrationMessages(messages).length === 0,
    `navigation: hydration messages ${JSON.stringify(hydrationMessages(messages))}`,
  );

  results.navigation = { before, after, frameDelta };
  await context.close();
}

async function runResponsive(browser) {
  const viewports = [
    { id: "1440x900", width: 1440, height: 900 },
    { id: "1024x600", width: 1024, height: 600 },
    { id: "834x1194", width: 834, height: 1194 },
    { id: "390x844", width: 390, height: 844 },
  ];
  const evidence = [];

  for (const viewport of viewports) {
    const { context, page } = await open(browser, {
      viewport: { width: viewport.width, height: viewport.height },
    });
    const overflow = await page.evaluate(
      () => document.documentElement.scrollWidth > window.innerWidth + 1,
    );
    check(!overflow, `responsive ${viewport.id}: horizontal overflow`);

    await scrollToStudio(page, 0);
    await page.screenshot({ path: path.join(OUT, `studio-initial-${viewport.id}.png`) });
    await scrollToStudio(page, 1);
    await page.screenshot({ path: path.join(OUT, `studio-settled-${viewport.id}.png`) });

    await scrollToCapabilities(page);
    await page.screenshot({
      path: path.join(OUT, `capabilities-${viewport.id}.png`),
    });

    const cards = await studioCards(page);
    const caps = await capabilityState(page);
    check(
      cards.every((card) => card.opacity === "1"),
      `responsive ${viewport.id}: studio cards not settled`,
    );
    check(
      caps.cards.every((card) => card.opacity === "1"),
      `responsive ${viewport.id}: capability cards not settled`,
    );

    evidence.push({
      viewport: viewport.id,
      motion: await page.evaluate(
        () => document.querySelector("[data-studio]")?.dataset.studioMotion,
      ),
      cards: cards.map((card) => card.title),
      overflow,
    });
    await context.close();
  }

  results.responsive = evidence;
}

async function runReducedMotion(browser) {
  const { context, page } = await open(browser, { reduced: true });
  const words = await studioWords(page);
  const cards = await studioCards(page);
  const caps = await capabilityState(page);

  check(
    words.every((word) => word.opacity === "1" && word.visibility === "visible"),
    `reduced motion: studio heading ${JSON.stringify(words)}`,
  );
  check(
    cards.every(
      (card) =>
        card.opacity === "1" &&
        card.visibility === "visible" &&
        card.pointerEvents === "auto",
    ),
    `reduced motion: studio cards ${JSON.stringify(cards)}`,
  );
  check(
    caps.heading.opacity === "1" &&
      caps.cards.every(
        (card) => card.opacity === "1" && card.visibility === "visible",
      ),
    "reduced motion: capabilities not complete",
  );
  check(
    (await page.evaluate(
      () => document.querySelector("[data-studio]")?.dataset.studioMotion,
    )) === "off",
    "reduced motion: studio motion still on",
  );

  await scrollToStudio(page, 0.5);
  await page.screenshot({ path: path.join(OUT, "studio-reduced-motion.png") });
  await scrollToCapabilities(page);
  await page.screenshot({ path: path.join(OUT, "capabilities-reduced-motion.png") });
  results.reducedMotion = { words, cards, caps };
  await context.close();
}

async function runNoJavaScript(browser) {
  const { context, page } = await open(browser, {
    javaScriptEnabled: false,
    settle: 800,
  });
  const words = await studioWords(page);
  const cards = await studioCards(page);
  const caps = await capabilityState(page);
  const overflow = await page.evaluate(
    () => document.documentElement.scrollWidth > window.innerWidth + 1,
  );

  check(
    words.every((word) => word.opacity === "1" && word.visibility === "visible"),
    `no-js: studio heading ${JSON.stringify(words)}`,
  );
  check(
    cards.every((card) => card.opacity === "1" && card.visibility === "visible"),
    `no-js: studio cards ${JSON.stringify(cards)}`,
  );
  check(
    caps.heading.opacity === "1" &&
      caps.cards.every(
        (card) => card.opacity === "1" && card.visibility === "visible",
      ),
    "no-js: capabilities not complete",
  );
  check(!overflow, "no-js: horizontal overflow");

  await page.evaluate(() => {
    document.querySelector("[data-studio]")?.scrollIntoView({ block: "start" });
  });
  await page.waitForTimeout(300);
  await page.screenshot({ path: path.join(OUT, "studio-no-js.png") });
  results.noJavaScript = { words, cards, caps, overflow };
  await context.close();
}

async function main() {
  const browser = await chromium.launch(launchOptions());
  const started = Date.now();

  try {
    const accessibilityPage = await open(browser);
    await runAccessibility(accessibilityPage.page);
    await accessibilityPage.context.close();

    await runFocusReveal(browser);
    await runKeyboardWalk(browser);
    await runHydrationMatrix(browser);
    await runThemeSwitch(browser);
    await runNavigationCleanup(browser);
    await runResponsive(browser);
    await runReducedMotion(browser);
    await runNoJavaScript(browser);
  } finally {
    await browser.close();
  }

  results.base = BASE;
  results.durationMs = Date.now() - started;
  results.failures = failures;
  fs.writeFileSync(
    path.join(OUT, "home-final-a11y.json"),
    JSON.stringify(results, null, 2),
  );

  console.log(`\nDEL-HOME-FINAL-B: ${failures.length} failure(s)`);
  console.log(`Evidence: ${OUT}`);
  if (failures.length) {
    console.log(failures.map((failure) => `- ${failure}`).join("\n"));
    process.exitCode = 1;
  }
}

main().catch((error) => {
  console.error(error);
  process.exitCode = 1;
});
