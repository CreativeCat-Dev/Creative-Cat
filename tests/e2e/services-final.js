/*
 * DEL-SVC-A5 - complete Services integration verification.
 *
 * Read-only checks against a running site. Covers the light/dark route
 * composition, section seams, the compact Mobile Applications subsection, the
 * responsive matrix, theme changes during live interactions, navigation and
 * destinations, and the accessibility/progressive-enhancement contract.
 *
 * Modes are inferred from the port: :3000 = development fixtures, otherwise the
 * fresh production build (no testimonial section).
 *
 * Usage:
 *   HERO_BASE_URL=http://localhost:3000/ node tests/e2e/services-final.js
 *   HERO_BASE_URL=http://localhost:3100/ node tests/e2e/services-final.js
 *
 * Artefacts: tests/.local/out/services-final/.
 */

const fs = require("node:fs");
const path = require("node:path");
const { chromium, launchOptions } = require("../lib/playwright");
const { out } = require("../lib/paths");

const BASE = process.env.HERO_BASE_URL || "http://localhost:3000/";
const OUT = out(process.env.FINAL_OUT || "services-final");
const MODE = BASE.includes(":3000") ? "development" : "production";

const CHAPTERS = [
  "brand-design",
  "ui-ux-design",
  "web-development",
  "mobile-applications",
  "saas-design",
  "digital-marketing",
  "video-motion",
];
const UNIQUE_ROUTES = [
  "brand-design",
  "ui-ux-design",
  "web-app-development",
  "saas-design",
  "digital-marketing",
  "video-motion",
];

const results = { mode: MODE, base: BASE, failures: [] };

function check(condition, message) {
  if (!condition) {
    results.failures.push(message);
    console.log(`FAIL ${message}`);
  }
}

async function open(browser, options = {}) {
  const context = await browser.newContext({
    viewport: options.viewport || { width: 1440, height: 900 },
    deviceScaleFactor: 1,
    colorScheme: options.colorScheme || "light",
    reducedMotion: options.reduced ? "reduce" : "no-preference",
    javaScriptEnabled: options.javaScriptEnabled ?? true,
    hasTouch: options.hasTouch ?? false,
  });
  if (options.fontSize) {
    await context.addInitScript((size) => {
      const apply = () => {
        if (!document.documentElement) return window.setTimeout(apply, 0);
        const style = document.createElement("style");
        style.textContent = `html { font-size: ${size}px !important; }`;
        document.documentElement.appendChild(style);
      };
      apply();
    }, options.fontSize);
  }
  const page = await context.newPage();
  const errors = [];
  page.on("console", (message) => {
    if (message.type() !== "error") return;
    const text = message.text();
    const url = message.location()?.url || "";
    if (url.includes("/favicon.ico") || text.includes("/favicon.ico")) {
      return; // Pre-existing site-wide favicon 404; not a Services regression.
    }
    if (
      /hydrated but some attributes of the server rendered HTML/i.test(text) &&
      text.includes("data-theme")
    ) {
      return;
    }
    errors.push(text);
  });
  page.on("pageerror", (error) => errors.push(String(error)));
  const response = await page.goto(new URL(options.path || "services", BASE).href, {
    waitUntil: "networkidle",
  });
  await page.waitForTimeout(options.settle ?? 700);
  return { context, page, errors, status: response?.status() ?? 0 };
}

async function scrollTo(page, value) {
  await page.evaluate((y) => {
    const lenis = window.__heroLenis?.instance?.();
    if (lenis) lenis.scrollTo(y, { immediate: true, force: true });
    else window.scrollTo({ top: y, behavior: "instant" });
  }, value);
}

async function revealAll(page) {
  const height = await page.evaluate(() => document.documentElement.scrollHeight);
  for (let y = 0; y < height; y += 620) {
    await scrollTo(page, y);
    await page.waitForTimeout(110);
  }
  await page.waitForTimeout(900);
  await scrollTo(page, 0);
  await page.waitForTimeout(500);
}

async function hideChrome(page) {
  await page
    .addStyleTag({ content: "nextjs-portal{display:none!important}" })
    .catch(() => {});
}

/**
 * The navbar auto-hides while scrolling, so the theme control is off-screen at
 * the FAQ and process sections. Return to the top, then use the real control.
 */
async function switchTheme(page, target) {
  await scrollTo(page, 0);
  await page.waitForTimeout(700);
  const label = target === "dark" ? "Switch to dark theme" : "Switch to light theme";
  const toggle = page.locator(`button[aria-label="${label}"]`).first();
  if (!(await toggle.count())) return false;
  await toggle.click({ timeout: 8000 });
  await page.waitForTimeout(900);
  return true;
}

/**
 * Activate the theme control without moving the scroll position, so a live
 * Creative Thread selection and FAQ disclosure can be observed while the theme
 * changes. The control is still the real button and its real handler.
 */
