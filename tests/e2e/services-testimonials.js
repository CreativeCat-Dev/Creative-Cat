/*
 * DEL-SVC-A4.3 - Client Relationships & Testimonials on the Services route.
 *
 * Read-only checks against a running site. The same DEL-04 component is mounted
 * on `/services`; this suite proves the route placement, the shared collection
 * and approval gate, the single/zero/multiple presentations, the carousel and
 * the cinematic video lightbox lifecycle on the Services route, plus the
 * reported custom-cursor interaction.
 *
 * Modes:
 *   ST_EXPECT=fixtures  development build, labelled fixtures (default)
 *   ST_EXPECT=single    development server started with TT_FIXTURE_COUNT=1
 *   ST_EXPECT=empty     fresh production build; no testimonial section
 *
 * The normal repository dev server cannot host a second instance, so the single
 * check needs a separate source copy (see tests/README.md). It never touches the
 * approved production collection.
 *
 * Usage:
 *   HERO_BASE_URL=http://localhost:3000/ node tests/e2e/services-testimonials.js
 *   TT_FIXTURE_COUNT=1 next dev -p 3002
 *   ST_EXPECT=single HERO_BASE_URL=http://localhost:3002/ node tests/e2e/services-testimonials.js
 *   ST_EXPECT=empty HERO_BASE_URL=http://localhost:3100/ node tests/e2e/services-testimonials.js
 *
 * Recording (optional):
 *   FFMPEG_PATH=C:/path/to/ffmpeg.exe node tests/e2e/services-testimonials.js
 *
 * Artefacts are written to `tests/.local/out/services-testimonials/`.
 */

const fs = require("node:fs");
const path = require("node:path");
const { execFileSync } = require("node:child_process");
const { chromium, launchOptions } = require("../lib/playwright");
const { out } = require("../lib/paths");

const BASE = process.env.HERO_BASE_URL || "http://localhost:3000/";
const OUT = out(process.env.ST_OUT || "services-testimonials");
const MODE = (process.env.ST_EXPECT || "fixtures").toLowerCase();
const FFMPEG = process.env.FFMPEG_PATH;

const EYEBROW = "Client relationships";
const TITLE = "Good work. Better relationships.";
const SUPPORT =
  "Meaningful collaborations begin with trust, grow through creativity, and turn ideas into something greater.";
const FIXTURE_VIDEO = "/video/creative-cat-showreel.mp4";

const failures = [];
const results = { mode: MODE, base: BASE, publication: "BLOCKED" };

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
    // Pre-existing DEL-STUDIO dark-theme hydration warning; reproduces without
    // this section and is recorded separately by the testimonials suite.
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

async function waitForDialogSettled(page) {
  await page.waitForFunction(
    () => {
      const dialog = document.querySelector("[data-tt-dialog][open]");
      const poster = document.querySelector("[data-tt-dialog-poster]");
      const media = document.querySelector("[data-tt-dialog-media]");
      const scrim = document.querySelector("[data-tt-dialog-scrim]");
      return Boolean(
        dialog &&
          poster &&
          media &&
          scrim &&
          getComputedStyle(poster).display === "none" &&
          Number(getComputedStyle(media).opacity) > 0.99 &&
          Number(getComputedStyle(scrim).opacity) > 0.99,
      );
    },
    null,
    { timeout: 8000 },
  );
}

const READ_SERVICES = () => {
  const main = document.querySelector("main[data-services-page]");
  const section = document.querySelector("[data-testimonials]");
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

  const track = section?.querySelector("[data-tt-track]");
  const header = section?.querySelector("[data-tt-header]");
  const cards = section ? [...section.querySelectorAll("[data-tt-card]")] : [];
  const cardData = cards.map((card) => {
    const quote = card.querySelector("[data-tt-quote]");
    const copy = card.querySelector("[data-tt-copy]");
    const media = card.querySelector("[data-tt-media]");
    const play = card.querySelector("[data-tt-play]");
    const image = card.querySelector("[data-tt-media-image]");
    const cardBox = card.getBoundingClientRect();
    return {
      label: card.getAttribute("aria-label") || "",
      quote: quote?.textContent?.replace(/\s+/g, " ").trim() || "",
      name: card.querySelector("[data-tt-name]")?.textContent?.trim() || "",
      role: card.querySelector("[data-tt-role]")?.textContent?.trim() || "",
      logo: card.querySelector("[data-tt-logo]")?.textContent?.trim() || "",
      media: card.getAttribute("data-media") || "",
      playHref: play?.getAttribute("href") || "",
      playLabel: play?.getAttribute("aria-label") || "",
      imageSrc: image?.getAttribute("src") || "",
      fixtureBadge: Boolean(card.querySelector("[data-tt-fixture-badge]")),
      rect: {
        top: +cardBox.top.toFixed(1),
        right: +cardBox.right.toFixed(1),
        bottom: +cardBox.bottom.toFixed(1),
        left: +cardBox.left.toFixed(1),
        width: +cardBox.width.toFixed(1),
        height: +cardBox.height.toFixed(1),
      },
      copyWidth: copy ? +copy.getBoundingClientRect().width.toFixed(1) : 0,
      mediaHeight: media ? +media.getBoundingClientRect().height.toFixed(1) : 0,
      cardOverflow: card.scrollHeight > card.clientHeight + 1,
    };
  });

  const style = (element) => (element ? getComputedStyle(element) : null);
  const sectionStyle = style(section);
  const trackStyle = style(track);

  return {
    order,
    present: Boolean(section),
    fixture: section?.getAttribute("data-tt-fixture") || null,
    theme: document.documentElement.classList.contains("dark")
      ? "dark"
      : "light",
    pageHeight: +document.documentElement.scrollHeight.toFixed(0),
    overflow:
      document.documentElement.scrollWidth >
      document.documentElement.clientWidth + 1,
    section: box(section),
    proof: box(document.querySelector("[data-service-proof]")),
    faq: box(document.querySelector("[data-service-faq]")),
    footer: box(footer),
    main: box(main),
    sectionBg: sectionStyle?.backgroundColor || "",
    eyebrow: section?.querySelector("[data-tt-eyebrow]")?.textContent?.trim() || "",
    title:
      section?.querySelector("[data-tt-title]")?.textContent?.replace(/\s+/g, " ").trim() ||
      "",
    support:
      section?.querySelector("[data-tt-support]")?.textContent?.replace(/\s+/g, " ").trim() ||
      "",
    previewBanner: Boolean(
      section?.querySelector("[data-tt-preview-banner], [data-tt-banner]"),
    ),
    controls: Boolean(section?.querySelector("[data-tt-controls]")),
    status:
      section?.querySelector("[data-tt-status]")?.textContent?.replace(/\s+/g, " ").trim() ||
      "",
    prev: section?.querySelector("[data-tt-prev]")
      ? {
          label: section.querySelector("[data-tt-prev]").getAttribute("aria-label"),
          disabled: section.querySelector("[data-tt-prev]").disabled,
        }
      : null,
    next: section?.querySelector("[data-tt-next]")
      ? {
          label: section.querySelector("[data-tt-next]").getAttribute("aria-label"),
          disabled: section.querySelector("[data-tt-next]").disabled,
        }
      : null,
    track: track
      ? {
          role: track.getAttribute("role"),
          roleDescription: track.getAttribute("aria-roledescription"),
          label: track.getAttribute("aria-label"),
          tabIndex: track.tabIndex,
          overflowX: trackStyle?.overflowX || "",
          touchAction: trackStyle?.touchAction || "",
          gap: trackStyle ? parseFloat(trackStyle.columnGap) : 0,
          rect: box(track),
          scrollWidth: track.scrollWidth,
          clientWidth: track.clientWidth,
          scrollLeft: +track.scrollLeft.toFixed(1),
          maxScroll: Math.max(0, track.scrollWidth - track.clientWidth),
        }
      : null,
    headerAlign: header ? style(header)?.alignItems || "" : "",
    cards: cardData,
    cardBg: cards[0] ? style(cards[0])?.backgroundColor || "" : "",
  };
};

