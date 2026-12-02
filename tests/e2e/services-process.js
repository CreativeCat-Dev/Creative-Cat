/*
 * DEL-SVC-A4.1 - "How We Create" / the Creative Thread verification.
 *
 * Read-only checks against the running site. Covers section order and copy,
 * the five-stage contract, the SVG thread, forward and reverse scrub
 * progression, manual selection ownership, rapid selection recovery, keyboard
 * and touch interaction, light/dark, tablet/mobile, enlarged text, short
 * landscape, reduced motion, no JavaScript, print exposure, hash/anchor
 * preservation, lifecycle cleanup, representative frame pacing and optional
 * visual evidence.
 *
 * Usage:
 *   HERO_BASE_URL=http://localhost:3100/ node tests/e2e/services-process.js
 *
 * Recordings (optional):
 *   FFMPEG_PATH=C:/path/to/ffmpeg.exe node tests/e2e/services-process.js
 *
 * Artefacts are written to `tests/.local/out/services-process/` by default;
 * set PROC_OUT to keep a separate run.
 */

const fs = require("node:fs");
const path = require("node:path");
const { execFileSync } = require("node:child_process");
const { chromium, launchOptions } = require("../lib/playwright");
const { out } = require("../lib/paths");

const BASE = process.env.HERO_BASE_URL || "http://localhost:3000/";
const OUT = out(process.env.PROC_OUT || "services-process");
const FFMPEG = process.env.FFMPEG_PATH;

const EYEBROW = "Our creative approach";
const HEADING = "Good work starts with a good question.";
const SUPPORT =
  "From understanding the challenge to bringing the final experience to life, each step connects creative thinking with purposeful execution.";

const STAGES = [
  {
    id: "discover",
    order: 1,
    title: "Discover",
    description:
      "Understand the business, its audience and the problem worth solving.",
  },
  {
    id: "define",
    order: 2,
    title: "Define",
    description:
      "Establish the strategy, priorities and creative direction.",
  },
  {
    id: "create",
    order: 3,
    title: "Create",
    description:
      "Bring the concept to life through design, development and motion.",
  },
  {
    id: "refine",
    order: 4,
    title: "Refine",
    description:
      "Review the details, test the experience and improve the work.",
  },
  {
    id: "deliver",
    order: 5,
    title: "Deliver",
    description:
      "Bring the completed experience together for its intended audience.",
  },
];

