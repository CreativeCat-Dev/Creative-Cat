/*
 * DEL-SVC-A4.4 - "Curiosity is welcome." / Services FAQ verification.
 *
 * Read-only checks against a running site. Covers Services placement and the
 * production transition when testimonials are absent, the approved copy and the
 * published-only content boundary, the native disclosure contract, one-at-a-time
 * animation and rapid recovery, keyboard/touch, focus restoration, themes,
 * responsive layouts, enlarged text, reduced motion, no JavaScript, print,
 * destination resolution, lifecycle cleanup, frame pacing and optional evidence.
 *
 * Modes:
 *   FAQ_EXPECT=fixtures  development build; testimonials fixtures present
 *   FAQ_EXPECT=empty     fresh production build; testimonials absent
 *
 * Usage:
 *   HERO_BASE_URL=http://localhost:3000/ node tests/e2e/services-faq.js
 *   FAQ_EXPECT=empty HERO_BASE_URL=http://localhost:3100/ node tests/e2e/services-faq.js
 *
 * Recording (optional):
 *   FFMPEG_PATH=C:/path/to/ffmpeg.exe node tests/e2e/services-faq.js
 *
 * Artefacts are written to `tests/.local/out/services-faq/` by default; set
 * FAQ_OUT to keep a separate run.
 */

const fs = require("node:fs");
const path = require("node:path");
const { execFileSync } = require("node:child_process");
const { chromium, launchOptions } = require("../lib/playwright");
const { out } = require("../lib/paths");

const BASE = process.env.HERO_BASE_URL || "http://localhost:3000/";
const OUT = out(process.env.FAQ_OUT || "services-faq");
const MODE = (process.env.FAQ_EXPECT || "fixtures").toLowerCase();
const FFMPEG = process.env.FFMPEG_PATH;

const EYEBROW = "GOOD QUESTIONS. CLEAR ANSWERS.";
const HEADING = "Curiosity is welcome.";
const SUPPORT =
  "A few things you might want to know before we create something together.";
const CAPTION = "STAY CURIOUS / KEEP CREATING";

const PUBLISHED = [
  {
    id: "faq-services-offered",
    question: "What services does Creative Cat offer?",
  },
  {
    id: "faq-previous-work",
    question: "Can I explore your previous work?",
  },
  {
    id: "faq-specific-service",
    question: "Can I explore a specific service?",
  },
];

const failures = [];
const results = { mode: MODE, base: BASE };

function check(condition, message) {
  if (!condition) {
    failures.push(message);
    console.log(`FAIL ${message}`);
  }
}

async function open(browser, options = {}) {
  const context = await browser.newContext({
    viewport: options.viewport || { width: 1440, height: 900 },
    deviceScaleFactor: 1,
    reducedMotion: options.reduced ? "reduce" : "no-preference",
    javaScriptEnabled: options.javaScriptEnabled ?? true,
    colorScheme: options.colorScheme || "light",
    hasTouch: options.hasTouch ?? false,
    isMobile: options.isMobile ?? false,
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
    const text = message.text();
    // Pre-existing DEL-STUDIO dark-theme hydration warning; recorded by the
    // testimonial suite and unrelated to this section.
    if (
      /hydrated but some attributes of the server rendered HTML/i.test(text) &&
      text.includes("data-theme")
    ) {
      return;
    }
    errors.push(text);
  });

  const url = new URL(options.path || "", BASE).toString();
  const response = await page.goto(url, { waitUntil: "networkidle" });
  if (options.javaScriptEnabled !== false) {
    await page.evaluate(() => document.fonts.ready).catch(() => {});
  }
  await page.waitForTimeout(options.settle ?? 1200);

  return { context, page, errors, status: response?.status() ?? 0 };
}

const READ = () => {
  const main = document.querySelector("main[data-services-page]");
  const section = document.querySelector("[data-service-faq]");
  const footer = document.querySelector("footer");
  const nodes = main ? [...main.children] : [];
  const order = nodes.map((node) => {
    if (node.matches("[data-svc-hero], [data-svc-hero-motion]")) return "hero";
    if (node.matches("[data-svc-shell], [data-svc-chapters]")) return "chapters";
    if (node.matches("[data-service-process]")) return "process";
    if (node.matches("[data-service-proof]")) return "proof";
    if (node.matches("[data-testimonials]")) return "testimonials";
    if (node.matches("[data-service-faq]")) return "faq";
    return `other:${node.tagName.toLowerCase()}`;
  });

  const box = (element) => {
    if (!element) return null;
    const rect = element.getBoundingClientRect();
    return {
      top: +(rect.top + window.scrollY).toFixed(1),
      bottom: +(rect.bottom + window.scrollY).toFixed(1),
      left: +rect.left.toFixed(1),
      right: +rect.right.toFixed(1),
      width: +rect.width.toFixed(1),
      height: +rect.height.toFixed(1),
    };
  };

  const style = (element) => (element ? getComputedStyle(element) : null);
  const sectionStyle = style(section);
  const grid = section?.querySelector("[data-faq-grid]");
  const gridStyle = style(grid);
  const intro = section?.querySelector("[data-faq-intro]");
  const list = section?.querySelector("[data-faq-list]");
  const title = section?.querySelector("[data-faq-title]");
  const support = section?.querySelector("[data-faq-support]");
  const caption = section?.querySelector("[data-faq-caption]");
  const firstQuestion = section?.querySelector("[data-faq-question]");
  const firstAnswerParagraph = section?.querySelector(
    "[data-faq-answer-inner] p",
  );

  const rows = section
    ? [...section.querySelectorAll("[data-faq-item]")].map((details) => {
        const summary = details.querySelector("[data-faq-summary]");
        const question = details.querySelector("[data-faq-question]");
        const index = details.querySelector("[data-faq-index]");
        const icon = details.querySelector("[data-faq-icon]");
        const answer = details.querySelector("[data-faq-answer]");
        const link = details.querySelector("[data-faq-link]");
        const boxRect = box(details);
        return {
          id: details.id,
          open: details.open,
          state: details.dataset.faqState,
          height: boxRect?.height ?? 0,
          summaryHeight: box(summary)?.height ?? 0,
          question: question?.textContent?.trim() ?? "",
          index: index?.textContent?.trim() ?? "",
          answerText: answer?.textContent?.replace(/\s+/g, " ").trim() ?? "",
          link: link
            ? {
                href: link.getAttribute("href"),
                text: link.textContent?.trim() ?? "",
              }
            : null,
          iconBg: icon ? style(icon)?.backgroundColor : null,
          iconColor: icon ? style(icon)?.color : null,
          inlineHeight: answer?.style.height ?? "",
          nestedInteractive:
            summary?.querySelectorAll("a, button, input, select, textarea")
              .length ?? 0,
        };
      })
    : [];

  const html = document.body.innerHTML;

  return {
    order,
    present: Boolean(section),
    theme: document.documentElement.classList.contains("dark")
      ? "dark"
      : "light",
    pageHeight: Math.round(document.documentElement.scrollHeight),
    overflow:
      document.documentElement.scrollWidth >
      document.documentElement.clientWidth + 1,
    section: box(section),
    proof: box(document.querySelector("[data-service-proof]")),
    testimonials: box(document.querySelector("[data-testimonials]")),
    footer: box(footer),
    sectionBg: sectionStyle?.backgroundColor ?? "",
    sectionColor: sectionStyle?.color ?? "",
    eyebrow: section?.querySelector("[data-faq-eyebrow]")?.textContent?.trim() ?? "",
    title: title?.textContent?.replace(/\s+/g, " ").trim() ?? "",
    titleSize: title ? style(title)?.fontSize : null,
    support: support?.textContent?.replace(/\s+/g, " ").trim() ?? "",
    caption: caption?.textContent?.replace(/\s+/g, " ").trim() ?? "",
    questionSize: firstQuestion ? style(firstQuestion)?.fontSize : null,
    answerSize: firstAnswerParagraph
      ? style(firstAnswerParagraph)?.fontSize
      : null,
    grid: grid
      ? {
          width: box(grid)?.width ?? 0,
          columns: gridStyle?.gridTemplateColumns ?? "",
          gap: gridStyle ? Number.parseFloat(gridStyle.columnGap) : 0,
          introWidth: box(intro)?.width ?? 0,
          listWidth: box(list)?.width ?? 0,
        }
      : null,
    rows,
    pendingQuestions: [
      "How do you approach a creative project?",
      "How much does a project cost?",
      "How long does a project take?",
      "How can I start a conversation?",
    ].map((question) => html.includes(question)),
    pendingFragments: [
      "No pricing policy",
      "No engagement-duration",
      "working contact channel",
      "Creative Thread copy has not been confirmed",
    ].map((fragment) => html.includes(fragment)),
    triggers: window.__serviceFaq?.triggers?.() ?? null,
    total: window.__serviceFaq?.total?.() ?? null,
  };
};