async function switchThemeInPlace(page, target) {
  const label = target === "dark" ? "Switch to dark theme" : "Switch to light theme";
  return page.evaluate((aria) => {
    const button = [...document.querySelectorAll("button")].find(
      (node) => node.getAttribute("aria-label") === aria,
    );
    if (!button) return false;
    button.click();
    return true;
  }, label);
}

async function sectionState(page) {
  return page.evaluate(() => {
    const round = (n) => Math.round(n * 10) / 10;
    const box = (selector) => {
      const node = document.querySelector(selector);
      if (!node) return null;
      const rect = node.getBoundingClientRect();
      return {
        top: round(rect.top + window.scrollY),
        bottom: round(rect.bottom + window.scrollY),
        height: round(rect.height),
      };
    };
    return {
      pageHeight: document.documentElement.scrollHeight,
      pageWidth: document.documentElement.scrollWidth,
      viewport: { width: window.innerWidth, height: window.innerHeight },
      overflow: document.documentElement.scrollWidth > window.innerWidth + 1,
      h1: [...document.querySelectorAll("h1")].map((node) => node.textContent.trim()),
      order: [...document.querySelectorAll("[data-services-page] > *")].map((node) => {
        if (node.matches("[data-svc-hero], [data-svc-hero-motion]") || node.querySelector("[data-svc-hero]"))
          return "hero";
        if (node.matches("[data-svc-shell], [data-svc-chapters]") || node.querySelector("[data-svc-chapters]"))
          return "chapters";
        if (node.matches("[data-service-process]")) return "process";
        if (node.matches("[data-service-proof]")) return "proof";
        if (node.matches("[data-testimonials]")) return "testimonials";
        if (node.matches("[data-service-faq]")) return "faq";
        return `other:${node.tagName.toLowerCase()}`;
      }),
      sections: {
        hero: box("[data-svc-hero]"),
        chapters: box("[data-svc-chapters]"),
        process: box("[data-service-process]"),
        proof: box("[data-service-proof]"),
        testimonials: box("[data-testimonials]"),
        faq: box("[data-service-faq]"),
        footer: box("footer"),
      },
      chapters: [...document.querySelectorAll("[data-svc-chapter]")].map((node) => {
        const title = node.querySelector("[data-svc-chapter-title]");
        const intro = node.querySelector("[data-svc-chapter-intro]");
        const figure = node.querySelector("[data-svc-chapter-figure]");
        const rect = node.getBoundingClientRect();
        return {
          id: node.dataset.chapterId,
          compact: node.dataset.layout === "compact",
          level: node.dataset.level,
          top: round(rect.top + window.scrollY),
          height: round(rect.height),
          title: title?.textContent?.trim(),
          titleTag: title?.tagName,
          titleOverflow: title ? title.scrollWidth > title.clientWidth + 2 : null,
          titleRight: title ? Math.round(title.getBoundingClientRect().right) : null,
          introOverflow: intro ? intro.scrollWidth > intro.clientWidth + 2 : null,
          introRight: intro ? Math.round(intro.getBoundingClientRect().right) : null,
          figure: Boolean(figure),
          rows: node.querySelectorAll("[data-svc-cap-item]").length,
          link: node.querySelector("[data-svc-chapter-link]")?.getAttribute("href"),
        };
      }),
      faq: {
        rows: [...document.querySelectorAll("[data-faq-item]")].map((node) => ({
          id: node.id,
          open: node.open,
          summary: round(node.querySelector("summary").getBoundingClientRect().height),
        })),
        firstOpen: document.querySelector("[data-faq-item]")?.open ?? null,
        answers: [...document.querySelectorAll("[data-faq-answer]")].map((node) =>
          node.textContent.trim(),
        ),
      },
      testCards: document.querySelectorAll("[data-tt-card]").length,
      chapterImages: [...document.querySelectorAll("[data-svc-chapter-media] img")].map((img) => ({
        src: img.currentSrc,
        loaded: img.complete && img.naturalWidth > 0,
      })),
    };
  });
}

/* ------------------------------------------------------------------ overview */