const STAGE_FRACTIONS = [0.1, 0.27, 0.52, 0.77, 0.95];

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

  const page = await context.newPage();
  const errors = [];
  page.on("pageerror", (error) => errors.push(String(error)));
  page.on("console", (message) => {
    if (message.type() !== "error") return;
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
  await page.waitForTimeout(220);
}

async function scrollRange(page) {
  return page.evaluate(() => {
    const root = document.querySelector("[data-proc-interactive]");
    if (!root) return null;
    const rect = root.getBoundingClientRect();
    const top = rect.top + window.scrollY;
    const height = rect.height;
    const start = top - window.innerHeight * 0.55;
    const end = top + height - window.innerHeight * 0.45;
    const max = document.documentElement.scrollHeight - window.innerHeight;
    return {
      top,
      height,
      start: Math.max(0, start),
      end: Math.min(max, end),
      max,
      viewport: window.innerHeight,
    };
  });
}

async function scrollFraction(page, fraction) {
  const range = await scrollRange(page);
  const top = range.start + (range.end - range.start) * fraction;
  await scrollTo(page, top);
  await page.waitForTimeout(760);
  return range;
}

async function readProcess(page) {
  return page.evaluate(() => {
    const activeTab = document.querySelector(
      '[data-proc-tab][data-active="true"]',
    );
    const selected = Array.from(
      document.querySelectorAll('[data-proc-tab][aria-selected="true"]'),
    );
    const panels = Array.from(
      document.querySelectorAll("[data-proc-panel]:not([hidden])"),
    );
    const art = Array.from(
      document.querySelectorAll("[data-proc-art]:not([hidden])"),
    );
    const activePath = document.querySelector("[data-proc-thread-active]");
    const rawOffset = activePath
      ? getComputedStyle(activePath).strokeDashoffset
      : "";
    const offset = Number.parseFloat(rawOffset);

    return {
      activeIndex: activeTab ? Number(activeTab.dataset.procIndex) : -1,
      activeId: activeTab?.id || "",
      selectedCount: selected.length,
      selectedIndex:
        selected.length === 1 ? Number(selected[0].dataset.procIndex) : -1,
      panelCount: panels.length,
      panelStage: panels[0]?.dataset.procStageId || "",
      panelTitle:
        panels[0]
          ?.querySelector("[data-proc-stage-title]")
          ?.textContent?.trim() || "",
      artCount: art.length,
      artStage: art[0]?.dataset.procStageId || "",
      offset: Number.isFinite(offset) ? +offset.toFixed(3) : null,
      scrollY: Math.round(window.scrollY),
      focused: document.activeElement?.getAttribute("data-proc-index") ?? null,
      triggerProgress: window.__serviceProcess?.progress?.() ?? null,
      triggerCount: window.__serviceProcess?.triggers?.() ?? null,
    };
  });
}

function checkStage(state, index, label) {
  const expected = STAGES[index];
  check(state.activeIndex === index, `${label}: active tab ${state.activeIndex}`);
  check(
    state.selectedCount === 1 && state.selectedIndex === index,
    `${label}: selected ${state.selectedCount}/${state.selectedIndex}`,
  );
  check(state.panelCount === 1, `${label}: visible panels ${state.panelCount}`);
  check(
    state.panelStage === expected.id,
    `${label}: panel stage ${state.panelStage}`,
  );
  check(
    state.panelTitle === expected.title,
    `${label}: panel title "${state.panelTitle}"`,
  );
  check(state.artCount === 1, `${label}: visible art ${state.artCount}`);
  check(state.artStage === expected.id, `${label}: art stage ${state.artStage}`);
}

/* --------------------------------------------------------------- structure */

async function runStructure(browser) {
  const tag = "structure";
  const view = await openPath(browser, "/services", { settle: 1200 });
  const { page, errors } = view;

  check(view.status === 200, `${tag}: status ${view.status}`);

  const hooks = await page.evaluate(() => {
    const section = document.querySelector("[data-service-process]");
    const chapters = document.querySelector("[data-svc-chapters]");
    const footer = document.querySelector("[data-footer]");
    const tabs = Array.from(document.querySelectorAll("[data-proc-tab]"));
    const panels = Array.from(document.querySelectorAll("[data-proc-panel]"));
    const art = Array.from(document.querySelectorAll("[data-proc-art]"));
    const staticStages = Array.from(
      document.querySelectorAll("[data-proc-static-stage]"),
    );
    const sectionRect = section?.getBoundingClientRect();
    const chaptersRect = chapters?.getBoundingClientRect();
    const footerRect = footer?.getBoundingClientRect();

    return {
      section: Boolean(section),
      headerSurface: section?.getAttribute("data-header-surface"),
      h1: document.querySelectorAll("h1").length,
      sectionH2: section?.querySelectorAll("h2").length,
      heading: section?.querySelector("h2")?.textContent?.trim(),
      eyebrow: document
        .querySelector("[data-proc-eyebrow]")
        ?.textContent?.trim(),
      support: document
        .querySelector("[data-proc-support]")
        ?.textContent?.trim(),
      tabs: tabs.length,
      panels: panels.length,
      art: art.length,
      staticStages: staticStages.length,
      track: document.querySelectorAll("[data-proc-thread-track]").length,
      activePath: document.querySelectorAll("[data-proc-thread-active]").length,
      tabRoles: tabs.every((tab) => tab.getAttribute("role") === "tab"),
      tabControls: tabs.every((tab) => {
        const id = tab.getAttribute("aria-controls");
        return Boolean(id && document.getElementById(id));
      }),
      panelRoles: panels.every(
        (panel) => panel.getAttribute("role") === "tabpanel",
      ),
      panelLabels: panels.every((panel) => {
        const id = panel.getAttribute("aria-labelledby");
        return Boolean(id && document.getElementById(id));
      }),
      stageIds: staticStages.map(
        (node) => node.getAttribute("data-proc-static-stage-id") || "",
      ),
      stageTitles: Array.from(
        document.querySelectorAll("[data-proc-static-title]"),
      ).map((node) => node.textContent?.trim()),
      stageDescriptions: Array.from(
        document.querySelectorAll("[data-proc-static-desc]"),
      ).map((node) => node.textContent?.trim()),
      order:
        chaptersRect && footerRect && sectionRect
          ? chaptersRect.bottom <= sectionRect.top + 1 &&
            sectionRect.bottom <= footerRect.top + 1
          : false,
      overflow: document.documentElement.scrollWidth - window.innerWidth,
    };
  });

  check(hooks.section, `${tag}: section missing`);
  check(
    hooks.headerSurface === "inherit",
    `${tag}: header surface ${hooks.headerSurface}`,
  );
  check(hooks.h1 === 1, `${tag}: h1 ${hooks.h1}`);
  check(hooks.sectionH2 === 1, `${tag}: section h2 ${hooks.sectionH2}`);
  check(hooks.heading === HEADING, `${tag}: heading "${hooks.heading}"`);
  check(
    hooks.eyebrow?.toLowerCase() === EYEBROW.toLowerCase(),
    `${tag}: eyebrow "${hooks.eyebrow}"`,
  );
  check(hooks.support === SUPPORT, `${tag}: support mismatch`);
  check(hooks.tabs === 5, `${tag}: tabs ${hooks.tabs}`);
  check(hooks.panels === 5, `${tag}: panels ${hooks.panels}`);
  check(hooks.art === 5, `${tag}: art ${hooks.art}`);
  check(hooks.staticStages === 5, `${tag}: static stages ${hooks.staticStages}`);
  check(hooks.track === 1, `${tag}: track ${hooks.track}`);
  check(hooks.activePath === 1, `${tag}: active path ${hooks.activePath}`);
  check(hooks.tabRoles, `${tag}: a tab lacks role=tab`);
  check(hooks.tabControls, `${tag}: aria-controls target missing`);
  check(hooks.panelRoles, `${tag}: a panel lacks role=tabpanel`);
  check(hooks.panelLabels, `${tag}: aria-labelledby target missing`);
  check(hooks.order, `${tag}: section order`);
  check(
    hooks.stageTitles.join(" | ") === STAGES.map((stage) => stage.title).join(" | "),
    `${tag}: static titles ${hooks.stageTitles.join(" | ")}`,
  );
  check(
    hooks.stageIds.join(" | ") === STAGES.map((stage) => stage.id).join(" | "),
    `${tag}: static ids ${hooks.stageIds.join(" | ")}`,
  );
  check(
    hooks.stageDescriptions.join(" | ") ===
      STAGES.map((stage) => stage.description).join(" | "),
    `${tag}: static descriptions`,
  );
  check(hooks.overflow <= 1, `${tag}: overflow ${hooks.overflow}`);

  const html = await page.content();
  const sectionText = await page.evaluate(
    () => document.querySelector("[data-service-process]")?.textContent || "",
  );
  check(html.includes(HEADING), `${tag}: heading missing from HTML`);
  check(html.includes(SUPPORT), `${tag}: support missing from HTML`);
  check(
    !/\b(weeks?|months?|guarantee|revision|pricing|\$\d)\b/i.test(sectionText),
    `${tag}: operational promise found in section copy`,
  );

  const range = await scrollRange(page);
  await scrollTo(page, range.top - 200);
  await page.waitForTimeout(700);
  await page.screenshot({
    path: path.join(OUT, "structure.png"),
  });

  results.structure = hooks;
  check(errors.length === 0, `${tag}: console ${errors.join(" | ")}`);
  await view.context.close();
}

/* ------------------------------------------------------------------ scroll */

async function runScroll(browser) {
  const tag = "scroll";
  const view = await openPath(browser, "/services", { settle: 1000 });
  const { page, errors } = view;

  const forward = [];
  for (const fraction of [0.02, 0.27, 0.52, 0.77, 0.98]) {
    await scrollFraction(page, fraction);
    const state = await readProcess(page);
    const expectedIndex = Math.min(
      STAGES.length - 1,
      Math.max(0, Math.round(fraction * (STAGES.length - 1))),
    );
    checkStage(state, expectedIndex, `${tag}:forward:${fraction}`);
    check(
      state.offset !== null && Math.abs(state.offset - (1 - fraction)) < 0.12,
      `${tag}:forward:${fraction} offset ${state.offset}`,
    );
    forward.push({ fraction, expectedIndex, ...state });
  }

  // The five evidence states are intentionally inside the trigger range where
  // the active information is on screen.
  const evidence = [];
  for (let index = 0; index < STAGE_FRACTIONS.length; index += 1) {
    const fraction = STAGE_FRACTIONS[index];
    await scrollFraction(page, fraction);
    const state = await readProcess(page);
    checkStage(state, index, `${tag}:stage:${index}`);
    evidence.push({ fraction, ...state });
    await page.screenshot({
      path: path.join(OUT, `stage-0${index + 1}-${STAGES[index].id}.png`),
    });
  }

  // Intermediate thread progression with the stage information visible.
  await scrollFraction(page, 0.52);
  await page.screenshot({
    path: path.join(OUT, "thread-progress.png"),
  });

  const reverse = [];
  for (const fraction of [0.98, 0.77, 0.52, 0.27, 0.02]) {
    await scrollFraction(page, fraction);
    const state = await readProcess(page);
    const expectedIndex = Math.min(
      STAGES.length - 1,
      Math.max(0, Math.round(fraction * (STAGES.length - 1))),
    );
    checkStage(state, expectedIndex, `${tag}:reverse:${fraction}`);
    check(
      state.offset !== null && Math.abs(state.offset - (1 - fraction)) < 0.12,
      `${tag}:reverse:${fraction} offset ${state.offset}`,
    );
    reverse.push({ fraction, expectedIndex, ...state });
  }

  const forwardOffsets = forward.map((item) => item.offset);
  const reverseOffsets = reverse.map((item) => item.offset);
  check(
    forwardOffsets.every(
      (value, index) => index === 0 || value <= forwardOffsets[index - 1] + 0.03,
    ),
    `${tag}: forward offsets did not decrease ${forwardOffsets.join(", ")}`,
  );
  check(
    reverseOffsets.every(
      (value, index) => index === 0 || value >= reverseOffsets[index - 1] - 0.03,
    ),
    `${tag}: reverse offsets did not increase ${reverseOffsets.join(", ")}`,
  );

  results.scroll = { forward, evidence, reverse };
  check(errors.length === 0, `${tag}: console ${errors.join(" | ")}`);
  await view.context.close();
}

/* ------------------------------------------------------------------ manual */

async function runManual(browser) {
  const tag = "manual";
  const view = await openPath(browser, "/services", { settle: 1000 });
  const { page, errors } = view;

  const range = await scrollRange(page);
  // Bring the thread into comfortable view. At this position the scroll-derived
  // stage is 2, so selecting stage 5 is a genuine override.
  await scrollTo(page, range.top - 200);
  await page.waitForTimeout(800);

  const before = await readProcess(page);
  checkStage(before, 2, `${tag}:start`);

  const fifth = page.locator("[data-proc-tab]").nth(4);
  await fifth.click();
  await page.waitForTimeout(700);

  const selected = await readProcess(page);
  checkStage(selected, 4, `${tag}:selected`);
  check(
    selected.offset !== null && Math.abs(selected.offset) < 0.05,
    `${tag}: selected offset ${selected.offset}`,
  );
  check(
    Math.abs(selected.scrollY - before.scrollY) <= 6,
    `${tag}: selection moved the page ${before.scrollY} -> ${selected.scrollY}`,
  );
  check(selected.focused === "4", `${tag}: focus ${selected.focused}`);

  await page.screenshot({ path: path.join(OUT, "manual-selection.png") });

  // A tiny scroll inside the same stage must not overwrite the manual choice.
  await scrollTo(page, selected.scrollY + 40);
  await page.waitForTimeout(600);
  const withinStage = await readProcess(page);
  checkStage(withinStage, 4, `${tag}:within-stage`);
  check(
    withinStage.offset !== null && Math.abs(withinStage.offset) < 0.05,
    `${tag}: manual line changed within stage (${withinStage.offset})`,
  );

  // Crossing a real stage boundary releases manual control back to scroll.
  await scrollFraction(page, 0.77);
  const crossed = await readProcess(page);
  checkStage(crossed, 3, `${tag}:crossed`);
  check(
    crossed.offset !== null && Math.abs(crossed.offset - 0.23) < 0.12,
    `${tag}: crossed offset ${crossed.offset}`,
  );

  // Selecting the first stage retracts the thread without moving the page.
  const first = page.locator("[data-proc-tab]").nth(0);
  const beforeFirst = await readProcess(page);
  await first.click();
  await page.waitForTimeout(600);
  const firstState = await readProcess(page);
  checkStage(firstState, 0, `${tag}:first`);
  check(
    firstState.offset !== null && Math.abs(firstState.offset - 1) < 0.05,
    `${tag}: first offset ${firstState.offset}`,
  );
  check(
    Math.abs(firstState.scrollY - beforeFirst.scrollY) <= 6,
    `${tag}: first selection moved the page`,
  );

  results.manual = {
    before,
    selected,
    withinStage,
    crossed,
    first: firstState,
  };
  check(errors.length === 0, `${tag}: console ${errors.join(" | ")}`);
  await view.context.close();
}

/* ------------------------------------------------------------------- rapid */

async function runRapid(browser) {
  const tag = "rapid";
  const view = await openPath(browser, "/services", { settle: 1000 });
  const { page, errors } = view;

  const range = await scrollRange(page);
  await scrollTo(page, range.top - 200);
  await page.waitForTimeout(800);

  const tabs = page.locator("[data-proc-tab]");
  for (const index of [4, 1, 3, 0]) {
    await tabs.nth(index).click();
    await page.waitForTimeout(55);
  }
  await page.waitForTimeout(700);

  const settled = await readProcess(page);
  checkStage(settled, 0, `${tag}:last`);
  check(
    settled.offset !== null && Math.abs(settled.offset - 1) < 0.05,
    `${tag}: offset ${settled.offset}`,
  );
  check(
    (await page.locator("[data-proc-panel]:not([hidden])").count()) === 1,
    `${tag}: more than one panel visible`,
  );
  check(
    (await page.locator("[data-proc-art]:not([hidden])").count()) === 1,
    `${tag}: more than one illustration visible`,
  );

  await tabs.nth(2).click();
  await page.waitForTimeout(500);
  const after = await readProcess(page);
  checkStage(after, 2, `${tag}:after`);

  results.rapid = { settled, after };
  check(errors.length === 0, `${tag}: console ${errors.join(" | ")}`);
  await view.context.close();
}

/* ---------------------------------------------------------------- keyboard */

async function runKeyboard(browser) {
  const tag = "keyboard";
  const view = await openPath(browser, "/services", { settle: 1000 });
  const { page, errors } = view;

  const range = await scrollRange(page);
  await scrollTo(page, range.top - 200);
  await page.waitForTimeout(700);

  const first = page.locator("[data-proc-tab]").nth(0);
  await first.focus();

  await page.keyboard.press("ArrowRight");
  await page.waitForTimeout(350);
  let state = await readProcess(page);
  checkStage(state, 1, `${tag}:right`);
  check(state.focused === "1", `${tag}: right focus ${state.focused}`);
  const outline = await page.evaluate(() => {
    const el = document.activeElement;
    if (!el) return "";
    const style = getComputedStyle(el);
    return `${style.outlineStyle}/${style.outlineWidth}`;
  });
  check(!outline.startsWith("none"), `${tag}: focus ring ${outline}`);

  await page.keyboard.press("End");
  await page.waitForTimeout(350);
  state = await readProcess(page);
  checkStage(state, 4, `${tag}:end`);
  check(state.focused === "4", `${tag}: end focus ${state.focused}`);

  await page.keyboard.press("Home");
  await page.waitForTimeout(350);
  state = await readProcess(page);
  checkStage(state, 0, `${tag}:home`);
  check(state.focused === "0", `${tag}: home focus ${state.focused}`);

  await page.keyboard.press("ArrowLeft");
  await page.waitForTimeout(300);
  state = await readProcess(page);
  checkStage(state, 0, `${tag}:left-boundary`);

  await page.locator("[data-proc-tab]").nth(2).focus();
  await page.keyboard.press("Enter");
  await page.waitForTimeout(350);
  state = await readProcess(page);
  checkStage(state, 2, `${tag}:enter`);

  await page.keyboard.press("Space");
  await page.waitForTimeout(350);
  state = await readProcess(page);
  checkStage(state, 2, `${tag}:space`);

  results.keyboard = state;
  check(errors.length === 0, `${tag}: console ${errors.join(" | ")}`);
  await view.context.close();
}

/* ------------------------------------------------------------------ themes */

async function runThemes(browser) {
  const tag = "themes";
  const captures = {};

  for (const scheme of ["light", "dark"]) {
    const view = await openPath(browser, "/services", {
      colorScheme: scheme,
      settle: 1000,
    });
    await scrollFraction(view.page, 0.52);
    const info = await view.page.evaluate(() => {
      const section = document.querySelector("[data-service-process]");
      const title = document.querySelector("[data-proc-title]");
      const support = document.querySelector("[data-proc-support]");
      const track = document.querySelector("[data-proc-thread-track]");
      const active = document.querySelector("[data-proc-thread-active]");
      const dot = document.querySelector(
        '[data-proc-tab][data-active="true"] [data-proc-dot]',
      );
      const visual = document.querySelector("[data-proc-visual]");
      return {
        surface: getComputedStyle(section).backgroundColor,
        ink: getComputedStyle(title).color,
        support: getComputedStyle(support).color,
        track: getComputedStyle(track).stroke,
        active: getComputedStyle(active).stroke,
        dot: getComputedStyle(dot).backgroundColor,
        panel: getComputedStyle(visual).backgroundColor,
        themeClass: document.documentElement.className,
      };
    });
    check(
      scheme === "light"
        ? info.surface === "rgb(255, 255, 255)"
        : info.surface === "rgb(21, 14, 52)",
      `${tag}:${scheme} surface ${info.surface}`,
    );
    check(
      scheme === "light"
        ? info.ink === "rgb(21, 14, 52)"
        : info.ink === "rgb(255, 255, 255)",
      `${tag}:${scheme} ink ${info.ink}`,
    );
    check(
      info.active === "rgb(255, 28, 67)",
      `${tag}:${scheme} thread ${info.active}`,
    );
    check(
      info.dot === "rgb(255, 28, 67)",
      `${tag}:${scheme} marker ${info.dot}`,
    );
    check(
      info.themeClass.includes(scheme),
      `${tag}:${scheme} class ${info.themeClass}`,
    );
    captures[scheme] = info;
    await view.page.screenshot({
      path: path.join(OUT, `desktop-${scheme}.png`),
    });
    check(
      view.errors.length === 0,
      `${tag}:${scheme} console ${view.errors.join(" | ")}`,
    );
    await view.context.close();
  }

  check(
    captures.light.surface !== captures.dark.surface &&
      captures.light.ink !== captures.dark.ink,
    `${tag}: themes are not counterparts`,
  );
  check(
    captures.light.track !== captures.dark.track,
    `${tag}: thread track did not follow theme`,
  );
  check(
    captures.light.panel !== captures.dark.panel,
    `${tag}: illustration panel did not follow theme`,
  );

  results.themes = captures;
}

/* -------------------------------------------------------------- responsive */

async function runResponsive(browser) {
  const tag = "responsive";
  const sizes = [
    { width: 1440, height: 900 },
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
      settle: 800,
    });
    const sectionTop = await view.page.evaluate(() => {
      const rect = document
        .querySelector("[data-service-process]")
        .getBoundingClientRect();
      return Math.round(rect.top + window.scrollY);
    });
    if (size.width >= 768) {
      const range = await scrollRange(view.page);
      await scrollTo(view.page, range.top - 100);
    } else {
      await scrollTo(view.page, sectionTop - 80);
    }
    await view.page.waitForTimeout(700);

    const info = await view.page.evaluate(() => {
      const interactive = document.querySelector("[data-proc-interactive]");
      const staticList = document.querySelector("[data-proc-static]");
      const tabs = Array.from(document.querySelectorAll("[data-proc-tab]"));
      const staticStages = Array.from(
        document.querySelectorAll("[data-proc-static-stage]"),
      );
      const tabBox = tabs[0]?.getBoundingClientRect();
      const lastLabel = tabs[tabs.length - 1]?.querySelector(
        "[data-proc-label]",
      );
      const lastLabelBox = lastLabel?.getBoundingClientRect();
      return {
        overflow: document.documentElement.scrollWidth - window.innerWidth,
        interactive: interactive ? getComputedStyle(interactive).display : "missing",
        staticList: staticList ? getComputedStyle(staticList).display : "missing",
        tabs: tabs.length,
        staticStages: staticStages.length,
        tabWidth: tabBox ? Math.round(tabBox.width) : 0,
        tabHeight: tabBox ? Math.round(tabBox.height) : 0,
        lastLabelRight: lastLabelBox ? Math.round(lastLabelBox.right) : null,
        stageTitles: staticStages.map(
          (node) =>
            node.querySelector("[data-proc-static-title]")?.textContent?.trim() ||
            "",
        ),
        art: staticStages.filter(
          (node) => node.querySelector("[data-proc-static-art] svg") !== null,
        ).length,
      };
    });

    const label = `${size.width}x${size.height}`;
    check(info.overflow <= 1, `${tag} ${label}: overflow ${info.overflow}`);
    check(info.staticStages === 5, `${tag} ${label}: static ${info.staticStages}`);
    check(info.art === 5, `${tag} ${label}: static art ${info.art}`);
    check(
      info.stageTitles.join(" | ") === STAGES.map((stage) => stage.title).join(" | "),
      `${tag} ${label}: static titles`,
    );

    if (size.width >= 768) {
      check(
        info.interactive !== "none" && info.interactive !== "missing",
        `${tag} ${label}: interactive ${info.interactive}`,
      );
      check(info.staticList === "none", `${tag} ${label}: static ${info.staticList}`);
      check(info.tabs === 5, `${tag} ${label}: tabs ${info.tabs}`);
      check(
        info.tabWidth >= 44 && info.tabHeight >= 44,
        `${tag} ${label}: tab target ${info.tabWidth}x${info.tabHeight}`,
      );
      check(
        info.lastLabelRight !== null && info.lastLabelRight <= size.width,
        `${tag} ${label}: last label right ${info.lastLabelRight}`,
      );
    } else {
      check(
        info.interactive === "none",
        `${tag} ${label}: interactive ${info.interactive}`,
      );
      check(
        info.staticList !== "none" && info.staticList !== "missing",
        `${tag} ${label}: static ${info.staticList}`,
      );
    }

    report.push({ ...size, ...info });
    check(
      view.errors.length === 0,
      `${tag} ${label}: console ${view.errors.join(" | ")}`,
    );

    if (size.width === 834) {
      await view.page.screenshot({ path: path.join(OUT, "tablet.png") });
    }
    if (size.width === 390) {
      await view.page.screenshot({ path: path.join(OUT, "mobile.png") });
    }

    await view.context.close();
  }

  // Enlarged text at phone and tablet widths.
  for (const [width, height, fontSize] of [
    [390, 844, 24],
    [390, 844, 32],
    [768, 1024, 32],
  ]) {
    const view = await openPath(browser, "/services", {
      viewport: { width, height },
      fontSize,
      settle: 900,
    });
    const sectionTop = await view.page.evaluate(() => {
      const rect = document
        .querySelector("[data-service-process]")
        .getBoundingClientRect();
      return Math.round(rect.top + window.scrollY);
    });
    if (width >= 768) {
      const range = await scrollRange(view.page);
      await scrollTo(view.page, range.top - 100);
    } else {
      await scrollTo(view.page, sectionTop - 80);
    }
    await view.page.waitForTimeout(600);
    const info = await view.page.evaluate(() => ({
      overflow: document.documentElement.scrollWidth - window.innerWidth,
      heading: Math.round(
        document.querySelector("[data-proc-title]").getBoundingClientRect().width,
      ),
      stages: document.querySelectorAll("[data-proc-static-stage]").length,
      interactive: getComputedStyle(
        document.querySelector("[data-proc-interactive]"),
      ).display,
      staticList: getComputedStyle(
        document.querySelector("[data-proc-static]"),
      ).display,
    }));
    const label = `${width}x${height}@${fontSize}`;
    check(info.overflow <= 1, `${tag} ${label}: overflow ${info.overflow}`);
    check(info.heading <= width, `${tag} ${label}: heading ${info.heading}`);
    check(info.stages === 5, `${tag} ${label}: stages ${info.stages}`);
    if (width < 768) {
      check(info.interactive === "none", `${tag} ${label}: interactive`);
      check(info.staticList !== "none", `${tag} ${label}: static`);
    }
    if (fontSize === 32 && width === 390) {
      await view.page.screenshot({
        path: path.join(OUT, "enlarged-text.png"),
      });
    }
    check(view.errors.length === 0, `${tag} ${label}: console`);
    await view.context.close();
  }

  // Short landscape stays in natural flow.
  const landscape = await openPath(browser, "/services", {
    viewport: { width: 844, height: 390 },
    settle: 800,
  });
  const landscapeRange = await scrollRange(landscape.page);
  await scrollTo(landscape.page, landscapeRange.top - 60);
  await landscape.page.waitForTimeout(600);
  const landscapeInfo = await landscape.page.evaluate(() => ({
    overflow: document.documentElement.scrollWidth - window.innerWidth,
    interactive: getComputedStyle(
      document.querySelector("[data-proc-interactive]"),
    ).display,
    staticList: getComputedStyle(
      document.querySelector("[data-proc-static]"),
    ).display,
    sectionHeight: Math.round(
      document.querySelector("[data-service-process]").getBoundingClientRect()
        .height,
    ),
  }));
  check(landscapeInfo.overflow <= 1, `${tag}: landscape overflow`);
  check(
    landscapeInfo.interactive !== "none",
    `${tag}: landscape interactive ${landscapeInfo.interactive}`,
  );
  check(landscapeInfo.staticList === "none", `${tag}: landscape static`);
  check(landscapeInfo.sectionHeight > 400, `${tag}: landscape height`);
  await landscape.page.screenshot({
    path: path.join(OUT, "short-landscape.png"),
  });
  check(landscape.errors.length === 0, `${tag}: landscape console`);
  await landscape.context.close();

  results.responsive = report;
  results.landscape = landscapeInfo;
}