const READ_HOME = () => {
  const order = [
    ...document.querySelectorAll(
      "main > [data-hero-story], main > [data-next-level], main > [data-selected-work], main > [data-studio], main > [data-capabilities], main > [data-testimonials]",
    ),
  ].map((element) => {
    if (element.hasAttribute("data-hero-story")) return "hero";
    if (element.hasAttribute("data-next-level")) return "next-level";
    if (element.hasAttribute("data-selected-work")) return "selected-work";
    if (element.hasAttribute("data-studio")) return "studio";
    if (element.hasAttribute("data-capabilities")) return "capabilities";
    return "testimonials";
  });
  return {
    order,
    present: Boolean(document.querySelector("[data-testimonials]")),
    quotes: [...document.querySelectorAll("[data-tt-quote]")].map((quote) =>
      quote.textContent.replace(/\s+/g, " ").trim(),
    ),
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

async function scrollToSection(page, offset = 90) {
  await page.evaluate((gap) => {
    const section = document.querySelector("[data-testimonials]");
    if (!section) return;
    const top = section.getBoundingClientRect().top + window.scrollY - gap;
    const lenis = window.__heroLenis?.instance?.();
    if (lenis) lenis.scrollTo(top, { immediate: true, force: true });
    else window.scrollTo({ top, behavior: "instant" });
  }, offset);
  await page.waitForTimeout(800);
}

async function waitForMedia(page) {
  await page
    .waitForFunction(
      () => {
        const images = [...document.querySelectorAll("[data-tt-media-image]")];
        return images.every((image) => image.complete && image.naturalWidth > 0);
      },
      null,
      { timeout: 6000 },
    )
    .catch(() => {});
}

async function captureSection(page, name) {
  await waitForMedia(page);
  await hideChrome(page);
  await page.locator("[data-testimonials]").screenshot({
    path: path.join(OUT, name),
  });
  // Playwright may leave a tall element screenshot at a different scroll offset.
  // Restore the section so a following gesture uses real viewport coordinates.
  await scrollToSection(page, 90);
  await page.waitForTimeout(250);
}

async function waitStatus(page, value) {
  await page
    .waitForFunction(
      (expected) => {
        const status = document
          .querySelector("[data-tt-status]")
          ?.textContent?.replace(/\s+/g, " ")
          .trim();
        return status === expected;
      },
      value,
      { timeout: 6000 },
    )
    .catch(() => {});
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

function checkIntro(state, tag) {
  check(state.eyebrow === EYEBROW, `${tag}: eyebrow "${state.eyebrow}"`);
  check(state.title === TITLE, `${tag}: title "${state.title}"`);
  check(state.support === SUPPORT, `${tag}: support "${state.support}"`);
}

function checkCards(state, tag, expectedCount) {
  check(
    state.cards.length === expectedCount,
    `${tag}: ${state.cards.length} cards, expected ${expectedCount}`,
  );
  state.cards.forEach((card, index) => {
    check(card.quote.length > 80, `${tag}: card ${index} quote incomplete`);
    check(card.name.length > 2, `${tag}: card ${index} name missing`);
    check(card.role.length > 2, `${tag}: card ${index} role missing`);
    check(card.logo.length > 2, `${tag}: card ${index} logo missing`);
    check(!card.cardOverflow, `${tag}: card ${index} content clipped`);
  });
}

async function runFixtures(browser) {
  // ------------------------------------------------------------ services route
  const desktop = await open(browser, { path: "/services" });
  check(desktop.status === 200, `services: status ${desktop.status}`);

  // Frozen neighbours, read before any scroll so the `once` entrances are still
  // registered: one proof trigger, one process stage, the added testimonial
  // trigger included in the page total.
  const initialAdjacent = await desktop.page.evaluate(() => ({
    proofTriggers: window.__serviceProof?.triggers?.() ?? null,
    proofTotal: window.__serviceProof?.total?.() ?? null,
    processStage: window.__serviceProcess?.stage?.() ?? null,
    activePanel:
      document
        .querySelector('[data-proc-panel][data-active="true"]')
        ?.getAttribute("data-proc-stage-id") ?? null,
    processStages: document.querySelectorAll("[data-proc-tab]").length,
    processPanels: document.querySelectorAll("[data-proc-panel]").length,
  }));
  check(initialAdjacent.proofTriggers === 1, `proof: ${initialAdjacent.proofTriggers} section triggers at mount`);
  check(
    initialAdjacent.proofTotal === 11,
    `proof: ${initialAdjacent.proofTotal} total triggers at mount (expected 11, including the FAQ)`,
  );
  check(initialAdjacent.processStage === 0, `process: initial stage ${initialAdjacent.processStage}`);
  check(initialAdjacent.activePanel === "discover", `process: initial panel ${initialAdjacent.activePanel}`);
  check(initialAdjacent.processStages === 5, `process: ${initialAdjacent.processStages} stages`);
  check(initialAdjacent.processPanels === 5, `process: ${initialAdjacent.processPanels} panels`);

  await scrollToSection(desktop.page);
  const state = await desktop.page.evaluate(READ_SERVICES);

  check(state.present, "services: testimonial section missing");
  checkOrder(state, "services", true);
  check(state.fixture === "true", "services: fixture marker missing");
  check(!state.previewBanner, "services: development preview banner returned");
  checkIntro(state, "services");
  checkCards(state, "services", 3);
  check(state.overflow === false, "services: horizontal overflow");
  check(state.sectionBg === "rgb(247, 246, 243)", `services: section surface ${state.sectionBg}`);
  check(state.cardBg === "rgb(255, 255, 255)", `services: card surface ${state.cardBg}`);

  check(state.section !== null, "services: section box missing");
  if (state.section && state.proof) {
    check(
      state.section.top >= state.proof.bottom - 1,
      `services: section overlaps Expertise in Action (${state.section.top} vs ${state.proof.bottom})`,
    );
    check(
      state.section.top - state.proof.bottom <= 2,
      `services: unexpected gap before testimonials (${(
        state.section.top - state.proof.bottom
      ).toFixed(1)}px)`,
    );
  }
  if (state.section && state.footer) {
    check(
      state.section.bottom <= state.footer.top + 1,
      `services: testimonial section runs past the footer`,
    );
  }
  check(
    state.section && state.section.height >= 600 && state.section.height <= 1100,
    `services: section height ${state.section?.height}`,
  );

  const card = state.cards[0];
  check(near(card.rect.width, 940, 40), `services: card width ${card.rect.width}`);
  check(
    card.rect.height >= 400 && card.rect.height <= 520,
    `services: card height ${card.rect.height}`,
  );
  check(
    card.rect.left >= 0 && card.rect.right <= 1440 + 1,
    `services: card outside the viewport`,
  );
  check(state.track && state.track.gap >= 24 && state.track.gap <= 32, `services: gap ${state.track?.gap}`);
  check(state.cards[0].media === "video", "services: first card is not the video record");
  check(
    state.cards[0].playHref === FIXTURE_VIDEO,
    `services: play href ${state.cards[0].playHref}`,
  );
  check(state.cards[1].media === "image", "services: second card is not the portrait record");
  check(state.cards[2].media === "none", "services: third card is not text-only");
  check(state.cards[2].mediaHeight === 0, "services: text-only card rendered an empty media well");
  check(
    state.cards.filter((item) => item.media !== "none").every((item) => item.fixtureBadge),
    "services: fixture badge missing from a media panel",
  );
  check(
    state.cards.filter((item) => item.media !== "none").length === 2,
    "services: unexpected number of media panels",
  );

  check(state.controls, "services: carousel controls missing");
  check(state.status === "01 / 03", `services: status ${state.status}`);
  check(state.prev?.disabled === true, "services: previous enabled at the start");
  check(state.next?.disabled === false, "services: next disabled at the start");
  check(state.track?.role === "region", "services: track role");
  check(state.track?.roleDescription === "carousel", "services: track roledescription");
  check(state.track?.label === "Client testimonials", "services: track label");
  check(state.track?.tabIndex === 0, "services: track not keyboard reachable");

  await captureSection(desktop.page, "services-light.png");

  // ------------------------------------- adjacent frozen sections still behave
  const process = await desktop.page.evaluate(() => ({
    stages: document.querySelectorAll("[data-proc-tab]").length,
    activeTabs: document.querySelectorAll('[data-proc-tab][data-active="true"]').length,
    panels: document.querySelectorAll("[data-proc-panel]").length,
    activePanel:
      document
        .querySelector('[data-proc-panel][data-active="true"]')
        ?.getAttribute("data-proc-stage-id") ?? null,
    hook: window.__serviceProcess?.stage?.() ?? null,
  }));
  check(process.stages === 5, `process: ${process.stages} stages`);
  check(process.activeTabs === 1, `process: ${process.activeTabs} active tabs`);
  check(process.panels === 5, `process: ${process.panels} panels`);
  await desktop.page.locator("[data-proc-tab]").nth(2).click();
  await desktop.page.waitForTimeout(500);
  const processAfter = await desktop.page.evaluate(() => ({
    activePanel:
      document
        .querySelector('[data-proc-panel][data-active="true"]')
        ?.getAttribute("data-proc-stage-id") ?? null,
    hook: window.__serviceProcess?.stage?.() ?? null,
  }));
  check(processAfter.activePanel === "create", `process: stage did not change (${processAfter.activePanel})`);
  check(processAfter.hook === 2, `process: hook stage ${processAfter.hook}`);

  const proof = await desktop.page.evaluate(() => ({
    heading:
      document.querySelector("[data-proof-title]")?.textContent?.trim() ?? "",
    items: document.querySelectorAll("[data-proof-item]").length,
    links: [...document.querySelectorAll("[data-proof-link]")].map((link) =>
      link.getAttribute("href"),
    ),
  }));
  check(proof.heading === "Ideas are only the beginning.", `proof: heading "${proof.heading}"`);
  check(proof.items === 3, `proof: ${proof.items} items`);
  check(
    proof.links.join(",") === "/work/right-sight,/work/dipakkhik,/work/project-we",
    `proof: links ${proof.links.join(",")}`,
  );
  results.adjacent = { initial: initialAdjacent, process, processAfter, proof };


  // --------------------------------------------------------- carousel controls
  await desktop.page.locator("[data-tt-next]").click();
  await waitStatus(desktop.page, "02 / 03");
  await desktop.page.waitForTimeout(800);
  let nav = await desktop.page.evaluate(READ_SERVICES);
  check(nav.status === "02 / 03", `services: next did not advance (${nav.status})`);
  check(nav.track.scrollLeft > card.rect.width * 0.9, "services: next offset");
  check(nav.prev?.disabled === false, "services: previous still disabled at 02");

  await desktop.page.locator("[data-tt-next]").click();
  await waitStatus(desktop.page, "03 / 03");
  await desktop.page.waitForTimeout(800);
  nav = await desktop.page.evaluate(READ_SERVICES);
  check(nav.status === "03 / 03", "services: next did not reach the end");
  check(nav.next?.disabled === true, "services: next enabled at the end");
  check(nav.track.scrollLeft >= nav.track.maxScroll - 2, "services: end offset");

  await desktop.page.locator("[data-tt-prev]").click();
  await waitStatus(desktop.page, "02 / 03");
  await desktop.page.waitForTimeout(800);
  await desktop.page.locator("[data-tt-prev]").click();
  await waitStatus(desktop.page, "01 / 03");
  await desktop.page.waitForTimeout(800);

  // Rapid navigation: optimistic state must settle on the last card.
  await desktop.page.locator("[data-tt-next]").click();
  await desktop.page.waitForTimeout(60);
  await desktop.page.locator("[data-tt-next]").click();
  await desktop.page.waitForTimeout(1100);
  nav = await desktop.page.evaluate(READ_SERVICES);
  check(nav.status === "03 / 03", `services: rapid navigation ${nav.status}`);
  check(nav.track.scrollLeft >= nav.track.maxScroll - 2, "services: rapid navigation offset");

  // Keyboard navigation on the scroll region.
  await desktop.page.locator("[data-tt-track]").focus();
  await desktop.page.keyboard.press("Home");
  await desktop.page.waitForTimeout(160);
  await desktop.page.keyboard.press("ArrowRight");
  await desktop.page.waitForTimeout(160);
  await desktop.page.keyboard.press("End");
  await desktop.page.waitForTimeout(160);
  await desktop.page.keyboard.press("ArrowLeft");
  await desktop.page.waitForTimeout(850);
  nav = await desktop.page.evaluate(READ_SERVICES);
  check(nav.status === "02 / 03", `services: keyboard navigation ${nav.status}`);

  // A vertical wheel over the track must still move the page, not the carousel.
  const beforeWheel = await desktop.page.evaluate(() => ({
    y: window.scrollY,
    x: document.querySelector("[data-tt-track]").scrollLeft,
  }));
  const trackBox = await desktop.page.locator("[data-tt-track]").boundingBox();
  await desktop.page.mouse.move(
    trackBox.x + trackBox.width / 2,
    trackBox.y + trackBox.height / 2,
  );
  await desktop.page.mouse.wheel(0, 420);
  await desktop.page.waitForTimeout(700);
  const afterWheel = await desktop.page.evaluate(() => ({
    y: window.scrollY,
    x: document.querySelector("[data-tt-track]").scrollLeft,
  }));
  check(
    afterWheel.y > beforeWheel.y + 80,
    `services: vertical wheel over the carousel did not scroll the page (${beforeWheel.y} -> ${afterWheel.y})`,
  );
  check(
    Math.abs(afterWheel.x - beforeWheel.x) <= 2,
    "services: vertical wheel moved the carousel sideways",
  );

  // --------------------------------------------------- shared data with `/`
  const home = await open(browser, { path: "/" });
  const homeState = await home.page.evaluate(READ_HOME);
  check(
    homeState.order.join(" > ") ===
      "hero > next-level > selected-work > studio > capabilities > testimonials",
    `homepage: order ${homeState.order.join(" > ")}`,
  );
  check(homeState.present, "homepage: testimonial section missing in development");
  const servicesQuotes = state.cards.map((item) => item.quote).sort();
  const homeQuotes = [...homeState.quotes].sort();
  check(
    servicesQuotes.length === homeQuotes.length &&
      servicesQuotes.every((quote, index) => quote === homeQuotes[index]),
    "services: collection differs from the homepage collection",
  );
  check(home.errors.length === 0, `homepage: console errors ${home.errors.join(" | ")}`);
  results.shared = { cards: homeQuotes.length };

  // ----------------------------------------------- cinematic lightbox (desktop)
  const page = desktop.page;
  await scrollToSection(page);
  await page.waitForTimeout(600);
  await page.locator("[data-tt-play]").first().scrollIntoViewIfNeeded();
  await page.waitForTimeout(300);

  const centrePlay = async () => {
    const y = await page.evaluate(() => {
      const element = document.querySelector("[data-tt-play]");
      if (!element) return window.scrollY;
      const box = element.getBoundingClientRect();
      return box.top + window.scrollY + box.height / 2 - window.innerHeight / 2;
    });
    await page.evaluate((target) => {
      const lenis = window.__heroLenis?.instance?.();
      if (lenis) lenis.scrollTo(target, { immediate: true, force: true });
      else window.scrollTo({ top: target, behavior: "instant" });
    }, y);
    await page.waitForTimeout(350);
    return page.locator("[data-tt-play]").first().boundingBox();
  };

  const openLightbox = async () => {
    const playBox = await centrePlay();
    if (!playBox) throw new Error("lightbox: play control has no box");
    const frameBox = await page.locator("[data-tt-media-frame]").first().boundingBox();
    const scrollBefore = await page.evaluate(() => window.scrollY);
    await page.mouse.click(
      playBox.x + playBox.width / 2,
      playBox.y + playBox.height / 2,
    );
    await page.waitForFunction(
      () => Boolean(document.querySelector("[data-tt-dialog][open]")),
      null,
      { timeout: 5000 },
    );
    return { playBox, frameBox, scrollBefore };
  };

  const { frameBox, scrollBefore } = await openLightbox();

  await page.waitForTimeout(130);
  const opening = await page.evaluate(() => {
    const poster = document.querySelector("[data-tt-dialog-poster]");
    const scrim = document.querySelector("[data-tt-dialog-scrim]");
    const media = document.querySelector("[data-tt-dialog-media]");
    const rect = (element) => {
      if (!element) return null;
      const box = element.getBoundingClientRect();
      return {
        x: +box.x.toFixed(1),
        y: +box.y.toFixed(1),
        w: +box.width.toFixed(1),
        h: +box.height.toFixed(1),
      };
    };
    return {
      posterDisplay: getComputedStyle(poster).display,
      poster: rect(poster),
      scrimOpacity: +getComputedStyle(scrim).opacity,
      mediaOpacity: +getComputedStyle(media).opacity,
    };
  });
  check(opening.posterDisplay === "block", "lightbox: expansion poster missing");
  check(
    opening.poster !== null && opening.poster.w > 8,
    "lightbox: expansion poster has no box",
  );
  check(opening.scrimOpacity > 0, "lightbox: backdrop did not fade in");
  if (frameBox && opening.poster) {
    check(
      opening.poster.w >= frameBox.width - 6,
      `lightbox: expansion did not start at the thumbnail (${opening.poster.w} vs ${frameBox.width})`,
    );
    // The poster layer covers the frame for the whole expansion, so a slow or
    // janky frame that lands after the video reveal cannot flash blank.
    check(
      opening.poster.h >= frameBox.height - 6,
      `lightbox: expansion did not start at the thumbnail height (${opening.poster.h} vs ${frameBox.height})`,
    );
  }
  await page.screenshot({ path: path.join(OUT, "video-dialog-opening.png") });

  await waitForDialogSettled(page);
  await page
    .waitForFunction(
      () => {
        const video = document.querySelector("[data-tt-dialog-video]");
        const track = video?.textTracks?.[0];
        return Boolean(track && track.cues && track.cues.length > 0);
      },
      null,
      { timeout: 5000 },
    )
    .catch(() => {});
  const settled = await page.evaluate(() => {
    const dialog = document.querySelector("[data-tt-dialog]");
    const media = document.querySelector("[data-tt-dialog-media]");
    const video = document.querySelector("[data-tt-dialog-video]");
    const close = document.querySelector("[data-tt-dialog-close]");
    const scrim = document.querySelector("[data-tt-dialog-scrim]");
    const poster = document.querySelector("[data-tt-dialog-poster]");
    const heading = document.getElementById(dialog.getAttribute("aria-labelledby") || "");
    const mediaBox = media.getBoundingClientRect();
    const closeBox = close.getBoundingClientRect();
    const lenis = window.__heroLenis?.instance?.();
    return {
      open: dialog.open,
      modal: dialog.matches(":modal"),
      dialogBg: getComputedStyle(dialog).backgroundColor,
      dialogColor: getComputedStyle(dialog).color,
      media: {
        x: +mediaBox.x.toFixed(1),
        y: +mediaBox.y.toFixed(1),
        w: +mediaBox.width.toFixed(1),
        h: +mediaBox.height.toFixed(1),
        radius: getComputedStyle(media).borderRadius,
        fit: getComputedStyle(video).objectFit,
      },
      center: {
        x: +(mediaBox.x + mediaBox.width / 2).toFixed(1),
        y: +(mediaBox.y + mediaBox.height / 2).toFixed(1),
      },
      viewport: { w: window.innerWidth, h: window.innerHeight },
      videoRatio:
        video.videoWidth && video.videoHeight
          ? +(video.videoWidth / video.videoHeight).toFixed(4)
          : null,
      close: {
        x: +closeBox.x.toFixed(1),
        y: +closeBox.y.toFixed(1),
        w: +closeBox.width.toFixed(1),
        h: +closeBox.height.toFixed(1),
        label: close.getAttribute("aria-label"),
      },
      scrim: {
        opacity: +getComputedStyle(scrim).opacity,
        color: getComputedStyle(scrim).backgroundColor,
        filter: getComputedStyle(scrim).backdropFilter,
      },
      posterDisplay: getComputedStyle(poster).display,
      heading: {
        w: +heading.getBoundingClientRect().width.toFixed(2),
        h: +heading.getBoundingClientRect().height.toFixed(2),
        text: heading.textContent.trim(),
      },
      focusInside: dialog.contains(document.activeElement),
      players: dialog.querySelectorAll("video").length,
      source: video.querySelector("source")?.getAttribute("src") || "",
      preload: video.getAttribute("preload"),
      autoplay: video.hasAttribute("autoplay"),
      captionTrack: (() => {
        const track = video.querySelector("track[data-tt-caption-track]");
        return track
          ? {
              kind: track.getAttribute("kind"),
              srcLang: track.getAttribute("srclang"),
              label: track.getAttribute("label"),
              isDefault: track.hasAttribute("default"),
            }
          : null;
      })(),
      textTracks: Array.from(video.textTracks).map((track) => ({
        kind: track.kind,
        label: track.label,
        language: track.language,
        mode: track.mode,
        cues: track.cues ? track.cues.length : 0,
      })),
      muted: video.muted,
      lenisStopped: lenis?.isStopped ?? null,
      htmlOverflow: document.documentElement.style.overflow,
      bodyOverflow: document.body.style.overflow,
      scrollY: window.scrollY,
      overlayX: document.documentElement.scrollWidth > window.innerWidth + 1,
    };
  });

  check(settled.open && settled.modal, "lightbox: native modal dialog did not open");
  check(settled.dialogBg === "rgba(0, 0, 0, 0)", "lightbox: stage is not transparent");
  check(settled.dialogColor === "rgb(255, 255, 255)", "lightbox: stage ink");
  check(settled.players === 1, `lightbox: ${settled.players} players`);
  check(settled.source === FIXTURE_VIDEO, `lightbox: source ${settled.source}`);
  check(settled.preload === "metadata", `lightbox: preload ${settled.preload}`);
  check(settled.autoplay === false, "lightbox: video autoplays");
  // DEL-SVC-A5: the synchronized WebVTT track must reach the native player with
  // language and label metadata, independently of whether the video is muted.
  check(
    settled.captionTrack?.kind === "captions",
    `lightbox: caption track kind ${settled.captionTrack?.kind}`,
  );
  check(
    settled.captionTrack?.srcLang === "en",
    `lightbox: caption language ${settled.captionTrack?.srcLang}`,
  );
  check(
    settled.captionTrack?.label === "English",
    `lightbox: caption label ${settled.captionTrack?.label}`,
  );
  check(settled.captionTrack?.isDefault === true, "lightbox: caption track is not default");
  check(
    settled.textTracks.length === 1 &&
      settled.textTracks[0].kind === "captions" &&
      settled.textTracks[0].mode === "showing" &&
      settled.textTracks[0].cues >= 1,
    `lightbox: native text track ${JSON.stringify(settled.textTracks)}`,
  );
  const mutedTrack = await page.evaluate(() => {
    const video = document.querySelector("[data-tt-dialog-video]");
    if (!video) return null;
    video.muted = true;
    const track = video.querySelector("track[data-tt-caption-track]");
    return {
      muted: video.muted,
      track: Boolean(track),
      cues: video.textTracks[0]?.cues?.length ?? 0,
    };
  });
  check(
    mutedTrack?.muted === true &&
      mutedTrack.track &&
      mutedTrack.cues >= 1,
    `lightbox: muting bypassed the caption track ${JSON.stringify(mutedTrack)}`,
  );
  await page.evaluate(() => {
    const video = document.querySelector("[data-tt-dialog-video]");
    if (video) video.muted = false;
  });
  check(settled.htmlOverflow === "hidden", "lightbox: html not locked");
  check(settled.bodyOverflow === "hidden", "lightbox: body not locked");
  check(settled.lenisStopped === true, "lightbox: Lenis was not stopped");
  check(
    Math.abs(settled.scrollY - scrollBefore) <= 1,
    `lightbox: scroll moved ${scrollBefore} -> ${settled.scrollY}`,
  );
  check(settled.focusInside, "lightbox: focus not inside the dialog");
  check(settled.overlayX === false, "lightbox: horizontal overflow");
  check(
    near(settled.center.x, settled.viewport.w / 2, 2) &&
      near(settled.center.y, settled.viewport.h / 2, 2),
    `lightbox: not centered (${settled.center.x},${settled.center.y})`,
  );
  check(
    settled.media.x >= -0.5 &&
      settled.media.y >= -0.5 &&
      settled.media.x + settled.media.w <= settled.viewport.w + 0.5 &&
      settled.media.y + settled.media.h <= settled.viewport.h + 0.5,
    "lightbox: video does not fit the viewport",
  );
  check(settled.media.w <= 1280, `lightbox: media width ${settled.media.w}`);
  check(settled.media.radius === "8px", `lightbox: media radius ${settled.media.radius}`);
  check(settled.media.fit === "contain", `lightbox: object-fit ${settled.media.fit}`);
  if (settled.videoRatio) {
    check(
      near(settled.media.w / settled.media.h, settled.videoRatio, 0.02),
      `lightbox: aspect ratio ${(settled.media.w / settled.media.h).toFixed(3)}`,
    );
  }
  check(
    settled.close.w >= 44 && settled.close.h >= 44,
    `lightbox: close target ${settled.close.w}x${settled.close.h}`,
  );
  check(
    settled.close.label.includes("Close") &&
      settled.close.label.includes("testimonial video"),
    `lightbox: close label ${settled.close.label}`,
  );
  check(settled.scrim.opacity >= 0.95, `lightbox: backdrop ${settled.scrim.opacity}`);
  check(settled.scrim.color.includes("0.92"), `lightbox: backdrop colour ${settled.scrim.color}`);
  check(settled.scrim.filter.includes("blur"), "lightbox: backdrop blur missing");
  check(settled.posterDisplay === "none", "lightbox: decorative poster survived");
  check(
    settled.heading.w <= 1.5 &&
      settled.heading.h <= 1.5 &&
      settled.heading.text.includes("Sample Client"),
    "lightbox: accessible name missing or visible",
  );

  // Custom-cursor investigation: record the real stacking context instead of
  // assuming the reported diagnosis. Nothing in this site implements a custom
  // cursor, and the modal is a native top-layer dialog.
  const cursor = await page.evaluate(() => {
    const dialog = document.querySelector("[data-tt-dialog]");
    const stackAt = (x, y) =>
      document.elementsFromPoint(x, y).slice(0, 4).map((node) => ({
        tag: node.tagName.toLowerCase(),
        hook: [...node.attributes]
          .filter((attribute) => attribute.name.startsWith("data-"))
          .map((attribute) => attribute.name)
          .join(","),
        inDialog: Boolean(node.closest("[data-tt-dialog]")),
      }));
    return {
      customCursorNodes: document.querySelectorAll(
        "[data-cursor], [data-custom-cursor], .custom-cursor, .cursor-follower",
      ).length,
      zCursorToken: getComputedStyle(document.documentElement)
        .getPropertyValue("--z-cursor")
        .trim(),
      fixedHighLayers: [...document.querySelectorAll("body *")]
        .filter((element) => {
          const style = getComputedStyle(element);
          return (
            style.position === "fixed" &&
            Number(style.zIndex) >= 40 &&
            !element.closest("[data-tt-dialog]")
          );
        })
        .map((element) => ({
          tag: element.tagName.toLowerCase(),
          z: getComputedStyle(element).zIndex,
          pointerEvents: getComputedStyle(element).pointerEvents,
        })),
      dialogModal: dialog.matches(":modal"),
      stacks: [
        { at: [720, 40], nodes: stackAt(720, 40) },
        { at: [40, 40], nodes: stackAt(40, 40) },
        { at: [1400, 860], nodes: stackAt(1400, 860) },
        { at: [200, 200], nodes: stackAt(200, 200) },
      ],
    };
  });
  check(cursor.customCursorNodes === 0, "cursor: a custom cursor node is present");
  check(cursor.dialogModal, "cursor: the dialog is not in the top layer");
  check(
    cursor.stacks.every((entry) => entry.nodes[0]?.inDialog),
    `cursor: page chrome paints above the dialog (${JSON.stringify(cursor.stacks)})`,
  );
  results.cursor = {
    conclusion:
      "Not reproducible. The repository has no custom cursor implementation; the modal is a native :modal top-layer dialog and the visible pointer is browser-native.",
    customCursorNodes: cursor.customCursorNodes,
    zCursorToken: cursor.zCursorToken,
    dialogModal: cursor.dialogModal,
    fixedHighLayers: cursor.fixedHighLayers,
    stacks: cursor.stacks,
  };

  await page.mouse.move(240, 260);
  await page.screenshot({ path: path.join(OUT, "cursor-dialog.png") });
  await page.screenshot({ path: path.join(OUT, "video-dialog.png") });

  // Native playback.
  await page.evaluate(() => {
    const video = document.querySelector("[data-tt-dialog-video]");
    if (video) video.play().catch(() => {});
  });
  await page.waitForTimeout(450);
  const playback = await page.evaluate(() => {
    const video = document.querySelector("[data-tt-dialog-video]");
    return {
      paused: video.paused,
      time: +video.currentTime.toFixed(2),
      players: document.querySelectorAll("[data-tt-dialog] video").length,
    };
  });
  check(playback.paused === false, "lightbox: video did not play");
  check(playback.players === 1, `lightbox: ${playback.players} active players`);

  // Escape close: reverse expansion, immediate pause, lock release, focus return.
  await page.keyboard.press("Escape");
  await page.waitForTimeout(90);
  const closing = await page.evaluate(() => {
    const dialog = document.querySelector("[data-tt-dialog]");
    const video = document.querySelector("[data-tt-dialog-video]");
    const poster = document.querySelector("[data-tt-dialog-poster]");
    return {
      present: Boolean(dialog),
      paused: video?.paused ?? null,
      posterDisplay: poster ? getComputedStyle(poster).display : null,
      locked: document.documentElement.style.overflow,
    };
  });
  check(closing.present, "lightbox: closed without choreography");
  check(closing.paused === true, "lightbox: playback did not pause on close");
  check(closing.posterDisplay === "block", "lightbox: reverse poster missing");
  check(closing.locked === "hidden", "lightbox: lock released mid-close");

  await page.waitForFunction(
    () => !document.querySelector("[data-tt-dialog]"),
    null,
    { timeout: 5000 },
  );
  await page.waitForTimeout(150);
  const closed = await page.evaluate(() => ({
    htmlOverflow: document.documentElement.style.overflow,
    bodyOverflow: document.body.style.overflow,
    scrollY: window.scrollY,
    active: document.activeElement?.getAttribute("aria-label") || "",
    dialog: Boolean(document.querySelector("[data-tt-dialog]")),
    lenisStopped: window.__heroLenis?.instance?.()?.isStopped ?? null,
  }));
  check(closed.htmlOverflow === "", "lightbox: html lock not released");
  check(closed.bodyOverflow === "", "lightbox: body lock not released");
  check(closed.lenisStopped === false, "lightbox: Lenis was not restarted");
  check(Math.abs(closed.scrollY - scrollBefore) <= 1, "lightbox: close moved the page");
  check(!closed.dialog, "lightbox: dialog survived the close");
  check(
    closed.active.includes("development fixture video for Sample Client"),
    `lightbox: focus not restored (${closed.active})`,
  );

  // Close control, backdrop dismissal and rapid double-Escape.
  await openLightbox();
  await waitForDialogSettled(page);
  await page.locator("[data-tt-dialog-close]").click();
  await page.waitForFunction(() => !document.querySelector("[data-tt-dialog]"), null, {
    timeout: 5000,
  });
  await page.waitForTimeout(150);
  check(
    (await page.evaluate(() => document.activeElement?.getAttribute("aria-label") || "")).includes(
      "development fixture video for Sample Client",
    ),
    "lightbox: close control lost focus restoration",
  );

  await openLightbox();
  await waitForDialogSettled(page);
  await page.mouse.click(12, 12);
  await page.waitForFunction(() => !document.querySelector("[data-tt-dialog]"), null, {
    timeout: 5000,
  });
  await page.waitForTimeout(150);
  check(
    (await page.evaluate(() => document.documentElement.style.overflow)) === "",
    "lightbox: backdrop close left the lock on",
  );

  await openLightbox();
  await page.keyboard.press("Escape");
  await page.waitForTimeout(40);
  await page.keyboard.press("Escape");
  await page.waitForFunction(() => !document.querySelector("[data-tt-dialog]"), null, {
    timeout: 5000,
  });
  await page.waitForTimeout(150);
  const rapid = await page.evaluate(() => ({
    dialog: Boolean(document.querySelector("[data-tt-dialog]")),
    poster: Boolean(document.querySelector("[data-tt-dialog-poster]")),
    htmlOverflow: document.documentElement.style.overflow,
    bodyOverflow: document.body.style.overflow,
    active: document.activeElement?.getAttribute("aria-label") || "",
  }));
  check(!rapid.dialog, "lightbox: rapid close left the dialog open");
  check(!rapid.poster, "lightbox: rapid close left a stale poster layer");
  check(
    rapid.htmlOverflow === "" && rapid.bodyOverflow === "",
    "lightbox: rapid close left the scroll locked",
  );
  check(
    rapid.active.includes("development fixture video for Sample Client"),
    "lightbox: rapid close lost focus restoration",
  );

  // Route unmount while the dialog is open must release lock, focus and player.
  await openLightbox();
  await waitForDialogSettled(page);
  await page.evaluate(() => {
    const link = document.querySelector('a[href="/"]');
    if (link) link.click();
  });
  await page.waitForFunction(() => window.location.pathname === "/", null, {
    timeout: 8000,
  });
  await page.waitForTimeout(300);
  const unmounted = await page.evaluate(() => {
    const dialogs = [...document.querySelectorAll("[data-tt-dialog]")];
    return {
      // Next 16 keeps the previous route tree mounted but hidden for Back, so
      // assert on live geometry and playback rather than DOM removal.
      dialogs: dialogs.length,
      openDialogs: dialogs.filter((dialog) => dialog.open).length,
      visibleDialogs: dialogs.filter((dialog) => {
        const rect = dialog.getBoundingClientRect();
        return rect.width > 0 && rect.height > 0;
      }).length,
      playing: [...document.querySelectorAll("[data-tt-dialog] video")].filter(
        (video) => !video.paused,
      ).length,
      htmlOverflow: document.documentElement.style.overflow,
      bodyOverflow: document.body.style.overflow,
      lenisStopped: window.__heroLenis?.instance?.()?.isStopped ?? null,
    };
  });
  check(unmounted.openDialogs === 0, "lightbox: route unmount left an open dialog");
  check(
    unmounted.visibleDialogs === 0,
    "lightbox: route unmount left a visible dialog",
  );
  check(unmounted.playing === 0, "lightbox: route unmount left a playing video");
  check(
    unmounted.htmlOverflow === "" && unmounted.bodyOverflow === "",
    "lightbox: route unmount left the scroll locked",
  );
  check(unmounted.lenisStopped === false, "lightbox: route unmount left Lenis stopped");

  // The shared component must still open and close its lightbox on `/` after the
  // Services dialog lifecycle, proving one implementation across both routes.
  const homeSection = await page.evaluate(() => {
    const sections = [...document.querySelectorAll("[data-testimonials]")].filter(
      (section) => {
        const rect = section.getBoundingClientRect();
        return rect.width > 0 && rect.height > 0;
      },
    );
    if (sections.length === 0) return 0;
    const top = sections[0].getBoundingClientRect().top + window.scrollY - 90;
    const lenis = window.__heroLenis?.instance?.();
    if (lenis) lenis.scrollTo(top, { immediate: true, force: true });
    else window.scrollTo({ top, behavior: "instant" });
    return sections.length;
  });
  check(homeSection === 1, `lightbox: ${homeSection} visible homepage testimonial sections`);
  await page.waitForTimeout(800);
  const homePlay = await page.evaluate(() => {
    const play = [...document.querySelectorAll("[data-tt-play]")].find((control) => {
      const rect = control.getBoundingClientRect();
      return rect.width > 0 && rect.height > 0;
    });
    if (!play) return null;
    play.scrollIntoView({ block: "center" });
    const rect = play.getBoundingClientRect();
    return { x: rect.x + rect.width / 2, y: rect.y + rect.height / 2 };
  });
  check(homePlay !== null, "lightbox: homepage play control missing");
  if (homePlay) {
    await page.mouse.click(homePlay.x, homePlay.y);
  }
  await page.waitForFunction(
    () => Boolean(document.querySelector("[data-tt-dialog][open]")),
    null,
    { timeout: 5000 },
  );
  await waitForDialogSettled(page);
  await page.keyboard.press("Escape");
  await page.waitForFunction(
    () =>
      [...document.querySelectorAll("[data-tt-dialog]")].every(
        (dialog) => !dialog.open,
      ),
    null,
    { timeout: 5000 },
  );
  await page.waitForTimeout(180);
  const homeLightbox = await page.evaluate(() => ({
    dialogs: document.querySelectorAll("[data-tt-dialog][open]").length,
    visible: [...document.querySelectorAll("[data-tt-dialog]")].filter((dialog) => {
      const rect = dialog.getBoundingClientRect();
      return rect.width > 0 && rect.height > 0;
    }).length,
    htmlOverflow: document.documentElement.style.overflow,
    lenisStopped: window.__heroLenis?.instance?.()?.isStopped ?? null,
  }));
  check(homeLightbox.dialogs === 0, "lightbox: homepage dialog stayed open");
  check(homeLightbox.visible === 0, "lightbox: homepage dialog stayed visible");
  check(homeLightbox.htmlOverflow === "", "lightbox: homepage close left the lock on");
  check(homeLightbox.lenisStopped === false, "lightbox: homepage close left Lenis stopped");
  check(desktop.errors.length === 0, `services: console errors ${desktop.errors.join(" | ")}`);
  check(home.errors.length === 0, `homepage: console errors ${home.errors.join(" | ")}`);

  results.services = {
    order: state.order,
    section: state.section,
    proofBottom: state.proof?.bottom,
    footerTop: state.footer?.top,
    pageHeight: state.pageHeight,
    card: { width: card.rect.width, height: card.rect.height },
    status: nav.status,
    wheel: { from: beforeWheel.y, to: afterWheel.y },
  };
  results.lightbox = {
    opening,
    settled,
    playback,
    cursor: results.cursor,
    focusReturned: closed.active.includes(
      "development fixture video for Sample Client",
    ),
    routeUnmount: unmounted,
    homepage: homeLightbox,
  };

  await desktop.context.close();
  await home.context.close();

  // --------------------------------------------------------------- dark theme
  const dark = await open(browser, { path: "/services", colorScheme: "dark" });
  await dark.page
    .waitForFunction(() => document.documentElement.classList.contains("dark"), null, {
      timeout: 8000,
    })
    .catch(() => {});
  await scrollToSection(dark.page);
  await dark.page.waitForTimeout(700);
  const darkState = await dark.page.evaluate(READ_SERVICES);
  check(darkState.theme === "dark", `dark: theme ${darkState.theme}`);
  check(
    darkState.sectionBg === "rgb(21, 14, 52)",
    `dark: section surface ${darkState.sectionBg}`,
  );
  check(darkState.cardBg === "rgb(30, 22, 66)", `dark: card surface ${darkState.cardBg}`);
  await captureSection(dark.page, "services-dark.png");
  check(dark.errors.length === 0, `dark: console errors ${dark.errors.join(" | ")}`);
  results.dark = { sectionBg: darkState.sectionBg, cardBg: darkState.cardBg };
  await dark.context.close();

  // ------------------------------------------------------------------ tablet
  const tablet = await open(browser, {
    path: "/services",
    viewport: { width: 834, height: 1112 },
  });
  await scrollToSection(tablet.page);
  await tablet.page.waitForTimeout(700);
  const tabletState = await tablet.page.evaluate(READ_SERVICES);
  check(tabletState.present, "tablet: section missing");
  checkCards(tabletState, "tablet", 3);
  check(tabletState.overflow === false, "tablet: horizontal overflow");
  check(
    tabletState.cards[0].mediaHeight > 200,
    `tablet: media collapsed (${tabletState.cards[0].mediaHeight})`,
  );
  await captureSection(tablet.page, "tablet.png");
  check(tablet.errors.length === 0, `tablet: console errors ${tablet.errors.join(" | ")}`);
  results.tablet = {
    card: tabletState.cards[0].rect,
    section: tabletState.section,
  };
  await tablet.context.close();

  // ------------------------------------------------------------------ mobile
  const mobile = await open(browser, {
    path: "/services",
    viewport: { width: 390, height: 844 },
    hasTouch: true,
    isMobile: true,
  });
  await scrollToSection(mobile.page);
  await mobile.page.waitForTimeout(800);
  const mobileState = await mobile.page.evaluate(READ_SERVICES);
  check(mobileState.present, "mobile: section missing");
  checkCards(mobileState, "mobile", 3);
  check(mobileState.overflow === false, "mobile: horizontal overflow");
  const mobileCard = mobileState.cards[0];
  check(
    mobileCard.rect.width >= 330 && mobileCard.rect.width <= 362,
    `mobile: card width ${mobileCard.rect.width}`,
  );
  check(
    mobileState.cards[1].rect.left >= mobileState.cards[0].rect.right - 1,
    "mobile: more than one card is visible",
  );
  await captureSection(mobile.page, "mobile-carousel.png");

  const touchAction = await mobile.page.evaluate(
    () => getComputedStyle(document.querySelector("[data-tt-track]")).touchAction,
  );
  check(touchAction === "auto", `mobile: touch-action ${touchAction}`);
  const client = await mobile.context.newCDPSession(mobile.page);
  const swipe = async (from, to) => {
    await client.send("Input.dispatchTouchEvent", {
      type: "touchStart",
      touchPoints: [{ x: from.x, y: from.y }],
    });
    for (let index = 1; index <= 8; index += 1) {
      await client.send("Input.dispatchTouchEvent", {
        type: "touchMove",
        touchPoints: [
          {
            x: from.x + (to.x - from.x) * (index / 8),
            y: from.y + (to.y - from.y) * (index / 8),
          },
        ],
      });
      await mobile.page.waitForTimeout(16);
    }
    await client.send("Input.dispatchTouchEvent", {
      type: "touchEnd",
      touchPoints: [],
    });
    await mobile.page.waitForTimeout(900);
  };
  const mobileTrackBox = await mobile.page.locator("[data-tt-track]").boundingBox();
  const mobileBefore = await mobile.page.evaluate(() => ({
    y: window.scrollY,
    x: document.querySelector("[data-tt-track]").scrollLeft,
  }));
  await swipe(
    {
      x: mobileTrackBox.x + mobileTrackBox.width - 50,
      y: mobileTrackBox.y + 120,
    },
    { x: mobileTrackBox.x + 40, y: mobileTrackBox.y + 120 },
  );
  const mobileAfter = await mobile.page.evaluate(() => ({
    y: window.scrollY,
    x: document.querySelector("[data-tt-track]").scrollLeft,
  }));
  check(
    mobileAfter.x > mobileBefore.x + 60,
    `mobile: horizontal swipe did not move the carousel (${mobileBefore.x} -> ${mobileAfter.x})`,
  );
  check(
    Math.abs(mobileAfter.y - mobileBefore.y) <= 2,
    "mobile: horizontal swipe scrolled the page",
  );

  await mobile.page.evaluate(() => {
    document.querySelector("[data-tt-track]").scrollLeft = 0;
  });
  await mobile.page.waitForTimeout(250);
  await swipe(
    { x: mobileTrackBox.x + mobileTrackBox.width / 2, y: mobileTrackBox.y + 260 },
    { x: mobileTrackBox.x + mobileTrackBox.width / 2, y: mobileTrackBox.y + 120 },
  );
  const mobileVertical = await mobile.page.evaluate(() => ({
    y: window.scrollY,
    x: document.querySelector("[data-tt-track]").scrollLeft,
  }));
  check(
    mobileVertical.y > mobileBefore.y + 40,
    "mobile: vertical swipe did not scroll the page",
  );

  // One-tap video + viewport-safe lightbox.
  await mobile.page.evaluate(() => {
    document.querySelector("[data-tt-track]").scrollLeft = 0;
    const play = document.querySelector("[data-tt-play]");
    play?.scrollIntoView({ block: "center" });
  });
  await mobile.page.waitForTimeout(400);
  await mobile.page.locator("[data-tt-play]").first().click();
  await mobile.page.waitForFunction(
    () => Boolean(document.querySelector("[data-tt-dialog][open]")),
    null,
    { timeout: 5000 },
  );
  await waitForDialogSettled(mobile.page);
  const mobileDialog = await mobile.page.evaluate(() => {
    const media = document.querySelector("[data-tt-dialog-media]");
    const close = document.querySelector("[data-tt-dialog-close]");
    const mediaBox = media.getBoundingClientRect();
    const closeBox = close.getBoundingClientRect();
    return {
      media: {
        x: +mediaBox.x.toFixed(1),
        y: +mediaBox.y.toFixed(1),
        w: +mediaBox.width.toFixed(1),
        h: +mediaBox.height.toFixed(1),
      },
      center: {
        x: +(mediaBox.x + mediaBox.width / 2).toFixed(1),
        y: +(mediaBox.y + mediaBox.height / 2).toFixed(1),
      },
      viewport: { w: window.innerWidth, h: window.innerHeight },
      close: {
        x: +closeBox.x.toFixed(1),
        y: +closeBox.y.toFixed(1),
        w: +closeBox.width.toFixed(1),
        h: +closeBox.height.toFixed(1),
      },
      fits:
        mediaBox.left >= -0.5 &&
        mediaBox.top >= -0.5 &&
        mediaBox.right <= window.innerWidth + 0.5 &&
        mediaBox.bottom <= window.innerHeight + 0.5,
      overflowX: document.documentElement.scrollWidth > window.innerWidth + 1,
    };
  });
  check(
    near(mobileDialog.center.x, mobileDialog.viewport.w / 2, 2) &&
      near(mobileDialog.center.y, mobileDialog.viewport.h / 2, 2),
    "mobile: lightbox is not centered",
  );
  check(mobileDialog.fits, "mobile: lightbox does not fit the viewport");
  check(mobileDialog.overflowX === false, "mobile: lightbox horizontal overflow");
  check(
    mobileDialog.close.w >= 44 && mobileDialog.close.h >= 44,
    `mobile: close target ${mobileDialog.close.w}x${mobileDialog.close.h}`,
  );
  check(
    mobileDialog.close.x + mobileDialog.close.w <= mobileDialog.viewport.w &&
      mobileDialog.close.y >= 0,
    "mobile: close control outside the safe area",
  );
  await mobile.page.screenshot({ path: path.join(OUT, "video-dialog-mobile.png") });
  await mobile.page.keyboard.press("Escape");
  await mobile.page.waitForFunction(() => !document.querySelector("[data-tt-dialog]"), null, {
    timeout: 5000,
  });
  await mobile.page.waitForTimeout(150);
  check(
    (await mobile.page.evaluate(() => document.documentElement.style.overflow)) === "",
    "mobile: scroll lock left on",
  );
  check(mobile.errors.length === 0, `mobile: console errors ${mobile.errors.join(" | ")}`);
  results.mobile = {
    card: mobileCard.rect,
    swipe: mobileAfter.x - mobileBefore.x,
    dialog: mobileDialog,
  };
  await mobile.context.close();

  // ------------------------------------------------------------ enlarged text
  const enlarged = await open(browser, { path: "/services", fontSize: 24 });
  await scrollToSection(enlarged.page);
  await enlarged.page.waitForTimeout(800);
  const enlargedState = await enlarged.page.evaluate(READ_SERVICES);
  check(enlargedState.present, "enlarged: section missing");
  checkCards(enlargedState, "enlarged", 3);
  check(enlargedState.overflow === false, "enlarged: horizontal overflow");
  check(
    enlargedState.section && enlargedState.section.height < 1200,
    `enlarged: section grows to ${enlargedState.section?.height}`,
  );
  check(
    enlargedState.next && enlargedState.next.label === "Next testimonial",
    "enlarged: control label",
  );
  await captureSection(enlarged.page, "enlarged.png");
  check(enlarged.errors.length === 0, `enlarged: console errors ${enlarged.errors.join(" | ")}`);
  results.enlarged = { section: enlargedState.section };
  await enlarged.context.close();

  // ---------------------------------------------------------- reduced motion
  const reduced = await open(browser, { path: "/services", reduced: true });
  await reduced.page
    .waitForFunction(
      () =>
        document
          .querySelector("[data-tt-carousel]")
          ?.getAttribute("data-tt-motion") === "off",
      null,
      { timeout: 8000 },
    )
    .catch(() => {});
  await scrollToSection(reduced.page);
  await reduced.page.waitForTimeout(500);
  const reducedState = await reduced.page.evaluate(READ_SERVICES);
  check(reducedState.present, "reduced: section missing");
  checkCards(reducedState, "reduced", 3);
  const transforms = await reduced.page.evaluate(() =>
    [...document.querySelectorAll("[data-tt-card]")].map(
      (item) => getComputedStyle(item).transform,
    ),
  );
  check(
    transforms.every(
      (value) => value === "none" || value === "matrix(1, 0, 0, 1, 0, 0)",
    ),
    `reduced: decorative transform present ${transforms.join(" | ")}`,
  );
  await reduced.page.locator("[data-tt-next]").click();
  await reduced.page.waitForTimeout(90);
  const reducedNav = await reduced.page.evaluate(READ_SERVICES);
  check(reducedNav.status === "02 / 03", `reduced: navigation ${reducedNav.status}`);
  check(
    reducedNav.track.scrollLeft >=
      reducedNav.cards[1].rect.left - reducedNav.track.rect.left - 2,
    "reduced: navigation was not immediate",
  );
  await captureSection(reduced.page, "reduced-motion.png");

  await reduced.page.locator("[data-tt-play]").first().click();
  await reduced.page.waitForFunction(
    () => Boolean(document.querySelector("[data-tt-dialog][open]")),
    null,
    { timeout: 5000 },
  );
  await reduced.page.waitForTimeout(80);
  const reducedDialog = await reduced.page.evaluate(() => {
    const post = document.querySelector("[data-tt-dialog-poster]");
    const video = document.querySelector("[data-tt-dialog-video]");
    const media = document.querySelector("[data-tt-dialog-media]");
    const close = document.querySelector("[data-tt-dialog-close]");
    const box = media.getBoundingClientRect();
    return {
      posterDisplay: post ? getComputedStyle(post).display : null,
      videoOpacity: +getComputedStyle(video).opacity,
      mediaOpacity: +getComputedStyle(media).opacity,
      closeOpacity: +getComputedStyle(close).opacity,
      closeTransform: getComputedStyle(close).transform,
      center: {
        x: +(box.x + box.width / 2).toFixed(1),
        y: +(box.y + box.height / 2).toFixed(1),
      },
      viewport: { w: window.innerWidth, h: window.innerHeight },
    };
  });
  check(reducedDialog.posterDisplay === "none", "reduced: still expands the poster");
  check(reducedDialog.videoOpacity === 1, "reduced: player not visible");
  check(reducedDialog.closeOpacity === 1, "reduced: close not visible");
  check(reducedDialog.closeTransform === "none", "reduced: close keeps a rotation");
  check(
    near(reducedDialog.center.x, reducedDialog.viewport.w / 2, 2) &&
      near(reducedDialog.center.y, reducedDialog.viewport.h / 2, 2),
    "reduced: lightbox not centered",
  );
  const reducedStart = Date.now();
  await reduced.page.keyboard.press("Escape");
  await reduced.page.waitForFunction(() => !document.querySelector("[data-tt-dialog]"), null, {
    timeout: 3000,
  });
  const reducedCloseMs = Date.now() - reducedStart;
  check(reducedCloseMs <= 400, `reduced: close took ${reducedCloseMs}ms`);
  check(
    (await reduced.page.evaluate(() => document.documentElement.style.overflow)) === "",
    "reduced: close left the lock on",
  );
  check(reduced.errors.length === 0, `reduced: console errors ${reduced.errors.join(" | ")}`);
  results.reduced = { navigation: reducedNav.status, closeMs: reducedCloseMs };
  await reduced.context.close();

  // ------------------------------------------------------------- no JavaScript
  const nojs = await open(browser, {
    path: "/services",
    javaScriptEnabled: false,
    settle: 400,
  });
  const nojsState = await nojs.page.evaluate(READ_SERVICES);
  check(nojsState.present, "nojs: section missing");
  checkCards(nojsState, "nojs", 3);
  check(nojsState.overflow === false, "nojs: horizontal overflow");
  check(
    nojsState.cards[0].playHref === FIXTURE_VIDEO,
    "nojs: genuine video destination missing",
  );
  check(
    nojsState.track && nojsState.track.scrollWidth > nojsState.track.clientWidth,
    "nojs: testimonials are not reachable by native scrolling",
  );
  await nojs.page.locator("[data-tt-track]").scrollIntoViewIfNeeded();
  await nojs.page.waitForTimeout(800);
  await nojs.page.screenshot({ path: path.join(OUT, "no-javascript.png") });
  check(nojs.errors.length === 0, `nojs: console errors ${nojs.errors.join(" | ")}`);
  results.nojs = { cards: nojsState.cards.length };
  await nojs.context.close();

  // ---------------------------------------------------------------- recording
  await runRecording(browser);
}

async function runSingle(browser) {
  const tag = "single";
  const { context, page, errors, status } = await open(browser, { path: "/services" });
  check(status === 200, `${tag}: status ${status}`);
  await scrollToSection(page);
  await page.waitForTimeout(700);
  const state = await page.evaluate(READ_SERVICES);

  check(state.present, `${tag}: section missing`);
  checkOrder(state, tag, true);
  checkIntro(state, tag);
  checkCards(state, tag, 1);
  check(state.overflow === false, `${tag}: horizontal overflow`);
  check(!state.controls, `${tag}: carousel controls rendered for one record`);
  check(state.status === "", `${tag}: multi-item progress "${state.status}"`);
  check(!state.prev && !state.next, `${tag}: previous/next rendered for one record`);
  check(
    state.track?.roleDescription === null,
    `${tag}: carousel roledescription ${state.track?.roleDescription}`,
  );
  check(state.track?.label === "Client testimonial", `${tag}: track label ${state.track?.label}`);
  check(state.track?.tabIndex === -1, `${tag}: single track is a tab stop`);
  check(state.cards[0].label === "Testimonial", `${tag}: card label ${state.cards[0].label}`);
  check(
    state.section && state.section.height <= 1100,
    `${tag}: section height ${state.section?.height}`,
  );
  await captureSection(page, "single-record.png");

  // The same lightbox still opens from the single card and restores focus.
  await page.locator("[data-tt-play]").first().scrollIntoViewIfNeeded();
  await page.waitForTimeout(300);
  await page.locator("[data-tt-play]").first().click();
  await page.waitForFunction(
    () => Boolean(document.querySelector("[data-tt-dialog][open]")),
    null,
    { timeout: 5000 },
  );
  await waitForDialogSettled(page);
  await page.keyboard.press("Escape");
  await page.waitForFunction(() => !document.querySelector("[data-tt-dialog]"), null, {
    timeout: 5000,
  });
  await page.waitForTimeout(200);
  check(
    (await page.evaluate(() => document.documentElement.style.overflow)) === "",
    `${tag}: close left the scroll locked`,
  );
  check(errors.length === 0, `${tag}: console errors ${errors.join(" | ")}`);

  results.single = {
    cards: state.cards.length,
    controls: state.controls,
    track: state.track,
    label: state.cards[0].label,
    section: state.section,
  };
  await context.close();
}

async function runEmpty(browser) {
  const tag = "empty";

  const services = await open(browser, { path: "/services" });
  check(services.status === 200, `${tag}: services status ${services.status}`);
  const state = await services.page.evaluate(READ_SERVICES);
  check(!state.present, `${tag}: testimonial section is published on /services`);
  checkOrder(state, tag, false);
  check(state.overflow === false, `${tag}: services horizontal overflow`);
  check(
    state.pageHeight > 10000 && state.pageHeight < 11500,
    `${tag}: services page height ${state.pageHeight} (no reserved testimonial space)`,
  );
  check(
    state.proof && state.faq && state.footer &&
      Math.abs(state.faq.top - state.proof.bottom) <= 1 &&
      Math.abs(state.footer.top - state.faq.bottom) <= 1,
    `${tag}: proof/FAQ/footer do not meet (${(
      state.faq?.top - state.proof?.bottom
    ).toFixed(1)} / ${(state.footer?.top - state.faq?.bottom).toFixed(1)})`,
  );

  const body = await services.page.evaluate(() => document.body.innerHTML);
  [
    "data-testimonials",
    "data-tt-card",
    "data-tt-dialog",
    "Placeholder Studio",
    "Sample Client",
    "Fixture Client",
    "Example Group",
  ].forEach((needle) => {
    check(!body.includes(needle), `${tag}: unapproved content "${needle}" in /services HTML`);
  });

  const home = await open(browser, { path: "/" });
  const homeState = await home.page.evaluate(READ_HOME);
  check(
    homeState.order.join(" > ") ===
      "hero > next-level > selected-work > studio > capabilities",
    `${tag}: homepage order ${homeState.order.join(" > ")}`,
  );
  check(!homeState.present, `${tag}: testimonial section is published on /`);
  const homeBody = await home.page.evaluate(() => document.body.innerHTML);
  ["data-tt-card", "Sample Client", "Fixture Client", "Example Group"].forEach(
    (needle) => {
      check(!homeBody.includes(needle), `${tag}: unapproved content "${needle}" in / HTML`);
    },
  );

  await services.page.evaluate(() => {
    const proof = document.querySelector("[data-service-proof]");
    const top = proof.getBoundingClientRect().bottom + window.scrollY - window.innerHeight + 120;
    const lenis = window.__heroLenis?.instance?.();
    if (lenis) lenis.scrollTo(top, { immediate: true, force: true });
    else window.scrollTo({ top, behavior: "instant" });
  });
  await services.page
    .waitForFunction(
      () => {
        const images = [
          ...document.querySelectorAll("[data-service-proof] img"),
        ];
        return (
          images.length > 0 &&
          images.every((image) => image.complete && image.naturalWidth > 0)
        );
      },
      null,
      { timeout: 8000 },
    )
    .catch(() => {});
  await services.page.waitForTimeout(600);
  await hideChrome(services.page);
  await services.page.screenshot({ path: path.join(OUT, "production-absent.png") });

  check(
    services.errors.length === 0,
    `${tag}: services console errors ${services.errors.join(" | ")}`,
  );
  check(home.errors.length === 0, `${tag}: homepage console errors ${home.errors.join(" | ")}`);

  results.empty = {
    services: {
      present: false,
      order: state.order,
      pageHeight: state.pageHeight,
      proofBottom: state.proof?.bottom,
      footerTop: state.footer?.top,
    },
    homepage: { present: false, order: homeState.order },
    publication: "BLOCKED - no owner-approved testimonial records",
  };
  results.publication = "BLOCKED";
  await services.context.close();
  await home.context.close();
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
  const target = path.join(OUT, "services-testimonials.mp4");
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

  const top = await page.evaluate(() => {
    const section = document.querySelector("[data-testimonials]");
    const proof = document.querySelector("[data-service-proof]");
    return {
      proof: proof?.getBoundingClientRect().bottom + window.scrollY,
      start: section?.getBoundingClientRect().top + window.scrollY,
    };
  });
  if (!top.start) {
    await context.close();
    results.recording = { skipped: true };
    return;
  }

  const scroll = async (value) => {
    await page.evaluate((y) => {
      const lenis = window.__heroLenis?.instance?.();
      if (lenis) lenis.scrollTo(y, { immediate: true, force: true });
      else window.scrollTo({ top: y, behavior: "instant" });
    }, value);
  };

  // Expertise in Action -> Testimonials.
  await scroll(top.proof - 320);
  await hold(6);
  for (let index = 1; index <= 10; index += 1) {
    await scroll(top.proof - 320 + (index / 10) * 300);
    await capture(60);
  }
  await hold(5);

  // Video opening, native playback and reverse close.
  const playBox = await page.locator("[data-tt-play]").first().boundingBox();
  if (playBox) {
    await page.mouse.click(playBox.x + playBox.width / 2, playBox.y + playBox.height / 2);
    await page.waitForFunction(
      () => Boolean(document.querySelector("[data-tt-dialog][open]")),
      null,
      { timeout: 5000 },
    );
    for (let index = 0; index < 16; index += 1) await capture(45);
    await waitForDialogSettled(page);
    await hold(3, 90);
    await page.evaluate(() => {
      const video = document.querySelector("[data-tt-dialog-video]");
      if (video) video.play().catch(() => {});
    });
    await hold(12, 90);
    await page.keyboard.press("Escape");
    for (let index = 0; index < 14; index += 1) await capture(50);
    await page.waitForFunction(() => !document.querySelector("[data-tt-dialog]"), null, {
      timeout: 5000,
    });
    await hold(3, 90);
  }

  // Natural footer transition.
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
    await capture(70);
  }
  await hold(8, 90);

  await context.close();
  results.recording = encodeRecording(framesDir, target, frame);
}

async function main() {
  const browser = await chromium.launch(launchOptions());
  try {
    if (MODE === "empty") {
      await runEmpty(browser);
    } else if (MODE === "single") {
      await runSingle(browser);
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