async function runOverview(browser) {
  for (const theme of ["light", "dark"]) {
    const view = await open(browser, { colorScheme: theme, settle: 900 });
    const { page, context, errors } = view;
    if (theme === "dark") {
      // The site has its own theme control; a dark color-scheme alone does not
      // force `.dark`, so use the real control once and then verify the surface.
      await switchTheme(page, "dark");
    }
    await revealAll(page);
    await hideChrome(page);

    const state = await sectionState(page);
    state.theme = await page.evaluate(() =>
      document.documentElement.classList.contains("dark") ? "dark" : "light",
    );
    state.errors = errors;
    results[theme] = state;

    check(state.theme === theme, `${theme}: resolved theme ${state.theme}`);
    check(state.overflow === false, `${theme}: horizontal overflow`);
    check(state.h1.length === 1, `${theme}: h1 count ${state.h1.length}`);
    check(
      state.order.join(">") ===
        (MODE === "development"
          ? "hero>chapters>process>proof>testimonials>faq"
          : "hero>chapters>process>proof>faq"),
      `${theme}: order ${state.order.join(">")}`,
    );
    check(state.chapters.length === 7, `${theme}: chapters ${state.chapters.length}`);
    check(
      state.chapters.every((chapter) => chapter.rows >= 0 && chapter.title),
      `${theme}: chapter copy missing`,
    );
    check(
      state.chapters.find((chapter) => chapter.id === "mobile-applications")?.compact === true,
      `${theme}: mobile chapter is not compact`,
    );
    check(
      state.chapters.filter((chapter) => chapter.figure).length === 6,
      `${theme}: chapter artwork count ${state.chapters.filter((chapter) => chapter.figure).length}`,
    );
    check(state.chapterImages.every((image) => image.loaded), `${theme}: artwork failed to load`);
    check(state.faq.rows.length === 3, `${theme}: FAQ rows ${state.faq.rows.length}`);
    check(state.faq.firstOpen === true, `${theme}: first FAQ answer is not open`);
    check(
      state.faq.rows.slice(1).every((row) => row.open === false),
      `${theme}: a later FAQ answer starts open`,
    );
    check(
      state.faq.rows.every((row) => row.summary >= 44),
      `${theme}: FAQ summary under 44px`,
    );
    check(
      state.sections.faq && state.sections.footer &&
        Math.abs(state.sections.footer.top - state.sections.faq.bottom) <= 2,
      `${theme}: FAQ does not meet the footer`,
    );
    check(
      state.sections.proof && state.sections.faq &&
        Math.abs(
          state.sections.faq.top -
            (state.sections.testimonials?.bottom ?? state.sections.proof.bottom),
        ) <= 2,
      `${theme}: FAQ does not meet the previous section`,
    );
    check(errors.length === 0, `${theme}: console ${errors.join(" | ")}`);

    await page.screenshot({ path: path.join(OUT, `overview-${theme}.png`), fullPage: true });
    await page.screenshot({ path: path.join(OUT, `viewport-top-${theme}.png`) });

    for (const chapter of CHAPTERS) {
      const locator = page.locator(`[data-chapter-id="${chapter}"]`);
      await locator.scrollIntoViewIfNeeded();
      await page.waitForTimeout(260);
      await locator.screenshot({ path: path.join(OUT, `chapter-${chapter}-${theme}.png`) });
    }

    const seams = [
      ["hero", "[data-svc-hero]", "brand-design", '[data-chapter-id="brand-design"]'],
      ...CHAPTERS.slice(0, -1).map((id, index) => [
        id,
        `[data-chapter-id="${id}"]`,
        CHAPTERS[index + 1],
        `[data-chapter-id="${CHAPTERS[index + 1]}"]`,
      ]),
      ["video-motion", '[data-chapter-id="video-motion"]', "process", "[data-service-process]"],
      ["process", "[data-service-process]", "proof", "[data-service-proof]"],
      [
        MODE === "development" ? "proof" : "proof",
        "[data-service-proof]",
        MODE === "development" ? "testimonials" : "faq",
        MODE === "development" ? "[data-testimonials]" : "[data-service-faq]",
      ],
      ...(MODE === "development"
        ? [["testimonials", "[data-testimonials]", "faq", "[data-service-faq]"]]
        : []),
      ["faq", "[data-service-faq]", "footer", "footer"],
    ];

    for (const [a, aSelector, b, bSelector] of seams) {
      const boundary = await page.evaluate(
        ({ first, second }) => {
          const one = document.querySelector(first);
          const two = document.querySelector(second);
          if (!one || !two) return null;
          return (
            (Math.min(one.getBoundingClientRect().bottom, two.getBoundingClientRect().top) +
              window.scrollY)
          );
        },
        { first: aSelector, second: bSelector },
      );
      if (boundary === null) continue;
      await scrollTo(page, Math.max(0, boundary - 430));
      await page.waitForTimeout(500);
      await page.screenshot({ path: path.join(OUT, `seam-${a}-${b}-${theme}.png`) });
    }

    for (const [name, selector] of [
      ["process", "[data-service-process]"],
      ["proof", "[data-service-proof]"],
      ...(MODE === "development" ? [["testimonials", "[data-testimonials]"]] : []),
      ["faq", "[data-service-faq]"],
    ]) {
      const locator = page.locator(selector);
      if (!(await locator.count())) continue;
      await locator.scrollIntoViewIfNeeded();
      await page.waitForTimeout(260);
      await locator.screenshot({ path: path.join(OUT, `section-${name}-${theme}.png`) });
    }

    await context.close();
  }
}

/* ---------------------------------------------------------------- responsive */

const VIEWPORTS = [
  { width: 1920, height: 1080, tag: "1920" },
  { width: 1440, height: 900, tag: "1440" },
  { width: 1280, height: 800, tag: "1280" },
  { width: 1024, height: 600, tag: "1024-short" },
  { width: 834, height: 1194, tag: "834" },
  { width: 390, height: 844, tag: "390" },
  { width: 320, height: 700, tag: "320" },
  { width: 844, height: 390, tag: "landscape" },
  { width: 1440, height: 900, tag: "text-24", fontSize: 24 },
  { width: 1440, height: 900, tag: "text-32", fontSize: 32 },
];