/* ----------------------------------------------------------------- reduced */

async function runReduced(browser) {
  const tag = "reduced";
  const view = await openPath(browser, "/services", {
    reduced: true,
    settle: 1000,
  });
  const { page, errors } = view;

  const range = await scrollRange(page);
  await scrollTo(page, range.top - 100);
  await page.waitForTimeout(700);

  const before = await readProcess(page);
  checkStage(before, 0, `${tag}:initial`);
  check(
    before.offset !== null && Math.abs(before.offset) < 0.02,
    `${tag}: thread is not complete (${before.offset})`,
  );
  check(
    before.triggerCount === null || before.triggerCount === 0,
    `${tag}: reduced motion created ${before.triggerCount} triggers`,
  );

  const transitions = await page.evaluate(() => {
    const dot = document.querySelector("[data-proc-dot]");
    const tab = document.querySelector("[data-proc-tab]");
    return {
      dot: getComputedStyle(dot).transitionDuration,
      tab: getComputedStyle(tab).transitionDuration,
    };
  });
  check(
    transitions.dot === "0s" && transitions.tab === "0s",
    `${tag}: transitions ${transitions.dot}/${transitions.tab}`,
  );

  await page.locator("[data-proc-tab]").nth(4).click();
  await page.waitForTimeout(60);
  const after = await readProcess(page);
  checkStage(after, 4, `${tag}:manual`);
  check(
    after.offset !== null && Math.abs(after.offset) < 0.02,
    `${tag}: thread retracted under reduced motion (${after.offset})`,
  );
  const opacity = await page.evaluate(
    () =>
      Number(
        getComputedStyle(
          document.querySelector('[data-proc-panel][data-active="true"]'),
        ).opacity,
      ),
  );
  check(opacity > 0.99, `${tag}: delayed panel opacity ${opacity}`);

  await page.screenshot({
    path: path.join(OUT, "reduced-motion.png"),
  });

  results.reduced = { before, after, transitions };
  check(errors.length === 0, `${tag}: console ${errors.join(" | ")}`);
  await view.context.close();
}