async function hideChrome(page) {
  await page
    .evaluate(() => {
      const header = document.querySelector("header[data-surface]");
      if (header) header.style.visibility = "hidden";
      const portal = document.querySelector("nextjs-portal");
      if (portal) portal.style.display = "none";
    })
    .catch(() => {});
}

async function scrollToFaq(page, offset = 80) {
  await page.evaluate((gap) => {
    const section = document.querySelector("[data-service-faq]");
    if (!section) return;
    const top = section.getBoundingClientRect().top + window.scrollY - gap;
    const lenis = window.__heroLenis?.instance?.();
    if (lenis) lenis.scrollTo(top, { immediate: true, force: true });
    else window.scrollTo({ top, behavior: "instant" });
  }, offset);
  await page.waitForTimeout(900);
}

async function captureSection(page, name) {
  await hideChrome(page);
  await page.locator("[data-service-faq]").screenshot({
    path: path.join(OUT, name),
  });
  // Playwright can leave a tall element screenshot at a different scroll
  // offset. Restore the section before the next interaction.
  await scrollToFaq(page);
  await page.waitForTimeout(250);
}

async function waitForRows(page, expected) {
  await page
    .waitForFunction(
      (wanted) => {
        const rows = [...document.querySelectorAll("[data-faq-item]")];
        return (
          rows.length === wanted.length &&
          rows.every((row, index) => row.open === wanted[index]) &&
          rows.every((row) => row.dataset.faqState !== "opening" && row.dataset.faqState !== "closing")
        );
      },
      expected,
      { timeout: 5000 },
    )
    .catch(() => {});
}

async function measurePacing(page, top, tag) {
  const from = Math.max(0, top.top - 300);
  const to = Math.min(top.max, top.top + top.height + 200);

  await page.evaluate((value) => {
    const lenis = window.__heroLenis?.instance?.();
    if (lenis) lenis.scrollTo(value, { immediate: true, force: true });
    else window.scrollTo({ top: value, behavior: "instant" });
  }, from);
  await page.waitForTimeout(700);

  const samples = await page.evaluate(
    ({ frameCount, fromY, toY }) =>
      new Promise((resolve) => {
        const collected = [];
        let last = performance.now();
        let count = 0;
        window.scrollTo({ top: fromY, behavior: "instant" });
        const tick = (now) => {
          collected.push(now - last);
          last = now;
          const progress = Math.min(1, count / frameCount);
          window.scrollTo({
            top: fromY + (toY - fromY) * progress,
            behavior: "instant",
          });
          count += 1;
          if (count < frameCount) requestAnimationFrame(tick);
          else resolve(collected);
        };
        requestAnimationFrame(tick);
      }),
    { frameCount: 240, fromY: from, toY: to },
  );

  const sorted = [...samples].sort((a, b) => a - b);
  const median = sorted[Math.floor(sorted.length * 0.5)];
  const p95 = sorted[Math.floor(sorted.length * 0.95)];
  const dropped = samples.filter((value) => value > 20).length;

  check(median < 20, `${tag}: median frame ${median.toFixed(2)}ms`);
  check(p95 < 50, `${tag}: p95 frame ${p95.toFixed(2)}ms`);

  return {
    pageHeight: Math.round(top.max + 900),
    sectionHeight: +top.height.toFixed(1),
    window: {
      from: Math.round(from),
      to: Math.round(to),
      distance: Math.round(to - from),
    },
    medianMs: +median.toFixed(2),
    p95Ms: +p95.toFixed(2),
    dropped,
    samples: samples.length,
    note: "JavaScript frame pacing only; not GPU timing.",
  };
}