async function runResponsive(browser) {
  const rows = [];
  for (const config of VIEWPORTS) {
    const view = await open(browser, {
      viewport: { width: config.width, height: config.height },
      fontSize: config.fontSize,
      settle: 800,
    });
    const { page, context, errors } = view;
    await revealAll(page);
    const state = await sectionState(page);

    const extra = await page.evaluate(() => {
      const nav = document.querySelector("header");
      const navRect = nav?.getBoundingClientRect();
      const heroTitle = document.querySelector("[data-svc-hero] h1");
      const heroRect = heroTitle?.getBoundingClientRect();
      const interactive = [...document.querySelectorAll("main a, main button, main summary")]
        .filter((node) => {
          const style = getComputedStyle(node);
          if (style.display === "none" || style.visibility === "hidden") return false;
          const rect = node.getBoundingClientRect();
          return rect.width > 0 && rect.height > 0;
        })
        .map((node) => {
          const rect = node.getBoundingClientRect();
          return {
            tag: node.tagName.toLowerCase(),
            label:
              node.getAttribute("aria-label") ||
              node.textContent?.replace(/\s+/g, " ").trim().slice(0, 48) ||
              "",
            width: Math.round(rect.width),
            height: Math.round(rect.height),
          };
        });
      const compact = document.querySelector('[data-chapter-id="mobile-applications"]');
      const compactTitle = compact?.querySelector("[data-svc-chapter-title]");
      const compactIntro = compact?.querySelector("[data-svc-chapter-intro]");
      const compactLink = compact?.querySelector("[data-svc-chapter-link]");
      return {
        navHeight: navRect ? Math.round(navRect.height) : null,
        heroTitleTop: heroRect ? Math.round(heroRect.top) : null,
        smallestTarget: interactive.sort(
          (a, b) => Math.min(a.width, a.height) - Math.min(b.width, b.height),
        )[0] || null,
        compact: compact
          ? {
              titleTop: compactTitle?.getBoundingClientRect().top,
              introTop: compactIntro?.getBoundingClientRect().top,
              linkWidth: compactLink
                ? Math.round(compactLink.getBoundingClientRect().width)
                : null,
              width: Math.round(compact.getBoundingClientRect().width),
            }
          : null,
      };
    });

    const compact = state.chapters.find((chapter) => chapter.id === "mobile-applications");
    check(state.overflow === false, `${config.tag}: horizontal overflow`);
    check(state.pageWidth <= config.width + 1, `${config.tag}: page width ${state.pageWidth}`);
    check(
      state.chapters.every(
        (chapter) =>
          chapter.titleOverflow === false &&
          chapter.introOverflow === false &&
          (chapter.titleRight === null || chapter.titleRight <= config.width + 1) &&
          (chapter.introRight === null || chapter.introRight <= config.width + 1),
      ),
      `${config.tag}: a chapter heading or intro overflows its measure`,
    );
    check(
      extra.heroTitleTop !== null && extra.heroTitleTop >= 0,
      `${config.tag}: hero title is off-screen (${extra.heroTitleTop})`,
    );
    check(
      extra.smallestTarget && Math.min(extra.smallestTarget.width, extra.smallestTarget.height) >= 24,
      `${config.tag}: interactive target ${JSON.stringify(extra.smallestTarget)}`,
    );
    check(compact?.compact === true, `${config.tag}: compact band missing`);
    check(
      compact && compact.height >= 180 && compact.height <= 620,
      `${config.tag}: compact height ${compact?.height}`,
    );
    check(
      extra.compact && extra.compact.width <= config.width,
      `${config.tag}: compact width ${extra.compact?.width}`,
    );
    if (config.width < 1024) {
      check(
        extra.compact &&
          extra.compact.introTop >= extra.compact.titleTop,
        `${config.tag}: compact band did not stack`,
      );
    }
    check(
      state.sections.faq && state.sections.footer &&
        Math.abs(state.sections.footer.top - state.sections.faq.bottom) <= 2,
      `${config.tag}: FAQ/footer boundary`,
    );
    check(errors.length === 0, `${config.tag}: console ${errors.join(" | ")}`);

    rows.push({ config, pageHeight: state.pageHeight, overflow: state.overflow, extra });

    if (["1920", "1440", "1024-short", "834", "390", "320", "landscape", "text-24", "text-32"].includes(config.tag)) {
      await page.screenshot({
        path: path.join(OUT, `overview-${config.tag}.png`),
        fullPage: true,
      });
    }
    if (["390", "320", "landscape", "text-24", "text-32"].includes(config.tag)) {
      await page.locator('[data-chapter-id="mobile-applications"]').scrollIntoViewIfNeeded();
      await page.waitForTimeout(300);
      await page.screenshot({ path: path.join(OUT, `compact-${config.tag}.png`) });
    }

    await context.close();
  }
  results.responsive = rows;
}