/* ------------------------------------------------------------------- no-JS */

async function runNoJS(browser) {
  const tag = "nojs";
  const view = await openPath(browser, "/services", {
    javaScriptEnabled: false,
    settle: 1000,
  });
  const { page } = view;

  check(view.status === 200, `${tag}: status ${view.status}`);
  const info = await page.evaluate(() => {
    const interactive = document.querySelector("[data-proc-interactive]");
    const staticList = document.querySelector("[data-proc-static]");
    const stages = Array.from(
      document.querySelectorAll("[data-proc-static-stage]"),
    );
    return {
      interactive: getComputedStyle(interactive).display,
      staticList: getComputedStyle(staticList).display,
      stages: stages.length,
      titles: stages.map(
        (node) =>
          node.querySelector("[data-proc-static-title]")?.textContent?.trim() ||
          "",
      ),
      descriptions: stages.map(
        (node) =>
          node.querySelector("[data-proc-static-desc]")?.textContent?.trim() ||
          "",
      ),
      art: stages.filter(
        (node) => node.querySelector("[data-proc-static-art] svg") !== null,
      ).length,
      overflow: document.documentElement.scrollWidth - window.innerWidth,
    };
  });

  check(info.interactive === "none", `${tag}: interactive ${info.interactive}`);
  check(info.staticList !== "none", `${tag}: static ${info.staticList}`);
  check(info.stages === 5, `${tag}: stages ${info.stages}`);
  check(
    info.titles.join(" | ") === STAGES.map((stage) => stage.title).join(" | "),
    `${tag}: titles`,
  );
  check(
    info.descriptions.join(" | ") ===
      STAGES.map((stage) => stage.description).join(" | "),
    `${tag}: descriptions`,
  );
  check(info.art === 5, `${tag}: art ${info.art}`);
  check(info.overflow <= 1, `${tag}: overflow ${info.overflow}`);

  await page.screenshot({
    path: path.join(OUT, "no-javascript.png"),
    fullPage: true,
  });
  results.nojs = info;
  await view.context.close();
}