function checkOrder(state, tag, withTestimonials) {
  const expected = withTestimonials
    ? ["hero", "chapters", "process", "proof", "testimonials", "faq"]
    : ["hero", "chapters", "process", "proof", "faq"];
  check(
    state.order.length === expected.length &&
      state.order.every((item, index) => item === expected[index]),
    `${tag}: services order ${state.order.join(" > ")}`,
  );
}

function checkCopy(state, tag) {
  check(
    state.eyebrow.toUpperCase() === EYEBROW,
    `${tag}: eyebrow "${state.eyebrow}"`,
  );
  check(state.title === HEADING, `${tag}: title "${state.title}"`);
  check(state.support === SUPPORT, `${tag}: support "${state.support}"`);
  check(
    state.caption.toUpperCase() === CAPTION,
    `${tag}: caption "${state.caption}"`,
  );
}

function checkPublishedSet(state, tag) {
  check(state.rows.length === 3, `${tag}: ${state.rows.length} published rows`);
  PUBLISHED.forEach((expected, index) => {
    const row = state.rows[index];
    check(Boolean(row), `${tag}: row ${index} missing`);
    if (!row) return;
    check(row.id === expected.id, `${tag}: row ${index} id ${row.id}`);
    check(
      row.question === expected.question,
      `${tag}: row ${index} question "${row.question}"`,
    );
    check(row.index === String(index + 1).padStart(2, "0"), `${tag}: row ${index} number ${row.index}`);
    check(row.nestedInteractive === 0, `${tag}: row ${index} nests an interactive control in its summary`);
  });

  check(
    state.rows[0]?.open === true &&
      state.rows[1]?.open === false &&
      state.rows[2]?.open === false,
    `${tag}: initial accordion state is not [open, closed, closed]`,
  );
  check(
    state.rows[0]?.state === "open" &&
      state.rows[1]?.state === "closed" &&
      state.rows[2]?.state === "closed",
    `${tag}: initial state attributes are wrong`,
  );

  check(
    state.pendingQuestions.every((visible) => visible === false),
    `${tag}: a pending question is in the public HTML`,
  );
  check(
    state.pendingFragments.every((visible) => visible === false),
    `${tag}: a pending reason or owner note is in the public HTML`,
  );

  const visibleText = [
    state.eyebrow,
    state.title,
    state.support,
    ...state.rows.map((row) => `${row.question} ${row.answerText}`),
  ]
    .join(" ")
    .toLowerCase();
  [
    "guarantee",
    "unlimited revision",
    "free consultation",
    "refund",
    "response time",
    "maintenance",
    "partnership",
    "native app",
    "minimum budget",
  ].forEach((claim) => {
    check(!visibleText.includes(claim), `${tag}: unsupported claim "${claim}"`);
  });
}