/* ------------------------------------------------------------------- themes */

async function runThemeInteractions(browser) {
  const view = await open(browser, { settle: 900 });
  const { page, context, errors } = view;

  // Live theme change during orbital rotation: the ring geometry must keep
  // advancing and the pearl material must swap without a remount.
  const orbitState = async () =>
    page.evaluate(() => {
      const ring = document.querySelector(
        '[data-orbit-group="front"] [data-orbit-ring]',
      );
      return {
        theme: document.documentElement.classList.contains("dark") ? "dark" : "light",
        d: ring?.getAttribute("d") ?? null,
        stroke: ring ? getComputedStyle(ring).stroke : null,
        frames: Number(
          document.querySelector("[data-svc-orbit-pane]")?.dataset.orbitFrames || 0,
        ),
      };
    });
  const orbitBefore = await orbitState();
  await page.waitForTimeout(420);
  const orbitMoving = await orbitState();
  check(orbitBefore.d !== orbitMoving.d, "themes: orbit geometry did not advance");
  await switchThemeInPlace(page, "dark");
  await page.waitForTimeout(1000);
  const orbitDark = await orbitState();
  check(orbitDark.theme === "dark", "themes: orbit theme did not change");
  check(
    orbitDark.stroke === "rgb(255, 255, 255)",
    `themes: orbit material ${orbitDark.stroke}`,
  );
  check(orbitDark.d !== orbitMoving.d, "themes: orbit stopped through the theme change");
  await switchThemeInPlace(page, "light");
  await page.waitForTimeout(900);
  const orbitLight = await orbitState();
  check(orbitLight.theme === "light", "themes: orbit did not return to light");

  // Expand a capability, select a process stage and open a FAQ answer, then
  // switch the real theme control and verify each state survives.
  await page.locator('[data-chapter-id="brand-design"] [data-svc-cap-toggle]').nth(1).click();
  await page.waitForTimeout(420);
  await page.locator("[data-proc-tab]").nth(2).click();
  await page.waitForTimeout(420);
  await page.locator("[data-service-faq]").scrollIntoViewIfNeeded();
  await page.waitForTimeout(1200);
  await page.locator("[data-faq-summary]").nth(1).click();
  await page.waitForTimeout(450);

  const before = await page.evaluate(() => ({
    activeCap: document.querySelector('[data-svc-cap-toggle][aria-expanded="true"]')?.textContent?.trim(),
    activeStage: document.querySelector("[data-proc-panel][data-active='true']")?.getAttribute(
      "data-proc-stage-id",
    ),
    openFaq: [...document.querySelectorAll("[data-faq-item]")].filter((node) => node.open).length,
  }));

  await switchThemeInPlace(page, "dark");
  await page.waitForTimeout(900);

  const state = await page.evaluate(() => {
    const pageRoot = document.querySelector("[data-services-page]");
    const faq = document.querySelector("[data-service-faq]");
    return {
      theme: document.documentElement.classList.contains("dark") ? "dark" : "light",
      pageBg: getComputedStyle(pageRoot).backgroundColor,
      faqBg: getComputedStyle(faq).backgroundColor,
      activeCap: document.querySelector('[data-svc-cap-toggle][aria-expanded="true"]')?.textContent?.trim(),
      activeStage: document.querySelector("[data-proc-panel][data-active='true']")?.getAttribute(
        "data-proc-stage-id",
      ),
      activeTabs: document.querySelectorAll("[data-proc-tab][aria-selected='true']").length,
      activePanels: document.querySelectorAll("[data-proc-panel][data-active='true']").length,
      openFaq: [...document.querySelectorAll("[data-faq-item]")].filter((node) => node.open).length,
    };
  });
  check(state.theme === "dark", `themes: did not switch to dark (${state.theme})`);
  check(Boolean(state.activeCap), "themes: expanded capability was lost");
  check(Boolean(state.activeStage), "themes: process selection was lost");
  check(state.activeTabs === 1, `themes: active process tabs ${state.activeTabs}`);
  check(state.activePanels === 1, `themes: active process panels ${state.activePanels}`);
  check(state.openFaq === 1, `themes: open FAQ rows ${state.openFaq}`);
  check(errors.length === 0, `themes: console ${errors.join(" | ")}`);
  await page.screenshot({ path: path.join(OUT, "theme-mid-interaction-dark.png") });

  await page.locator('[data-chapter-id="brand-design"]').scrollIntoViewIfNeeded();
  await page.waitForTimeout(500);
  await page.screenshot({ path: path.join(OUT, "theme-dark-chapter.png") });

  // Navigate to a service detail and back while dark, then switch to light.
  await page.evaluate(() =>
    document
      .querySelector('[data-chapter-id="ui-ux-design"] [data-svc-chapter-link]')
      ?.click(),
  );
  await page.waitForURL("**/services/ui-ux-design", { timeout: 30000 });
  const detail = await page.evaluate(() => ({
    theme: document.documentElement.classList.contains("dark") ? "dark" : "light",
    detail: Boolean(document.querySelector("[data-service-detail]")),
  }));
  await page.goBack({ waitUntil: "networkidle" });
  await page.waitForTimeout(900);
  const back = await page.evaluate(() => ({
    theme: document.documentElement.classList.contains("dark") ? "dark" : "light",
    faqs: document.querySelectorAll("[data-service-faq]").length,
    visibleFaqs: [...document.querySelectorAll("[data-service-faq]")].filter(
      (node) => node.getBoundingClientRect().height > 0,
    ).length,
    chapters: document.querySelectorAll("[data-svc-chapter]").length,
  }));
  check(detail.detail && detail.theme === "dark", "themes: detail route lost the theme");
  check(back.theme === "dark", "themes: Back lost the theme");
  check(back.visibleFaqs === 1, `themes: visible FAQ after Back ${back.visibleFaqs}`);
  check(back.chapters === 7, `themes: chapters after Back ${back.chapters}`);

  await switchTheme(page, "light");
  check(
    (await page.evaluate(() => document.documentElement.classList.contains("dark"))) === false,
    "themes: did not return to light",
  );

  results.theme = {
    orbit: { before: orbitBefore, moving: orbitMoving, dark: orbitDark, light: orbitLight },
    before,
    state,
    detail,
    back,
  };
  await context.close();
}