/* ------------------------------------------------------------------ print */

async function runPrint(browser) {
  const tag = "print";
  const view = await openPath(browser, "/services", { settle: 900 });
  const { page, errors } = view;

  // Preload lazy chapter covers so the print evidence reflects the print CSS,
  // not the browser's lazy-loading policy.
  await page.evaluate(async () => {
    const images = Array.from(
      document.querySelectorAll("[data-svc-chapter-media] img"),
    );
    images.forEach((image) => {
      image.loading = "eager";
    });
    await Promise.all(images.map((image) => image.decode().catch(() => {})));
  });
  await page.waitForTimeout(600);

  await page.emulateMedia({ media: "print" });
  await page.waitForTimeout(400);

  const info = await page.evaluate(() => {
    const interactive = document.querySelector("[data-proc-interactive]");
    const staticList = document.querySelector("[data-proc-static]");
    const stages = Array.from(
      document.querySelectorAll("[data-proc-static-stage]"),
    );
    const visible = (node) => {
      if (!node) return false;
      const style = getComputedStyle(node);
      return (
        style.display !== "none" &&
        style.visibility === "visible" &&
        Number(style.opacity) > 0.99
      );
    };
    return {
      interactive: getComputedStyle(interactive).display,
      staticList: getComputedStyle(staticList).display,
      stages: stages.length,
      titlesVisible: stages.every((node) =>
        visible(node.querySelector("[data-proc-static-title]")),
      ),
      descsVisible: stages.every((node) =>
        visible(node.querySelector("[data-proc-static-desc]")),
      ),
      art: stages.filter(
        (node) => node.querySelector("[data-proc-static-art] svg") !== null,
      ).length,
      chapterImages: Array.from(
        document.querySelectorAll("[data-svc-chapter-media] img"),
      ).every((image) => image.complete && image.naturalWidth > 0),
      headings: stages.map(
        (node) =>
          node.querySelector("[data-proc-static-title]")?.textContent?.trim() ||
          "",
      ),
    };
  });

  check(info.interactive === "none", `${tag}: interactive ${info.interactive}`);
  check(info.staticList !== "none", `${tag}: static ${info.staticList}`);
  check(info.stages === 5, `${tag}: stages ${info.stages}`);
  check(info.titlesVisible, `${tag}: a title is hidden`);
  check(info.descsVisible, `${tag}: a description is hidden`);
  check(info.art === 5, `${tag}: art ${info.art}`);
  check(info.chapterImages, `${tag}: a chapter artwork is missing`);
  check(
    info.headings.join(" | ") === STAGES.map((stage) => stage.title).join(" | "),
    `${tag}: headings`,
  );

  await page.screenshot({
    path: path.join(OUT, "print.png"),
    fullPage: true,
  });
  results.print = info;
  check(errors.length === 0, `${tag}: console ${errors.join(" | ")}`);
  await view.context.close();
}