async function runFixtures(browser) {
  const tag = "dev";
  const view = await open(browser, { path: "/services" });
  const { page, errors } = view;
  check(view.status === 200, `${tag}: status ${view.status}`);

  // Read the trigger contract before any scroll so the entrance is still live.
  const mount = await page.evaluate(() => ({
    triggers: window.__serviceFaq?.triggers?.() ?? null,
    total: window.__serviceFaq?.total?.() ?? null,
    titleOpacity: getComputedStyle(
      document.querySelector("[data-faq-title]"),
    ).opacity,
    rowOpacity: getComputedStyle(
      document.querySelector("[data-faq-row]"),
    ).opacity,
  }));
  check(mount.triggers === 1, `${tag}: ${mount.triggers} section triggers at mount`);
  check(
    typeof mount.total === "number" && mount.total === 11,
    `${tag}: ${mount.total} total triggers at mount (expected 11)`,
  );
  check(mount.titleOpacity === "0", `${tag}: entrance did not stage the title`);
  check(mount.rowOpacity === "0", `${tag}: entrance did not stage the rows`);

  const neighbors = await page.evaluate(() => ({
    processTabs: document.querySelectorAll("[data-proc-tab]").length,
    processActive: document.querySelectorAll('[data-proc-tab][data-active="true"]').length,
    proofItems: document.querySelectorAll("[data-proof-item]").length,
    proofLinks: [...document.querySelectorAll("[data-proof-link]")].map((link) =>
      link.getAttribute("href"),
    ),
    proofTriggers: window.__serviceProof?.triggers?.() ?? null,
    testimonialCards: document.querySelectorAll("[data-tt-card]").length,
    testimonyFixture:
      document.querySelector("[data-testimonials]")?.getAttribute("data-tt-fixture") ?? null,
  }));
  check(neighbors.processTabs === 5, `${tag}: process tabs ${neighbors.processTabs}`);
  check(neighbors.processActive === 1, `${tag}: active process tabs ${neighbors.processActive}`);
  check(neighbors.proofItems === 3, `${tag}: proof items ${neighbors.proofItems}`);
  check(
    neighbors.proofLinks.join(",") ===
      "/work/right-sight,/work/dipakkhik,/work/project-we",
    `${tag}: proof links ${neighbors.proofLinks.join(",")}`,
  );
  check(neighbors.proofTriggers === 1, `${tag}: proof triggers ${neighbors.proofTriggers}`);
  check(neighbors.testimonialCards === 3, `${tag}: testimonial cards ${neighbors.testimonialCards}`);
  check(neighbors.testimonyFixture === "true", `${tag}: testimonial fixture gate`);
  results.neighbors = neighbors;

  await scrollToFaq(page);
  const state = await page.evaluate(READ);
  check(state.present, `${tag}: FAQ section missing`);
  checkOrder(state, tag, true);
  checkCopy(state, tag);
  checkPublishedSet(state, tag);
  check(state.overflow === false, `${tag}: horizontal overflow`);
  check(
    state.section && state.section.height >= 650 && state.section.height <= 850,
    `${tag}: section height ${state.section?.height}`,
  );
  check(state.grid?.width === 1200, `${tag}: measure ${state.grid?.width}`);
  check(
    state.grid && state.grid.gap >= 64 && state.grid.gap <= 96,
    `${tag}: column gap ${state.grid?.gap}`,
  );
  check(
    state.grid && Math.abs(state.grid.introWidth / state.grid.width - 0.38) < 0.035,
    `${tag}: left column share ${(state.grid?.introWidth / state.grid?.width).toFixed(3)}`,
  );
  check(
    state.titleSize && Number.parseFloat(state.titleSize) >= 64 && Number.parseFloat(state.titleSize) <= 80,
    `${tag}: heading size ${state.titleSize}`,
  );
  check(
    state.questionSize &&
      Number.parseFloat(state.questionSize) >= 18 &&
      Number.parseFloat(state.questionSize) <= 22,
    `${tag}: question size ${state.questionSize}`,
  );
  check(
    state.answerSize &&
      Number.parseFloat(state.answerSize) >= 15 &&
      Number.parseFloat(state.answerSize) <= 16.5,
    `${tag}: answer size ${state.answerSize}`,
  );
  check(
    state.rows[1] && state.rows[1].height >= 64 && state.rows[1].height <= 76,
    `${tag}: collapsed row height ${state.rows[1]?.height}`,
  );
  check(
    state.rows.every((row) => row.summaryHeight >= 44),
    `${tag}: an interactive row is under 44px`,
  );
  check(
    state.testimonials && state.section && state.section.top >= state.testimonials.bottom - 1,
    `${tag}: FAQ overlaps the testimonial section`,
  );
  check(
    state.section && state.footer && state.section.bottom <= state.footer.top + 1,
    `${tag}: FAQ runs past the footer`,
  );
  check(state.rows[0]?.link === null, `${tag}: first row invented a destination`);
  check(
    state.rows[1]?.link?.href === "/work" &&
      state.rows[1]?.link?.text === "Explore the work",
    `${tag}: evidence destination ${JSON.stringify(state.rows[1]?.link)}`,
  );

  // Entrance completes after scrolling; row copy is visible and static.
  await page
    .waitForFunction(
      () =>
        [...document.querySelectorAll("[data-faq-row]")].every(
          (row) => getComputedStyle(row).opacity === "1",
        ),
      null,
      { timeout: 6000 },
    )
    .catch(() => {});
  const entered = await page.evaluate(() => ({
    titleOpacity: getComputedStyle(
      document.querySelector("[data-faq-title]"),
    ).opacity,
    rowOpacity: [...document.querySelectorAll("[data-faq-row]")].map(
      (row) => getComputedStyle(row).opacity,
    ),
  }));
  check(entered.titleOpacity === "1", `${tag}: title stayed hidden`);
  check(
    entered.rowOpacity.every((value) => value === "1"),
    `${tag}: rows stayed hidden`,
  );

  await captureSection(page, "desktop-light.png");

  // ---------------------------------------------------- disclosure behaviour
  const summaries = page.locator("[data-faq-summary]");

  await summaries.nth(1).click();
  await page.waitForTimeout(120);
  const switching = await page.evaluate(READ);
  check(
    switching.rows[0].state === "closing" &&
      switching.rows[1].state === "opening",
    `${tag}: switch did not animate both rows (${switching.rows.map((row) => row.state).join(",")})`,
  );
  check(
    switching.rows[1].open && switching.rows[0].open,
    `${tag}: switch did not keep the outgoing answer measurable`,
  );

  await waitForRows(page, [false, true, false]);
  const opened = await page.evaluate(READ);
  check(
    opened.rows[0].open === false &&
      opened.rows[1].open === true &&
      opened.rows[2].open === false,
    `${tag}: one-at-a-time failed (${opened.rows.map((row) => row.open).join(",")})`,
  );
  check(
    opened.rows[1].height > opened.rows[1].summaryHeight + 30,
    `${tag}: answer did not occupy a natural height`,
  );
  check(
    opened.rows[0].inlineHeight === "" && opened.rows[2].inlineHeight === "",
    `${tag}: a completed row kept an inline height`,
  );
  check(
    opened.rows[0].iconBg === "rgba(0, 0, 0, 0)" &&
      opened.rows[1].iconBg === "rgb(217, 20, 56)",
    `${tag}: active indicator is not isolated to the selected row`,
  );
  check(
    opened.rows[0].inlineHeight === "",
    `${tag}: closing row kept an inline height`,
  );

  await captureSection(page, "alternative-open.png");

  // Close the open row by selecting it again.
  await summaries.nth(1).click();
  await waitForRows(page, [false, false, false]);
  const collapsed = await page.evaluate(READ);
  check(
    collapsed.rows.every((row) => !row.open && row.state === "closed"),
    `${tag}: selecting the open row did not close it`,
  );
  check(
    collapsed.rows.every((row) => row.inlineHeight === ""),
    `${tag}: a collapsed row kept an inline height`,
  );
  // Move the pointer off the last-clicked row so the evidence shows the resting
  // state rather than the hover accent.
  await page.mouse.move(8, 8);
  await page.waitForTimeout(250);
  await captureSection(page, "all-collapsed.png");

  // Opening from the fully collapsed state must not move its own question.
  const stationaryBefore = await page.evaluate(
    () => document.querySelectorAll("[data-faq-summary]")[1].getBoundingClientRect().top,
  );
  await summaries.nth(1).click();
  await waitForRows(page, [false, true, false]);
  const stationaryAfter = await page.evaluate(
    () => document.querySelectorAll("[data-faq-summary]")[1].getBoundingClientRect().top,
  );
  check(
    Math.abs(stationaryAfter - stationaryBefore) <= 1,
    `${tag}: the selected question moved while its answer opened (${stationaryBefore} -> ${stationaryAfter})`,
  );
  await summaries.nth(1).click();
  await waitForRows(page, [false, false, false]);

  // Keyboard: Enter/Space, focus-visible, and no closed-content tab stops.
  // Shift+Tab from the next summary makes the target genuinely keyboard-focused,
  // so the focus-visible ring is the one a keyboard visitor sees.
  await summaries.nth(2).focus();
  await page.keyboard.press("Shift+Tab");
  const focusStyle = await page.evaluate(() => {
    const summary = document.querySelectorAll("[data-faq-summary]")[1];
    const style = getComputedStyle(summary);
    return {
      outlineStyle: style.outlineStyle,
      outlineWidth: style.outlineWidth,
      active: document.activeElement === summary,
      focusVisible: summary.matches(":focus-visible"),
    };
  });
  check(focusStyle.active, `${tag}: keyboard focus did not reach the summary`);
  check(focusStyle.focusVisible, `${tag}: the summary is not focus-visible`);
  check(
    focusStyle.outlineStyle !== "none" &&
      Number.parseFloat(focusStyle.outlineWidth) >= 2,
    `${tag}: focus ring ${focusStyle.outlineStyle} ${focusStyle.outlineWidth}`,
  );
  await hideChrome(page);
  await page.screenshot({ path: path.join(OUT, "keyboard-focus.png") });
  results.keyboard = { outline: focusStyle };
  await page.keyboard.press("Space");
  await waitForRows(page, [false, true, false]);
  check((await page.evaluate(READ)).rows[1].open, `${tag}: Space did not open the row`);
  await page.keyboard.press("Enter");
  await waitForRows(page, [false, false, false]);
  check(!(await page.evaluate(READ)).rows[1].open, `${tag}: Enter did not close the row`);

  // Tab from a closed summary goes to the next summary, not hidden answer
  // content. Opening row 2 exposes its link in the normal tab order.
  await summaries.nth(0).focus();
  await page.keyboard.press("Tab");
  check(
    await page.evaluate(
      () => document.activeElement === document.querySelectorAll("[data-faq-summary]")[1],
    ),
    `${tag}: Tab left the summary order while the answer was closed`,
  );
  await page.keyboard.press("Enter");
  await waitForRows(page, [false, true, false]);
  await page.keyboard.press("Tab");
  check(
    await page.evaluate(
      () => document.activeElement?.hasAttribute("data-faq-link") ?? false,
    ),
    `${tag}: the open answer link is not in the tab order`,
  );
  await page.keyboard.press("Tab");
  check(
    await page.evaluate(
      () => document.activeElement === document.querySelectorAll("[data-faq-summary]")[2],
    ),
    `${tag}: Tab did not continue to the next question`,
  );

  // Focus inside the answer must return to the question when it collapses.
  await page.evaluate(() => document.querySelector("[data-faq-link]").focus());
  await page.evaluate(() =>
    document.querySelectorAll("[data-faq-summary]")[1].click(),
  );
  await waitForRows(page, [false, false, false]);
  const restored = await page.evaluate(() => ({
    active: document.activeElement === document.querySelectorAll("[data-faq-summary]")[1],
    tag: document.activeElement?.tagName ?? "",
  }));
  check(restored.active, `${tag}: focus was lost when the answer collapsed (${restored.tag})`);

  // Rapid input: three selections inside 100ms settle on the last one with no
  // stale inline heights or double-open state.
  await summaries.nth(0).click();
  await page.waitForTimeout(50);
  await summaries.nth(2).click();
  await page.waitForTimeout(50);
  await summaries.nth(1).click();
  await waitForRows(page, [false, true, false]);
  const rapid = await page.evaluate(READ);
  check(
    rapid.rows[1].open &&
      !rapid.rows[0].open &&
      !rapid.rows[2].open,
    `${tag}: rapid input settled on ${rapid.rows.map((row) => row.open).join(",")}`,
  );
  check(
    rapid.rows.every((row) => row.inlineHeight === ""),
    `${tag}: rapid input left an inline height`,
  );

  // Interrupted opening: the second press must recover to closed.
  await summaries.nth(0).click();
  await page.waitForTimeout(60);
  await summaries.nth(0).click();
  await waitForRows(page, [false, false, false]);
  check(
    !(await page.evaluate(READ)).rows[0].open,
    `${tag}: interrupted opening did not recover to closed`,
  );

  // Restore the default first-question-open state for the remaining evidence.
  await summaries.nth(0).click();
  await waitForRows(page, [true, false, false]);

  check(errors.length === 0, `${tag}: console errors ${errors.join(" | ")}`);

  // ------------------------------------------------------------- destination
  const destination = await open(browser, { path: "/services", settle: 900 });
  await scrollToFaq(destination.page);
  await destination.page.locator("[data-faq-summary]").nth(1).click();
  await waitForRows(destination.page, [false, true, false]);
  const link = destination.page.locator("[data-faq-link]");
  check((await link.getAttribute("href")) === "/work", `${tag}: link href`);
  await link.click();
  await destination.page.waitForURL((url) => new URL(url).pathname === "/work", {
    timeout: 120000,
  });
  const workStatus = await destination.page.evaluate(() => ({
    heading: document.querySelector("h1")?.textContent?.trim() ?? "",
    overflow:
      document.documentElement.scrollWidth >
      document.documentElement.clientWidth + 1,
  }));
  check(workStatus.heading.length > 0, `${tag}: /work has no heading`);
  check(workStatus.overflow === false, `${tag}: /work overflow`);
  check(destination.errors.length === 0, `${tag}: destination console errors`);
  await destination.context.close();

  // --------------------------------------------------------------- dark mode
  const dark = await open(browser, { path: "/services", colorScheme: "dark" });
  await dark.page
    .waitForFunction(() => document.documentElement.classList.contains("dark"), null, {
      timeout: 8000,
    })
    .catch(() => {});
  await scrollToFaq(dark.page);
  const darkState = await dark.page.evaluate(READ);
  check(darkState.theme === "dark", `${tag}: dark theme ${darkState.theme}`);
  check(
    darkState.sectionBg === "rgb(21, 14, 52)" &&
      darkState.sectionColor === "rgb(255, 255, 255)",
    `${tag}: dark surfaces ${darkState.sectionBg} / ${darkState.sectionColor}`,
  );
  check(
    darkState.rows[0].iconBg === "rgb(255, 28, 67)",
    `${tag}: dark active indicator ${darkState.rows[0].iconBg}`,
  );
  await captureSection(dark.page, "desktop-dark.png");
  check(dark.errors.length === 0, `${tag}: dark console errors ${dark.errors.join(" | ")}`);

  // -------------------------------------------------------------- responsive
  const tablet = await open(browser, {
    path: "/services",
    viewport: { width: 834, height: 1112 },
  });
  await scrollToFaq(tablet.page, 70);
  const tabletState = await tablet.page.evaluate(READ);
  check(tabletState.present, `${tag}: tablet section missing`);
  check(tabletState.overflow === false, `${tag}: tablet overflow`);
  check(
    tabletState.grid && tabletState.grid.columns.split(" ").length === 1,
    `${tag}: tablet is not stacked (${tabletState.grid?.columns})`,
  );
  check(
    await tablet.page.evaluate(
      () => getComputedStyle(document.querySelector("[data-faq-art]")).display,
    ) === "none",
    `${tag}: tablet still reserves artwork space`,
  );
  await captureSection(tablet.page, "tablet.png");
  check(tablet.errors.length === 0, `${tag}: tablet console errors`);
  results.tablet = { section: tabletState.section, grid: tabletState.grid };
  await tablet.context.close();

  const mobile = await open(browser, {
    path: "/services",
    viewport: { width: 390, height: 844 },
    hasTouch: true,
    isMobile: true,
  });
  await scrollToFaq(mobile.page, 70);
  const mobileState = await mobile.page.evaluate(READ);
  check(mobileState.present, `${tag}: mobile section missing`);
  check(mobileState.overflow === false, `${tag}: mobile overflow`);
  check(
    mobileState.rows.every((row) => row.summaryHeight >= 44),
    `${tag}: mobile summary under 44px`,
  );
  check(
    await mobile.page.evaluate(
      () => getComputedStyle(document.querySelector("[data-faq-art]")).display,
    ) === "none",
    `${tag}: mobile still shows the artwork`,
  );
  await captureSection(mobile.page, "mobile.png");
  await mobile.page.locator("[data-faq-summary]").nth(2).tap();
  await waitForRows(mobile.page, [false, false, true]);
  check(
    (await mobile.page.evaluate(READ)).rows[2].open,
    `${tag}: touch tap did not open the row`,
  );
  check(mobile.errors.length === 0, `${tag}: mobile console errors`);
  results.mobile = { section: mobileState.section };
  await mobile.context.close();

  // ---------------------------------------------------------- enlarged text
  const enlarged = await open(browser, {
    path: "/services",
    fontSize: 24,
  });
  await scrollToFaq(enlarged.page, 60);
  const enlargedState = await enlarged.page.evaluate(READ);
  check(enlargedState.present, `${tag}: enlarged section missing`);
  check(enlargedState.overflow === false, `${tag}: enlarged overflow`);
  check(
    enlargedState.rows.every((row) => row.summaryHeight >= 44),
    `${tag}: enlarged summary under 44px`,
  );
  const overlap = await enlarged.page.evaluate(() => {
    const rows = [...document.querySelectorAll("[data-faq-item]")];
    return rows.some((row) => {
      const question = row.querySelector("[data-faq-question]").getBoundingClientRect();
      const icon = row.querySelector("[data-faq-icon]").getBoundingClientRect();
      return icon.left < question.right + 4;
    });
  });
  check(!overlap, `${tag}: enlarged question overlaps its indicator`);
  await captureSection(enlarged.page, "enlarged.png");
  check(enlarged.errors.length === 0, `${tag}: enlarged console errors`);
  results.enlarged = { section: enlargedState.section };
  await enlarged.context.close();

  const enlarged32 = await open(browser, {
    path: "/services",
    fontSize: 32,
  });
  await scrollToFaq(enlarged32.page, 40);
  const enlarged32State = await enlarged32.page.evaluate(READ);
  check(enlarged32State.overflow === false, `${tag}: 32px overflow`);
  check(
    enlarged32State.rows.every((row) => row.summaryHeight >= 44),
    `${tag}: 32px summary under 44px`,
  );
  check(enlarged32.errors.length === 0, `${tag}: 32px console errors`);
  results.enlarged32 = { section: enlarged32State.section };
  await enlarged32.context.close();

  // ------------------------------------------------------------ short landscape
  const landscape = await open(browser, {
    path: "/services",
    viewport: { width: 844, height: 390 },
  });
  await scrollToFaq(landscape.page, 30);
  const landscapeState = await landscape.page.evaluate(READ);
  check(landscapeState.present, `${tag}: landscape section missing`);
  check(landscapeState.overflow === false, `${tag}: landscape overflow`);
  check(
    landscapeState.rows.every((row) => row.summaryHeight >= 44),
    `${tag}: landscape summary under 44px`,
  );
  check(landscape.errors.length === 0, `${tag}: landscape console errors`);
  results.landscape = { section: landscapeState.section };
  await landscape.context.close();

  // ----------------------------------------------------------- reduced motion
  const reduced = await open(browser, { path: "/services", reduced: true });
  await reduced.page
    .waitForFunction(
      () =>
        document
          .querySelector("[data-faq-grid]")
          ?.getAttribute("data-faq-motion") === "off",
      null,
      { timeout: 8000 },
    )
    .catch(() => {});
  await scrollToFaq(reduced.page);
  const reducedState = await reduced.page.evaluate(READ);
  check(reducedState.present, `${tag}: reduced section missing`);
  check(reducedState.triggers === 0, `${tag}: reduced created ${reducedState.triggers} triggers`);
  const reducedTransforms = await reduced.page.evaluate(() =>
    [
      ...document.querySelectorAll(
        "[data-faq-reveal], [data-faq-row], [data-faq-art]",
      ),
    ].map((element) => getComputedStyle(element).transform),
  );
  check(
    reducedTransforms.every(
      (value) => value === "none" || value === "matrix(1, 0, 0, 1, 0, 0)",
    ),
    `${tag}: reduced keeps a transform`,
  );
  await reduced.page.locator("[data-faq-summary]").nth(1).click();
  await reduced.page.waitForTimeout(60);
  const reducedAfter = await reduced.page.evaluate(READ);
  check(
    reducedAfter.rows[1].open && !reducedAfter.rows[0].open,
    `${tag}: reduced toggle is not immediate`,
  );
  check(
    reducedAfter.rows.every((row) => row.inlineHeight === ""),
    `${tag}: reduced left an inline height`,
  );
  const artOpacity = await reduced.page.evaluate(
    () => getComputedStyle(document.querySelector("[data-faq-art]")).opacity,
  );
  check(artOpacity === "1", `${tag}: reduced art opacity ${artOpacity}`);
  await captureSection(reduced.page, "reduced-motion.png");
  check(reduced.errors.length === 0, `${tag}: reduced console errors`);
  results.reduced = { triggers: reducedState.triggers };
  await reduced.context.close();

  // -------------------------------------------------------------- no JavaScript
  const nojs = await open(browser, {
    path: "/services",
    javaScriptEnabled: false,
    settle: 500,
  });
  const nojsState = await nojs.page.evaluate(READ);
  check(nojsState.present, `${tag}: no-JS section missing`);
  check(nojsState.rows.length === 3, `${tag}: no-JS rows ${nojsState.rows.length}`);
  check(
    nojsState.rows[0].open && !nojsState.rows[1].open,
    `${tag}: no-JS initial state`,
  );
  await nojs.page.evaluate(() =>
    document.querySelectorAll("[data-faq-summary]")[1].click(),
  );
  await nojs.page.waitForTimeout(450);
  const nojsAfter = await nojs.page.evaluate(READ);
  check(nojsAfter.rows[1].open, `${tag}: native disclosure did not open`);
  check(
    nojsAfter.rows[1].iconBg === "rgb(217, 20, 56)",
    `${tag}: native open did not show the active indicator`,
  );
  check(
    nojsAfter.rows[1].answerText.includes("Work archive"),
    `${tag}: native answer copy missing`,
  );
  check(
    nojsAfter.pendingQuestions.every((visible) => visible === false),
    `${tag}: no-JS HTML carries a pending question`,
  );
  await scrollToFaq(nojs.page);
  await hideChrome(nojs.page);
  await nojs.page.screenshot({ path: path.join(OUT, "no-javascript.png") });
  check(nojs.errors.length === 0, `${tag}: no-JS console errors`);
  results.nojs = { rows: nojsState.rows.length };
  await nojs.context.close();

  // --------------------------------------------------------------------- print
  const print = await open(browser, { path: "/services", settle: 900 });
  await print.page.emulateMedia({ media: "print" });
  await print.page.waitForTimeout(300);
  const printState = await print.page.evaluate(() => {
    const section = document.querySelector("[data-service-faq]");
    const answers = [...document.querySelectorAll("[data-faq-answer]")];
    return {
      bg: getComputedStyle(section).backgroundColor,
      answerDisplays: answers.map((answer) => getComputedStyle(answer).display),
      answerHeights: answers.map((answer) =>
        +answer.getBoundingClientRect().height.toFixed(1),
      ),
      icons: [...document.querySelectorAll("[data-faq-icon]")].map(
        (icon) => getComputedStyle(icon).display,
      ),
      reveals: [...document.querySelectorAll("[data-faq-reveal]")].map((element) => ({
        opacity: getComputedStyle(element).opacity,
        visibility: getComputedStyle(element).visibility,
      })),
      overflow:
        document.documentElement.scrollWidth >
        document.documentElement.clientWidth + 1,
    };
  });
  check(printState.bg === "rgb(255, 255, 255)", `${tag}: print surface ${printState.bg}`);
  check(
    printState.answerDisplays.every((display) => display === "block"),
    `${tag}: print hides an answer (${printState.answerDisplays.join(",")})`,
  );
  check(
    printState.answerHeights.every((height) => height > 40),
    `${tag}: print answer has no height`,
  );
  check(
    printState.icons.every((display) => display === "none"),
    `${tag}: print keeps decorative controls`,
  );
  check(
    printState.reveals.every(
      (element) => element.opacity === "1" && element.visibility === "visible",
    ),
    `${tag}: print keeps a GSAP-hidden state`,
  );
  check(printState.overflow === false, `${tag}: print overflow`);
  await scrollToFaq(print.page, 30);
  await hideChrome(print.page);
  await print.page.locator("[data-service-faq]").screenshot({
    path: path.join(OUT, "print.png"),
  });
  check(print.errors.length === 0, `${tag}: print console errors`);
  results.print = {
    answers: printState.answerHeights,
    bg: printState.bg,
  };
  await print.context.close();

  // ------------------------------------------------------------ page transition
  await scrollToFaq(page, 120);
  const transition = await page.evaluate(() => {
    const testimonials = document.querySelector("[data-testimonials]");
    const faq = document.querySelector("[data-service-faq]");
    return {
      gap:
        faq.getBoundingClientRect().top -
        testimonials.getBoundingClientRect().bottom,
    };
  });
  check(
    Math.abs(transition.gap) <= 2,
    `${tag}: gap between testimonials and FAQ is ${transition.gap.toFixed(1)}px`,
  );
  // Park the pointer away from the rows so the transition evidence is neutral.
  await page.mouse.move(8, 8);
  await page.waitForTimeout(250);
  await hideChrome(page);
  await page.screenshot({ path: path.join(OUT, "dev-transition.png") });

  results.dev = {
    order: state.order,
    section: state.section,
    pageHeight: state.pageHeight,
    grid: state.grid,
    titleSize: state.titleSize,
    questionSize: state.questionSize,
    answerSize: state.answerSize,
    rowHeight: state.rows[1]?.height,
    transitionGap: transition.gap,
    triggers: mount.triggers,
    total: mount.total,
  };
  await view.context.close();

  // ---------------------------------------------------------------- lifecycle
  const life = await open(browser, { path: "/services", settle: 1000 });
  await life.page.locator('header a[href="/"]').first().click();
  await life.page.waitForURL((url) => new URL(url).pathname === "/", {
    timeout: 120000,
  });
  await life.page.waitForFunction(
    () =>
      !Array.from(document.querySelectorAll("[data-service-faq]")).some(
        (node) => node.getClientRects().length > 0,
      ),
    null,
    { timeout: 120000 },
  );
  await life.page.waitForTimeout(500);
  const left = await life.page.evaluate(() => {
    const nodes = Array.from(document.querySelectorAll("[data-service-faq]"));
    return {
      hook: typeof window.__serviceFaq !== "undefined",
      sections: nodes.length,
      visible: nodes.filter((node) => node.getClientRects().length > 0).length,
      cachedHidden: nodes.every((node) => node.getClientRects().length === 0),
    };
  });
  check(!left.hook, `${tag}: hook survived navigation`);
  check(left.visible === 0, `${tag}: visible FAQ survived navigation`);
  check(left.sections === 0 || left.cachedHidden, `${tag}: cached FAQ is not hidden`);

  await life.page.goBack({ waitUntil: "networkidle" });
  await life.page.waitForFunction(
    () =>
      Array.from(document.querySelectorAll("[data-service-faq]")).filter(
        (node) => node.getClientRects().length > 0,
      ).length === 1,
    null,
    { timeout: 120000 },
  );
  await life.page.waitForTimeout(800);
  const back = await life.page.evaluate(() => ({
    sections: Array.from(document.querySelectorAll("[data-service-faq]")).filter(
      (node) => node.getClientRects().length > 0,
    ).length,
    rows: document.querySelectorAll("[data-faq-item]").length,
    triggers: window.__serviceFaq?.triggers?.() ?? null,
    total: window.__serviceFaq?.total?.() ?? null,
  }));
  check(back.sections === 1, `${tag}: Back restored ${back.sections} sections`);
  check(back.rows === 3, `${tag}: Back restored ${back.rows} rows`);
  check(back.triggers === 1, `${tag}: Back trigger count ${back.triggers}`);
  check(life.errors.length === 0, `${tag}: lifecycle console errors`);
  results.lifecycle = { left, back };
  await life.context.close();

  // ------------------------------------------------------------- performance
  const perf = await open(browser, { path: "/services", settle: 1200 });
  const top = await perf.page.evaluate(() => {
    const section = document.querySelector("[data-service-faq]");
    const rect = section.getBoundingClientRect();
    return {
      top: rect.top + window.scrollY,
      height: rect.height,
      max: document.documentElement.scrollHeight - window.innerHeight,
    };
  });
  results.performance = await measurePacing(perf.page, top, tag);
  check(perf.errors.length === 0, `${tag}: performance console errors`);
  await perf.context.close();

  await runRecording(browser);
}