/* --------------------------------------------------------------- navigation */

async function runNavigation(browser) {
  const routes = [];
  for (const slug of UNIQUE_ROUTES) {
    const view = await open(browser, { path: `/services/${slug}`, settle: 400 });
    routes.push({
      slug,
      status: view.status,
      detail: (await view.page.locator("[data-service-detail]").count()) === 1,
      errors: view.errors,
    });
    check(view.status === 200, `routes:${slug} status ${view.status}`);
    check(
      (await view.page.locator("[data-service-detail]").count()) === 1,
      `routes:${slug} detail missing`,
    );
    await view.context.close();
  }

  const anchors = [];
  for (const id of CHAPTERS) {
    const view = await open(browser, { path: `/services#${id}`, settle: 900 });
    const info = await view.page.evaluate((chapterId) => {
      const node = document.getElementById(chapterId);
      const rect = node?.getBoundingClientRect();
      return {
        found: Boolean(node),
        top: rect ? Math.round(rect.top) : null,
        duplicates: document.querySelectorAll(`[id="${chapterId}"]`).length,
        compact: node?.dataset.layout === "compact",
      };
    }, id);
    anchors.push({ id, ...info });
    check(info.found && info.top !== null && info.top >= 56 && info.top <= 220, `anchors:${id} clearance ${info.top}`);
    check(info.duplicates === 1, `anchors:${id} duplicate ids ${info.duplicates}`);
    await view.context.close();
  }

  const view = await open(browser, { settle: 800 });
  const { page, context, errors } = view;
  const hrefs = await page.evaluate(() => ({
    proof: [...document.querySelectorAll("[data-proof-link]")].map((node) => node.getAttribute("href")),
    faq: [...document.querySelectorAll("[data-faq-link]")].map((node) => node.getAttribute("href")),
    footer: [...document.querySelectorAll("footer a[href^='/']")].map((node) => node.getAttribute("href")),
  }));
  check(
    hrefs.proof.join(",") === "/work/right-sight,/work/dipakkhik,/work/project-we",
    `routes: proof links ${hrefs.proof.join(",")}`,
  );
  check(hrefs.faq.includes("/work"), `routes: FAQ /work link ${hrefs.faq.join(",")}`);
  const uniqueFooter = [...new Set(hrefs.footer)];
  const footerStatuses = {};
  for (const href of uniqueFooter) {
    const response = await context.request.get(new URL(href, BASE).href);
    footerStatuses[href] = response.status();
    check(response.status() < 400, `routes: footer ${href} status ${response.status()}`);
  }

  const missing = await open(browser, { path: "/services/not-a-real-service", settle: 300 });
  check(missing.status === 404, `routes: invalid slug status ${missing.status}`);
  await missing.context.close();

  await page.evaluate(() =>
    document
      .querySelector('[data-chapter-id="ui-ux-design"] [data-svc-chapter-link]')
      ?.click(),
  );
  await page.waitForURL("**/services/ui-ux-design", { timeout: 30000 });
  await page.goBack({ waitUntil: "networkidle" });
  await page.waitForTimeout(800);
  const restored = await page.evaluate(() => ({
    hero: document.querySelectorAll("[data-svc-hero]").length,
    chapters: document.querySelectorAll("[data-svc-chapter]").length,
    visibleChapters: [...document.querySelectorAll("[data-svc-chapter]")].filter(
      (node) => node.getBoundingClientRect().height > 0,
    ).length,
  }));
  check(restored.hero === 1, `routes: hero after Back ${restored.hero}`);
  check(restored.chapters === 7 && restored.visibleChapters === 7, `routes: chapters after Back ${restored.chapters}/${restored.visibleChapters}`);
  check(errors.length === 0, `routes: console ${errors.join(" | ")}`);

  results.navigation = { routes, anchors, hrefs: { ...hrefs, footerStatuses }, restored };
  await context.close();
}