/* --------------------------------------------------------------- lifecycle */

async function runLifecycle(browser) {
  const tag = "lifecycle";
  const view = await openPath(browser, "/services", { settle: 1100 });
  const { page, errors } = view;

  const available = await page.evaluate(
    () => typeof window.__serviceProcess === "object",
  );

  if (!available) {
    results.lifecycle = { available: false };
    console.log("SKIP lifecycle: development-only hook is absent");
    await view.context.close();
    return;
  }

  const first = await page.evaluate(() => ({
    stage: window.__serviceProcess.stage(),
    triggers: window.__serviceProcess.triggers(),
    total: window.__serviceProcess.total(),
  }));
  check(first.triggers === 1, `${tag}: process triggers ${first.triggers}`);
  check(first.total === 11, `${tag}: total triggers ${first.total}`);
  check(first.stage === 0, `${tag}: initial stage ${first.stage}`);

  await page.locator('header a[href="/"]').first().click();
  await page.waitForURL((url) => new URL(url).pathname === "/", {
    timeout: 15000,
  });
  await page.waitForTimeout(700);
  check(
    (await page.evaluate(() => typeof window.__serviceProcess)) === "undefined",
    `${tag}: process hook survived navigation`,
  );

  await page.goBack({ waitUntil: "networkidle" });
  await page.waitForTimeout(1100);
  const second = await page.evaluate(() => ({
    sections: document.querySelectorAll("[data-service-process]").length,
    threads: document.querySelectorAll("[data-proc-thread-svg]").length,
    triggers: window.__serviceProcess?.triggers?.() ?? -1,
    total: window.__serviceProcess?.total?.() ?? -1,
  }));
  check(second.sections === 1, `${tag}: sections ${second.sections}`);
  check(second.threads === 1, `${tag}: threads ${second.threads}`);
  check(second.triggers === 1, `${tag}: triggers after return ${second.triggers}`);
  check(second.total === 11, `${tag}: total after return ${second.total}`);
  check(errors.length === 0, `${tag}: console ${errors.join(" | ")}`);

  results.lifecycle = { available: true, first, second };
  await view.context.close();
}