async function runEmpty(browser) {
  const tag = "production";
  const view = await open(browser, { path: "/services" });
  const { page, errors } = view;
  check(view.status === 200, `${tag}: status ${view.status}`);
  await scrollToFaq(page);
  const state = await page.evaluate(READ);

  check(state.present, `${tag}: FAQ section missing`);
  checkOrder(state, tag, false);
  checkCopy(state, tag);
  checkPublishedSet(state, tag);
  check(state.overflow === false, `${tag}: horizontal overflow`);
  check(state.testimonials === null, `${tag}: testimonial section is published without approval`);
  check(
    state.proof && state.section && Math.abs(state.section.top - state.proof.bottom) <= 2,
    `${tag}: proof and FAQ are not adjacent (${state.proof?.bottom} -> ${state.section?.top})`,
  );
  check(
    state.section && state.footer && Math.abs(state.footer.top - state.section.bottom) <= 2,
    `${tag}: FAQ does not meet the footer`,
  );
  check(
    state.section && state.section.height >= 650 && state.section.height <= 850,
    `${tag}: section height ${state.section?.height}`,
  );
  check(
    state.pageHeight > 11000 && state.pageHeight < 12000,
    `${tag}: page height ${state.pageHeight}`,
  );

  await hideChrome(page);
  await page.screenshot({ path: path.join(OUT, "production-transition.png") });
  await page.locator("[data-service-faq]").screenshot({
    path: path.join(OUT, "production.png"),
  });
  const pacingTop = await page.evaluate(() => {
    const section = document.querySelector("[data-service-faq]");
    const rect = section.getBoundingClientRect();
    return {
      top: rect.top + window.scrollY,
      height: rect.height,
      max: document.documentElement.scrollHeight - window.innerHeight,
    };
  });
  results.performance = await measurePacing(page, pacingTop, tag);
  check(errors.length === 0, `${tag}: console errors ${errors.join(" | ")}`);

  results.production = {
    order: state.order,
    pageHeight: state.pageHeight,
    section: state.section,
    proofBottom: state.proof?.bottom,
    footerTop: state.footer?.top,
    rows: state.rows.length,
    pendingVisible: state.pendingQuestions.concat(state.pendingFragments),
  };
  await view.context.close();
}