/* --------------------------------------------------------------------- a11y */

async function runA11y(browser) {
  const view = await open(browser, { settle: 900 });
  const { page, context, errors } = view;
  await revealAll(page);

  const structure = await page.evaluate(() => {
    const headingOrder = [...document.querySelectorAll("main h1, main h2, main h3, main h4")].map(
      (node) => ({ tag: node.tagName, text: node.textContent.replace(/\s+/g, " ").trim().slice(0, 60) }),
    );
    const focusables = [...document.querySelectorAll("main a, main button, main summary")].filter(
      (node) => node.getBoundingClientRect().height > 0,
    );
    return {
      h1: document.querySelectorAll("main h1").length,
      headingOrder,
      focusables: focusables.length,
      collapsedFocusable: [...document.querySelectorAll("[data-svc-cap-panel-wrap]")].filter(
        (node) =>
          node.getAttribute("data-open") !== "true" &&
          node.querySelector("a, button, input, select, textarea"),
      ).length,
    };
  });

  check(structure.h1 === 1, `a11y: h1 count ${structure.h1}`);
  check(structure.collapsedFocusable === 0, `a11y: ${structure.collapsedFocusable} collapsed panels keep focusable content`);

  // Keyboard focus ring: tab until a chapter link is focused.
  let focus = null;
  for (let index = 0; index < 30; index += 1) {
    await page.keyboard.press("Tab");
    focus = await page.evaluate(() => {
      const node = document.activeElement;
      if (!node || node === document.body) return null;
      const style = getComputedStyle(node);
      return {
        tag: node.tagName.toLowerCase(),
        label: node.getAttribute("aria-label") || node.textContent?.replace(/\s+/g, " ").trim().slice(0, 40),
        focusVisible: node.matches(":focus-visible"),
        outline: `${style.outlineWidth} ${style.outlineStyle} ${style.outlineColor}`,
        shadow: style.boxShadow,
      };
    });
    if (focus && focus.focusVisible && (focus.outline !== "0px none rgb(0, 0, 0)" || focus.shadow !== "none")) break;
  }
  check(Boolean(focus?.focusVisible), `a11y: no visible keyboard focus (${JSON.stringify(focus)})`);

  const contrast = await page.evaluate(() => {
    const parse = (value) => {
      const match = value.match(/rgba?\(([^)]+)\)/);
      if (!match) return null;
      const parts = match[1].split(/[ ,/]+/).map(Number);
      return { r: parts[0], g: parts[1], b: parts[2], a: parts[3] ?? 1 };
    };
    const lum = ({ r, g, b }) => {
      const channel = (value) => {
        const c = value / 255;
        return c <= 0.03928 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4;
      };
      return 0.2126 * channel(r) + 0.7152 * channel(g) + 0.0722 * channel(b);
    };
    const background = (node) => {
      let current = node;
      while (current) {
        const color = parse(getComputedStyle(current).backgroundColor);
        if (color && color.a > 0.9) return color;
        current = current.parentElement;
      }
      return { r: 255, g: 255, b: 255, a: 1 };
    };
    const ratio = (a, b) => {
      const l1 = lum(a);
      const l2 = lum(b);
      const light = Math.max(l1, l2);
      const dark = Math.min(l1, l2);
      return +((light + 0.05) / (dark + 0.05)).toFixed(2);
    };
    const sample = (selector) => {
      const node = document.querySelector(selector);
      if (!node) return null;
      const color = parse(getComputedStyle(node).color);
      if (!color) return null;
      return {
        selector,
        color: getComputedStyle(node).color,
        background: background(node),
        ratio: ratio(color, background(node)),
        size: parseFloat(getComputedStyle(node).fontSize),
      };
    };
    return [
      sample('[data-chapter-id="brand-design"] [data-svc-chapter-intro]'),
      sample("[data-faq-answer-inner] p"),
      sample("[data-faq-caption]"),
      sample("[data-proc-support]"),
    ].filter(Boolean);
  });
  contrast.forEach((item) => {
    check(
      item.ratio >= 4.5 || (item.size >= 24 && item.ratio >= 3),
      `a11y: contrast ${item.selector} ${item.ratio}`,
    );
  });

  // Accessible names on every link/button in the accessibility tree.
  const client = await context.newCDPSession(page);
  await client.send("Accessibility.enable");
  const { nodes } = await client.send("Accessibility.getFullAXTree");
  const interactive = nodes.filter((node) =>
    ["link", "button", "tab", "summary"].includes(node.role?.value),
  );
  const unnamed = interactive.filter((node) => !node.name?.value);
  check(unnamed.length === 0, `a11y: ${unnamed.length} unnamed interactive nodes`);

  results.a11y = {
    structure,
    focus,
    contrast,
    ax: { interactive: interactive.length, unnamed: unnamed.length },
  };
  check(errors.length === 0, `a11y: console ${errors.join(" | ")}`);
  await context.close();

  // Reduced motion.
  const reduced = await open(browser, { reduced: true, settle: 1000 });
  const reducedState = await reduced.page.evaluate(() => ({
    motion: document.querySelector("[data-faq-grid]")?.getAttribute("data-faq-motion") ?? null,
    chapterVisible: [...document.querySelectorAll("[data-svc-chapter]")].every(
      (node) => Number(getComputedStyle(node.querySelector("[data-svc-chapter-title]")).opacity) > 0.99,
    ),
    faqRows: document.querySelectorAll("[data-faq-item]").length,
    transform: getComputedStyle(document.querySelector("[data-svc-chapter-media]")).transform,
  }));
  check(reducedState.motion === "off", `a11y reduced: FAQ motion ${reducedState.motion}`);
  check(reducedState.chapterVisible, "a11y reduced: chapter hidden");
  check(reducedState.transform === "none" || reducedState.transform === "matrix(1, 0, 0, 1, 0, 0)", `a11y reduced: artwork transform ${reducedState.transform}`);
  await reduced.page.screenshot({ path: path.join(OUT, "reduced-motion.png"), fullPage: true });
  results.reduced = reducedState;
  await reduced.context.close();

  // No JavaScript.
  const nojs = await open(browser, { javaScriptEnabled: false, settle: 800 });
  const nojsState = await nojs.page.evaluate(() => ({
    chapters: document.querySelectorAll("[data-svc-chapter]").length,
    compact: document.querySelector('[data-chapter-id="mobile-applications"]')?.getAttribute("data-layout") ?? null,
    images: [...document.querySelectorAll("[data-svc-chapter-media] img")].map(
      (img) => img.complete && img.naturalWidth > 0,
    ),
    faqRows: document.querySelectorAll("[data-faq-item]").length,
    faqOpen: document.querySelector("[data-faq-item]")?.open ?? null,
    faqText: document.querySelector("[data-service-faq]")?.textContent?.includes("six published service areas"),
    overflow: document.documentElement.scrollWidth - window.innerWidth,
  }));
  check(nojsState.chapters === 7, `a11y nojs: chapters ${nojsState.chapters}`);
  check(nojsState.compact === "compact", "a11y nojs: compact band missing");
  check(nojsState.images.every(Boolean), "a11y nojs: artwork failed to load");
  check(nojsState.faqRows === 3 && nojsState.faqOpen === true, "a11y nojs: FAQ is not native");
  check(nojsState.faqText === true, "a11y nojs: FAQ answer missing");
  check(nojsState.overflow <= 1, `a11y nojs: overflow ${nojsState.overflow}`);
  await nojs.page.screenshot({ path: path.join(OUT, "no-javascript.png"), fullPage: true });
  results.nojs = nojsState;
  await nojs.context.close();

  // Print: lazy artwork must have loaded, not merely been un-hidden.
  const print = await open(browser, { settle: 900 });
  await revealAll(print.page);
  await print.page.emulateMedia({ media: "print" });
  await print.page.waitForTimeout(700);
  const printState = await print.page.evaluate(() => ({
    images: [...document.querySelectorAll("[data-svc-chapter-media] img")].map(
      (img) => ({ loaded: img.complete && img.naturalWidth > 0, height: img.getBoundingClientRect().height }),
    ),
    faqAnswers: [...document.querySelectorAll("[data-faq-answer]")].map(
      (node) => node.getBoundingClientRect().height,
    ),
    faqIcons: [...document.querySelectorAll("[data-faq-icon]")].map(
      (node) => getComputedStyle(node).display,
    ),
    overflow: document.documentElement.scrollWidth - window.innerWidth,
  }));
  check(printState.images.every((image) => image.loaded && image.height > 0), "a11y print: artwork did not load");
  check(printState.faqAnswers.every((height) => height > 0), `a11y print: FAQ answers ${printState.faqAnswers.join(",")}`);
  check(printState.faqIcons.every((display) => display === "none"), "a11y print: FAQ controls remain visible");
  check(printState.overflow <= 1, `a11y print: overflow ${printState.overflow}`);
  await print.page.screenshot({ path: path.join(OUT, "print.png"), fullPage: true });
  results.print = printState;
  await print.context.close();
}

/* --------------------------------------------------------------------- main */

(async () => {
  fs.mkdirSync(OUT, { recursive: true });
  const browser = await chromium.launch(launchOptions());
  try {
    await runOverview(browser);
    await runResponsive(browser);
    await runThemeInteractions(browser);
    await runNavigation(browser);
    await runA11y(browser);
  } finally {
    await browser.close();
  }

  fs.writeFileSync(path.join(OUT, "report.json"), JSON.stringify(results, null, 2));
  console.log(JSON.stringify({ failures: results.failures }, null, 1));
  if (results.failures.length > 0) process.exitCode = 1;
})().catch((error) => {
  console.error(error);
  process.exitCode = 1;
});