/* -------------------------------------------------------------- performance */

async function runPerformance(browser) {
  const tag = "perf";
  const view = await openPath(browser, "/services", { settle: 1100 });
  const { page } = view;

  const range = await scrollRange(page);
  const pageHeight = await page.evaluate(
    () => document.documentElement.scrollHeight,
  );

  const measure = (frames, from, to) =>
    page.evaluate(
      ({ frameCount, fromY, toY }) =>
        new Promise((resolve) => {
          const samples = [];
          let last = performance.now();
          let count = 0;
          window.scrollTo({ top: fromY, behavior: "instant" });
          const tick = (now) => {
            samples.push(now - last);
            last = now;
            const progress = Math.min(1, count / frameCount);
            window.scrollTo({
              top: fromY + (toY - fromY) * progress,
              behavior: "instant",
            });
            count += 1;
            if (count < frameCount) requestAnimationFrame(tick);
            else resolve(samples);
          };
          requestAnimationFrame(tick);
        }),
      { frameCount: frames, fromY: from, toY: to },
    );

  const from = Math.max(0, range.start - 200);
  const to = Math.min(range.max, range.end + 260);
  const samples = await measure(240, from, to);
  const sorted = [...samples].sort((a, b) => a - b);
  const median = sorted[Math.floor(sorted.length * 0.5)];
  const p95 = sorted[Math.floor(sorted.length * 0.95)];
  const dropped = samples.filter((value) => value > 20).length;

  check(median < 20, `${tag}: median frame ${median.toFixed(2)}ms`);
  check(p95 < 50, `${tag}: p95 frame ${p95.toFixed(2)}ms`);

  results.performance = {
    pageHeight,
    processHeight: Math.round(range.height),
    sectionRootTop: Math.round(range.top),
    window: { from: Math.round(from), to: Math.round(to), distance: Math.round(to - from) },
    medianMs: +median.toFixed(2),
    p95Ms: +p95.toFixed(2),
    dropped,
    samples: samples.length,
    note: "JavaScript frame pacing only; not GPU timing.",
  };
  await view.context.close();
}