function encodeRecording(framesDir, target, frame) {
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
  fs.rmSync(framesDir, { recursive: true, force: true });
  console.log(`recording ${target} (${frame} frames, ${(frame / 15).toFixed(1)}s)`);
  return { path: target, frames: frame, seconds: +(frame / 15).toFixed(1) };
}

async function runRecording(browser) {
  if (!FFMPEG || !fs.existsSync(FFMPEG)) {
    console.log("SKIP recording: set FFMPEG_PATH to a full ffmpeg build");
    results.recording = { skipped: true };
    return;
  }

  const framesDir = path.join(OUT, "frames");
  const target = path.join(OUT, "services-faq.mp4");
  fs.rmSync(framesDir, { recursive: true, force: true });
  fs.mkdirSync(framesDir, { recursive: true });

  const { context, page } = await open(browser, {
    path: "/services",
    settle: 1200,
  });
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
  const scroll = async (value) => {
    await page.evaluate((y) => {
      const lenis = window.__heroLenis?.instance?.();
      if (lenis) lenis.scrollTo(y, { immediate: true, force: true });
      else window.scrollTo({ top: y, behavior: "instant" });
    }, value);
  };

  const top = await page.evaluate(() => {
    const section = document.querySelector("[data-service-faq]");
    const previous =
      document.querySelector("[data-testimonials]") ??
      document.querySelector("[data-service-proof]");
    return {
      start: section.getBoundingClientRect().top + window.scrollY,
      previous:
        previous.getBoundingClientRect().bottom + window.scrollY,
    };
  });
  if (!top.start) {
    await context.close();
    results.recording = { skipped: true };
    return;
  }

  await scroll(top.previous - 340);
  await hold(6);
  for (let index = 1; index <= 10; index += 1) {
    await scroll(top.previous - 340 + (index / 10) * 360);
    await capture(60);
  }
  await hold(5);

  const summaries = page.locator("[data-faq-summary]");
  await summaries.nth(1).click();
  await hold(14, 55);
  await hold(5);
  await summaries.nth(2).click();
  await hold(14, 55);
  await hold(5);
  await summaries.nth(2).click();
  await hold(10, 70);
  await hold(4);

  const footerTop = await page.evaluate(() => {
    const footer = document.querySelector("footer");
    return footer
      ? footer.getBoundingClientRect().top + window.scrollY
      : window.scrollY;
  });
  const viewportHeight = await page.evaluate(() => window.innerHeight);
  for (let index = 1; index <= 8; index += 1) {
    await scroll(
      top.start + (footerTop - top.start) * (index / 8) - viewportHeight / 3,
    );
    await capture(75);
  }
  await hold(8, 95);

  await context.close();
  results.recording = encodeRecording(framesDir, target, frame);
}

async function main() {
  const browser = await chromium.launch(launchOptions());
  try {
    if (MODE === "empty") {
      await runEmpty(browser);
    } else {
      await runFixtures(browser);
    }
  } finally {
    await browser.close();
  }

  results.failures = failures;
  fs.writeFileSync(
    path.join(OUT, "report.json"),
    JSON.stringify(results, null, 2),
  );
  console.log(JSON.stringify({ failures, ...results }, null, 2));
  if (failures.length > 0) process.exitCode = 1;
}

main().catch((error) => {
  console.error(error);
  process.exitCode = 1;
});