/* --------------------------------------------------------------- evidence */

async function runEvidence(browser) {
  const context = await browser.newContext({
    viewport: { width: 1440, height: 900 },
    deviceScaleFactor: 1,
    colorScheme: "dark",
    reducedMotion: "no-preference",
  });
  const page = await context.newPage();
  await page.goto(new URL("/services", BASE).href, {
    waitUntil: "networkidle",
  });
  await page.waitForTimeout(1200);

  // Overview of the section with the stage information visible.
  await scrollFraction(page, 0.52);
  await page.screenshot({ path: path.join(OUT, "overview-dark.png") });

  // Light overview.
  await page.emulateMedia({ colorScheme: "light" });
  await page.waitForTimeout(500);
  await page.screenshot({ path: path.join(OUT, "overview-light.png") });
  await page.emulateMedia({ colorScheme: "dark" });
  await page.waitForTimeout(300);

  await context.close();

  if (!FFMPEG || !fs.existsSync(FFMPEG)) {
    console.log("SKIP recording: set FFMPEG_PATH to a full ffmpeg build");
    results.recording = { skipped: true };
    return;
  }

  const framesDir = path.join(OUT, "frames-process");
  fs.rmSync(framesDir, { recursive: true, force: true });
  fs.mkdirSync(framesDir, { recursive: true });

  const recContext = await browser.newContext({
    viewport: { width: 1440, height: 900 },
    deviceScaleFactor: 1,
    colorScheme: "dark",
    reducedMotion: "no-preference",
  });
  const rec = await recContext.newPage();
  await rec.goto(new URL("/services", BASE).href, {
    waitUntil: "networkidle",
  });
  await rec.waitForTimeout(1200);

  let frame = 0;
  const capture = async (count, gap = 110) => {
    for (let index = 0; index < count; index += 1) {
      await rec.screenshot({
        path: path.join(framesDir, `frame-${String(frame).padStart(4, "0")}.png`),
      });
      frame += 1;
      await rec.waitForTimeout(gap);
    }
  };

  const videoTop = await rec.evaluate(() => {
    const node = document.querySelector('[data-chapter-id="video-motion"]');
    return Math.round(node.getBoundingClientRect().top + window.scrollY - 80);
  });
  const range = await scrollRange(rec);

  await scrollTo(rec, videoTop);
  await capture(8);
  await scrollTo(rec, range.start - 140);
  await capture(10);

  for (let step = 0; step <= 22; step += 1) {
    const fraction = 0.03 + (0.94 * step) / 22;
    const top = range.start + (range.end - range.start) * fraction;
    await scrollTo(rec, top);
    await rec.waitForTimeout(80);
    await capture(1, 40);
  }

  // Manual selection at a comfortable reading position.
  await scrollTo(rec, range.top - 200);
  await rec.waitForTimeout(800);
  await rec.locator("[data-proc-tab]").nth(4).click();
  await capture(8);

  // Reverse progression.
  for (let step = 0; step <= 9; step += 1) {
    const fraction = 0.8 - (0.7 * step) / 9;
    const top = range.start + (range.end - range.start) * fraction;
    await scrollTo(rec, top);
    await rec.waitForTimeout(80);
    await capture(1, 40);
  }

  // Natural footer transition.
  const pageHeight = await rec.evaluate(
    () => document.documentElement.scrollHeight,
  );
  await scrollTo(rec, pageHeight);
  await capture(8);

  await recContext.close();

  const target = path.join(OUT, "services-process.mp4");
  execFileSync(
    FFMPEG,
    [
      "-y",
      "-hide_banner",
      "-loglevel",
      "error",
      "-framerate",
      "10",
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
  fs.rmSync(framesDir, { recursive: true, force: true });
  console.log(`recording ${target}`);
  results.recording = target;
}

/* ------------------------------------------------------------------- main */

(async () => {
  fs.mkdirSync(OUT, { recursive: true });
  const browser = await chromium.launch(launchOptions());

  await runStructure(browser);
  await runScroll(browser);
  await runManual(browser);
  await runRapid(browser);
  await runKeyboard(browser);
  await runThemes(browser);
  await runResponsive(browser);
  await runReduced(browser);
  await runNoJS(browser);
  await runPrint(browser);
  await runLifecycle(browser);
  await runPerformance(browser);
  await runEvidence(browser);

  await browser.close();

  results.base = BASE;
  results.failures = failures;
  fs.writeFileSync(
    path.join(OUT, "report.json"),
    JSON.stringify({ generated: new Date().toISOString(), results }, null, 1),
  );
  console.log(
    JSON.stringify(
      {
        failures,
        structure: results.structure,
        performance: results.performance,
        lifecycle: results.lifecycle,
      },
      null,
      1,
    ),
  );
  process.exit(failures.length > 0 ? 1 : 0);
})().catch((error) => {
  console.error(error);
  process.exit(1);
});
