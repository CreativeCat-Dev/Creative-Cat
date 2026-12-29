/*
 * DEL-04 / DEL-04.2 — Client Relationships & Testimonials verification.
 *
 * Read-only checks against the running site. The production build renders no
 * testimonial content until an approved collection exists, so the script has
 * two modes:
 *
 *   TT_EXPECT=fixtures  development build: labelled fixtures exercise the
 *                       carousel, responsive layout, keyboard, touch, reduced
 *                       motion, no-JS, enlarged text and the cinematic video
 *                       lightbox (centering, expansion, playback, closing).
 *   TT_EXPECT=empty     fresh production build: the section is absent, no
 *                       fixture or invented client copy is in the document,
 *                       and the finalized homepage order is intact.
 *
 * Usage:
 *   TT_EXPECT=fixtures HERO_BASE_URL=http://localhost:3000/ node tests/e2e/testimonials.js
 *   TT_EXPECT=empty    HERO_BASE_URL=http://localhost:3100/ node tests/e2e/testimonials.js
 *
 * Recording (optional):
 *   FFMPEG_PATH=C:/.../ffmpeg.exe TT_EXPECT=fixtures ... node tests/e2e/testimonials.js
 *
 * Artefacts are written to `tests/.local/out/testimonials/` by default; set
 * TT_OUT to keep a separate run.
 */

const fs = require("node:fs");
const path = require("node:path");
const { execFileSync } = require("node:child_process");
const { chromium, launchOptions } = require("../lib/playwright");
const { out } = require("../lib/paths");

const BASE = process.env.HERO_BASE_URL || "http://localhost:3000/";
const OUT = out(process.env.TT_OUT || "testimonials");
const EXPECT = (process.env.TT_EXPECT || "auto").toLowerCase();
const FFMPEG = process.env.FFMPEG_PATH;

const FINAL_ORDER =
  "hero > next-level > selected-work > studio > capabilities > testimonials";
const EMPTY_ORDER =
  "hero > next-level > selected-work > studio > capabilities";

const failures = [];
const results = {};
const knownWarnings = [];

/**
 * The DEL-STUDIO sculpture resolves `data-theme` from next-themes on the
 * client, so a dark-system homepage hydrates with a light server attribute.
 * This predates DEL-04 (it reproduces on `/` without this section and is absent
 * from every other route); it is recorded separately rather than attributed to
 * the testimonial section. Section 17 of the DEL-04 brief asks for exactly this.
 */
function isKnownStudioHydrationWarning(text) {
  return (
    /hydrated but some attributes of the server rendered HTML/i.test(text) &&
    text.includes("data-theme")
  );
}

function check(condition, message) {
  if (!condition) {
    failures.push(message);
    console.log(`FAIL ${message}`);
  }
}

function near(actual, expected, tolerance) {
  return Math.abs(actual - expected) <= tolerance;
}

/**
 * DEL-04.2: the cinematic opening is a GSAP timeline, so a fixed timeout is
 * not reliable across machines. Wait for its final state instead: the poster
 * layer removed, the real player fully visible and the backdrop opaque.
 */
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
    if (isKnownStudioHydrationWarning(text)) {
      knownWarnings.push(text.slice(0, 220));
      return;
    }
    errors.push(text);
  });

  const response = await page.goto(BASE, { waitUntil: "networkidle" });
  if (options.javaScriptEnabled !== false) {
    await page.evaluate(() => document.fonts.ready).catch(() => {});
  }
  await page.waitForTimeout(options.settle ?? 1200);

  return { context, page, errors, status: response?.status() ?? 0 };
}

const READ = () => {
  const section = document.querySelector("[data-testimonials]");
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

  const base = {
    present: Boolean(section),
    order,
    overflow:
      document.documentElement.scrollWidth >
      document.documentElement.clientWidth + 1,
    theme: document.documentElement.classList.contains("dark") ? "dark" : "light",
  };

  if (!section) return base;

  const track = section.querySelector("[data-tt-track]");
  const header = section.querySelector("[data-tt-header]");
  const cards = [...section.querySelectorAll("[data-tt-card]")];
  const rect = (element) => {
    if (!element) return null;
    const box = element.getBoundingClientRect();
    return {
      top: +box.top.toFixed(2),
      right: +box.right.toFixed(2),
      bottom: +box.bottom.toFixed(2),
      left: +box.left.toFixed(2),
      width: +box.width.toFixed(2),
      height: +box.height.toFixed(2),
    };
  };

  const cardData = cards.map((card) => {
    const copy = card.querySelector("[data-tt-copy]");
    const media = card.querySelector("[data-tt-media]");
    const quote = card.querySelector("[data-tt-quote]");
    const play = card.querySelector("[data-tt-play]");
    const image = card.querySelector("[data-tt-media-image]");
    const logo = card.querySelector("[data-tt-logo]");
    const box = card.getBoundingClientRect();

    return {
      media: card.getAttribute("data-media"),
      label: card.getAttribute("aria-label"),
      rect: rect(card),
      copyWidth: copy ? +copy.getBoundingClientRect().width.toFixed(2) : 0,
      mediaWidth: media ? +media.getBoundingClientRect().width.toFixed(2) : 0,
      copyRect: rect(copy),
      mediaRect: rect(media),
      quote: quote?.textContent?.trim() ?? "",
      quoteRect: rect(quote),
      name: card.querySelector("[data-tt-name]")?.textContent?.trim() ?? "",
      role: card.querySelector("[data-tt-role]")?.textContent?.trim() ?? "",
      logo:
        logo?.querySelector("img")?.getAttribute("alt") ||
        logo?.textContent?.trim() ||
        "",
      playHref: play?.getAttribute("href") ?? "",
      playLabel: play?.getAttribute("aria-label") ?? "",
      imageSrc: image?.getAttribute("src") ?? "",
      imageAlt: image?.getAttribute("alt") ?? "",
      cardOverflow: card.scrollHeight > card.clientHeight + 1,
      rectBottomToQuote:
        quote && box ? +(box.bottom - quote.getBoundingClientRect().bottom).toFixed(2) : 0,
    };
  });

  return {
    ...base,
    fixture: section.getAttribute("data-tt-fixture"),
    previewBanner: Boolean(section.querySelector("[data-tt-fixture-note]")),
    gapAboveHeader: header
      ? +(
          header.getBoundingClientRect().top -
          section.getBoundingClientRect().top -
          parseFloat(getComputedStyle(section).paddingTop)
        ).toFixed(2)
      : null,
    eyebrow: section.querySelector("[data-tt-eyebrow]")?.textContent?.trim() ?? "",
    title: section.querySelector("[data-tt-title]")?.textContent?.trim() ?? "",
    support: section.querySelector("[data-tt-support]")?.textContent?.trim() ?? "",
    sectionRect: rect(section),
    sectionBg: getComputedStyle(section).backgroundColor,
    cardBg: cards[0] ? getComputedStyle(cards[0]).backgroundColor : null,
    titleColor: section.querySelector("[data-tt-title]")
      ? getComputedStyle(section.querySelector("[data-tt-title]")).color
      : null,
    track: track
      ? {
          rect: rect(track),
          scrollLeft: +track.scrollLeft.toFixed(1),
          maxScroll: Math.max(0, track.scrollWidth - track.clientWidth),
          scrollWidth: track.scrollWidth,
          clientWidth: track.clientWidth,
          gap: parseFloat(getComputedStyle(track).columnGap) || 0,
          snap: getComputedStyle(track).scrollSnapType,
          overflowX: getComputedStyle(track).overflowX,
          touchAction: getComputedStyle(track).touchAction,
          role: track.getAttribute("role"),
          roleDescription: track.getAttribute("aria-roledescription"),
          label: track.getAttribute("aria-label"),
          tabIndex: track.tabIndex,
        }
      : null,
    status: section.querySelector("[data-tt-status]")?.textContent?.replace(/\s+/g, " ").trim() ?? "",
    prevDisabled: Boolean(section.querySelector("[data-tt-prev]")?.disabled),
    nextDisabled: Boolean(section.querySelector("[data-tt-next]")?.disabled),
    prevLabel: section.querySelector("[data-tt-prev]")?.getAttribute("aria-label") ?? "",
    nextLabel: section.querySelector("[data-tt-next]")?.getAttribute("aria-label") ?? "",
    cards: cardData,
  };
};

const read = (page) => page.evaluate(READ);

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

async function waitForMedia(page) {
  await page
    .waitForFunction(
      () => {
        const images = [...document.querySelectorAll("[data-tt-media-image]")];
        return images.every((image) => image.complete && image.naturalWidth > 0);
      },
      null,
      { timeout: 5000 },
    )
    .catch(() => {});
}

async function captureSection(page, name) {
  await waitForMedia(page);
  await hideChrome(page);
  await page.locator("[data-testimonials]").screenshot({
    path: path.join(OUT, name),
  });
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
  await page.waitForTimeout(700);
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
      { timeout: 5000 },
    )
    .catch(() => {});
}

function checkOrder(state, tag, withTestimonials) {
  check(
    state.order.join(" > ") ===
      (withTestimonials ? FINAL_ORDER : EMPTY_ORDER),
    `${tag}: homepage order ${state.order.join(" > ")}`,
  );
}

function checkIntro(state, tag) {
  check(
    state.eyebrow.toLowerCase() === "client relationships",
    `${tag}: eyebrow ${state.eyebrow}`,
  );
  check(
    state.title.includes("Good work.") &&
      state.title.includes("Better relationships."),
    `${tag}: title ${state.title}`,
  );
  check(
    state.support.includes("Meaningful collaborations begin with trust"),
    `${tag}: support ${state.support}`,
  );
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
    check(
      card.label === `Testimonial ${index + 1} of ${expectedCount}`,
      `${tag}: card ${index} label ${card.label}`,
    );
    check(!card.cardOverflow, `${tag}: card ${index} content clipped`);
    check(
      card.rectBottomToQuote >= 0,
      `${tag}: card ${index} quote outside the card`,
    );
    check(
      !card.mediaRect || card.mediaRect.bottom <= card.rect.bottom + 1,
      `${tag}: card ${index} media outside the card`,
    );
  });
}

async function runDesktop(browser) {
  const tag = "desktop";
  const { context, page, errors, status } = await open(browser);
  check(status === 200, `${tag}: status ${status}`);

  const initial = await read(page);
  check(initial.present, `${tag}: testimonial section missing`);
  checkOrder(initial, tag, true);
  check(initial.fixture === "true", `${tag}: fixture marker missing`);
  check(!initial.previewBanner, `${tag}: development preview banner returned`);
  check(
    initial.gapAboveHeader !== null && Math.abs(initial.gapAboveHeader) <= 1,
    `${tag}: space above the header ${initial.gapAboveHeader}`,
  );
  checkIntro(initial, tag);
  checkCards(initial, tag, 3);

  check(initial.track !== null, `${tag}: track missing`);
  if (initial.track) {
    check(initial.track.role === "region", `${tag}: track role`);
    check(
      initial.track.roleDescription === "carousel",
      `${tag}: track roledescription`,
    );
    check(
      initial.track.label === "Client testimonials",
      `${tag}: track label ${initial.track.label}`,
    );
    check(initial.track.tabIndex === 0, `${tag}: track not keyboard focusable`);
    check(initial.track.overflowX === "auto", `${tag}: track overflow`);
    check(initial.track.touchAction === "auto", `${tag}: track touch action`);
  }

  const card = initial.cards[0];
  const second = initial.cards[1];
  check(near(card.rect.width, 940, 40), `${tag}: card width ${card.rect.width}`);
  check(
    card.rect.height >= 430 && card.rect.height <= 520,
    `${tag}: card height ${card.rect.height}`,
  );
  check(
    initial.track.gap >= 24 && initial.track.gap <= 32,
    `${tag}: gap ${initial.track.gap}`,
  );
  check(
    initial.track &&
      card.rect.right <= initial.track.rect.right + 1,
    `${tag}: first card not fully visible`,
  );
  check(
    initial.track &&
      second.rect.left < initial.track.rect.right - 1 &&
      second.rect.right > initial.track.rect.right + 1,
    `${tag}: no deliberate preview of the next testimonial`,
  );
  const ratio = card.copyWidth / card.rect.width;
  check(
    ratio >= 0.56 && ratio <= 0.64,
    `${tag}: editorial/media ratio ${ratio.toFixed(3)}`,
  );

  check(initial.cards[0].media === "video", `${tag}: first card is not video`);
  check(
    initial.cards[0].playHref === "/video/creative-cat-showreel.mp4",
    `${tag}: play href ${initial.cards[0].playHref}`,
  );
  check(
    initial.cards[0].playLabel.includes(
      "development fixture video for Sample Client",
    ),
    `${tag}: play label ${initial.cards[0].playLabel}`,
  );
  check(initial.cards[1].media === "image", `${tag}: second card is not image`);
  check(
    initial.cards[1].playHref === "",
    `${tag}: image card rendered a fake play control`,
  );
  check(initial.cards[2].media === "none", `${tag}: third card is not text-only`);
  check(
    initial.cards[2].mediaWidth === 0,
    `${tag}: text-only card rendered an empty media column`,
  );

  check(initial.status === "01 / 03", `${tag}: status ${initial.status}`);
  check(initial.prevDisabled, `${tag}: previous enabled at the start`);
  check(!initial.nextDisabled, `${tag}: next disabled at the start`);
  check(initial.overflow === false, `${tag}: document horizontal overflow`);

  await scrollToSection(page);
  await page.waitForTimeout(900);
  await captureSection(page, "desktop-light.png");
  await page.locator("[data-tt-track]").screenshot({
    path: path.join(OUT, "cards-closeup.png"),
  });

  // Next / previous boundaries. The counter is optimistic, so each single step
  // waits for the 600ms movement to settle before it is measured.
  await page.locator("[data-tt-next]").click();
  await waitStatus(page, "02 / 03");
  await page.waitForTimeout(800);
  let state = await read(page);
  check(state.status === "02 / 03", `${tag}: next did not advance ${state.status}`);
  check(state.track.scrollLeft > card.rect.width * 0.9, `${tag}: next offset`);
  check(!state.prevDisabled, `${tag}: previous still disabled at 02`);
  await page.screenshot({ path: path.join(OUT, "desktop-position-2.png") });

  await page.locator("[data-tt-next]").click();
  await waitStatus(page, "03 / 03");
  await page.waitForTimeout(800);
  state = await read(page);
  check(state.status === "03 / 03", `${tag}: next did not reach the end`);
  check(state.nextDisabled, `${tag}: next enabled at the end`);
  check(!state.prevDisabled, `${tag}: previous disabled at the end`);

  await page.locator("[data-tt-prev]").click();
  await waitStatus(page, "02 / 03");
  await page.waitForTimeout(800);
  state = await read(page);
  check(state.status === "02 / 03", `${tag}: previous did not step back`);

  // Rapid navigation: overwrite protection must settle on the last card. Only
  // the two enabled forward steps are clicked; a third would already be
  // disabled at the boundary.
  await page.locator("[data-tt-prev]").click();
  await waitStatus(page, "01 / 03");
  await page.waitForTimeout(800);
  await page.locator("[data-tt-next]").click();
  await page.waitForTimeout(60);
  await page.locator("[data-tt-next]").click();
  await page.waitForTimeout(1100);
  state = await read(page);
  check(state.status === "03 / 03", `${tag}: rapid navigation ${state.status}`);
  check(state.nextDisabled, `${tag}: rapid navigation did not disable next`);
  check(
    state.track.scrollLeft >= state.track.maxScroll - 2,
    `${tag}: rapid navigation did not settle at the end`,
  );

  // Keyboard navigation on the scroll region. Active state is optimistic, so
  // the keys may follow each other without waiting for each tween.
  await page.locator("[data-tt-track]").focus();
  await page.keyboard.press("Home");
  await page.waitForTimeout(120);
  await page.keyboard.press("ArrowRight");
  await page.waitForTimeout(120);
  await page.keyboard.press("End");
  await page.waitForTimeout(120);
  await page.keyboard.press("ArrowLeft");
  await page.waitForTimeout(800);
  state = await read(page);
  check(state.status === "02 / 03", `${tag}: keyboard navigation ${state.status}`);
  check(
    state.track.scrollLeft > card.rect.width * 0.9 &&
      state.track.scrollLeft < state.track.maxScroll - 2,
    `${tag}: keyboard navigation offset ${state.track.scrollLeft}`,
  );

  check(errors.length === 0, `${tag}: console errors ${errors.join(" | ")}`);
  results.desktop = {
    card: { width: card.rect.width, height: card.rect.height },
    gap: initial.track.gap,
    ratio: +ratio.toFixed(3),
    preview: +(initial.track.rect.right - second.rect.left).toFixed(1),
    status: state.status,
  };
  await context.close();
}

async function runIntermediate(browser) {
  const tag = "intermediate";
  const { context, page } = await open(browser);
  await scrollToSection(page);
  await page.waitForTimeout(900);
  const before = await read(page);
  await page.locator("[data-tt-next]").click();
  await page.waitForTimeout(240);
  const during = await read(page);
  await page.screenshot({ path: path.join(OUT, "carousel-mid.png") });
  check(
    during.track.scrollLeft > before.track.scrollLeft + 40 &&
      during.track.scrollLeft < during.track.maxScroll + 1,
    `${tag}: no intermediate movement (${before.track.scrollLeft} -> ${during.track.scrollLeft})`,
  );
  await page.waitForTimeout(700);
  await page.screenshot({ path: path.join(OUT, "carousel-final.png") });
  results.intermediate = {
    from: before.track.scrollLeft,
    mid: during.track.scrollLeft,
  };
  await context.close();
}

async function runDark(browser) {
  const tag = "dark";
  const { context, page, errors } = await open(browser, { colorScheme: "dark" });
  await page.waitForFunction(
    () => document.documentElement.classList.contains("dark"),
    null,
    { timeout: 8000 },
  ).catch(() => {});
  await scrollToSection(page);
  await page.waitForTimeout(900);
  const state = await read(page);
  check(state.theme === "dark", `${tag}: theme ${state.theme}`);
  check(
    state.sectionBg === "rgb(21, 14, 52)",
    `${tag}: section background ${state.sectionBg}`,
  );
  check(
    state.cardBg === "rgb(30, 22, 66)",
    `${tag}: card background ${state.cardBg}`,
  );
  await captureSection(page, "desktop-dark.png");

  // DEL-04.2: the lightbox is intentionally dark in both themes and must not
  // change the saved website theme.
  const themeBefore = await page.evaluate(() => ({
    dark: document.documentElement.classList.contains("dark"),
    stored: window.localStorage.getItem("theme"),
  }));
  await page.locator("[data-tt-play]").first().click();
  await page.waitForFunction(
    () => Boolean(document.querySelector("[data-tt-dialog][open]")),
    null,
    { timeout: 5000 },
  );
  await waitForDialogSettled(page);
  const lightbox = await page.evaluate(() => {
    const dialog = document.querySelector("[data-tt-dialog]");
    const media = document.querySelector("[data-tt-dialog-media]");
    const close = document.querySelector("[data-tt-dialog-close]");
    const scrim = document.querySelector("[data-tt-dialog-scrim]");
    const mediaBox = media.getBoundingClientRect();
    return {
      dialogBg: getComputedStyle(dialog).backgroundColor,
      scrimColor: getComputedStyle(scrim).backgroundColor,
      closeBg: getComputedStyle(close).backgroundColor,
      closeColor: getComputedStyle(close).color,
      center: {
        x: +(mediaBox.x + mediaBox.width / 2).toFixed(1),
        y: +(mediaBox.y + mediaBox.height / 2).toFixed(1),
      },
      viewport: { w: window.innerWidth, h: window.innerHeight },
      theme: document.documentElement.classList.contains("dark")
        ? "dark"
        : "light",
    };
  });
  check(
    lightbox.dialogBg === "rgba(0, 0, 0, 0)",
    `${tag}: lightbox panel is not transparent (${lightbox.dialogBg})`,
  );
  check(
    lightbox.scrimColor.includes("0.92"),
    `${tag}: lightbox backdrop ${lightbox.scrimColor}`,
  );
  check(
    lightbox.closeColor === "rgb(255, 255, 255)",
    `${tag}: lightbox close icon ${lightbox.closeColor}`,
  );
  check(
    near(lightbox.center.x, lightbox.viewport.w / 2, 2) &&
      near(lightbox.center.y, lightbox.viewport.h / 2, 2),
    `${tag}: lightbox is not centered`,
  );
  check(lightbox.theme === "dark", `${tag}: lightbox changed the theme`);
  await page.screenshot({ path: path.join(OUT, "video-dialog-dark.png") });
  await page.keyboard.press("Escape");
  await page.waitForFunction(
    () => !document.querySelector("[data-tt-dialog]"),
    null,
    { timeout: 5000 },
  );
  await page.waitForTimeout(150);
  const themeAfter = await page.evaluate(() => ({
    dark: document.documentElement.classList.contains("dark"),
    stored: window.localStorage.getItem("theme"),
  }));
  check(
    themeAfter.dark === themeBefore.dark &&
      themeAfter.stored === themeBefore.stored,
    `${tag}: opening the lightbox modified the saved theme`,
  );

  check(errors.length === 0, `${tag}: console errors ${errors.join(" | ")}`);
  results.dark = {
    sectionBg: state.sectionBg,
    cardBg: state.cardBg,
    lightbox,
  };
  await context.close();
}

async function runTablet(browser) {
  const tag = "tablet";
  const { context, page, errors } = await open(browser, {
    viewport: { width: 834, height: 1112 },
  });
  await scrollToSection(page);
  await page.waitForTimeout(900);
  const state = await read(page);
  check(state.present, `${tag}: section missing`);
  checkCards(state, tag, 3);
  check(state.overflow === false, `${tag}: horizontal overflow`);
  const card = state.cards[0];
  check(card.rect.width >= 600 && card.rect.width <= 720, `${tag}: card width ${card.rect.width}`);
  check(card.mediaWidth > 0, `${tag}: media missing on tablet`);
  const ratio = card.copyWidth / card.rect.width;
  check(ratio >= 0.55 && ratio <= 0.65, `${tag}: ratio ${ratio.toFixed(3)}`);
  check(
    state.track && card.rect.right <= state.track.rect.right + 1,
    `${tag}: card not fully visible`,
  );
  await captureSection(page, "tablet.png");
  check(errors.length === 0, `${tag}: console errors ${errors.join(" | ")}`);
  results.tablet = { width: card.rect.width, height: card.rect.height, ratio: +ratio.toFixed(3) };
  await context.close();
}

async function runMobile(browser) {
  const tag = "mobile";
  const { context, page, errors } = await open(browser, {
    viewport: { width: 390, height: 844 },
    hasTouch: true,
    isMobile: true,
  });
  await scrollToSection(page);
  await page.waitForTimeout(900);
  const state = await read(page);
  check(state.present, `${tag}: section missing`);
  checkCards(state, tag, 3);
  check(state.overflow === false, `${tag}: horizontal overflow`);
  const card = state.cards[0];
  check(card.rect.width >= 330 && card.rect.width <= 360, `${tag}: card width ${card.rect.width}`);
  check(
    card.mediaRect && card.copyRect && card.mediaRect.top >= card.copyRect.bottom - 1,
    `${tag}: media did not stack below the copy`,
  );
  check(
    state.track && card.rect.right <= state.track.rect.right + 1,
    `${tag}: card not fully visible`,
  );
  check(
    state.track && state.cards[1].rect.left >= state.track.rect.right - 1,
    `${tag}: a second card is visible at once`,
  );
  await captureSection(page, "mobile.png");
  await page.locator("[data-tt-track]").screenshot({
    path: path.join(OUT, "mobile-cards.png"),
  });

  // Native touch scroll: a horizontal swipe must move the track without moving
  // the page, and a vertical swipe over the track must still scroll the page.
  const touchAction = await page.evaluate(
    () => getComputedStyle(document.querySelector("[data-tt-track]")).touchAction,
  );
  check(touchAction === "auto", `${tag}: touch-action ${touchAction}`);
  const canScroll = await page.evaluate(() => {
    const track = document.querySelector("[data-tt-track]");
    return track.scrollWidth > track.clientWidth + 1;
  });
  check(canScroll, `${tag}: track is not touch-scrollable`);

  const client = await context.newCDPSession(page);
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
      await page.waitForTimeout(16);
    }
    await client.send("Input.dispatchTouchEvent", {
      type: "touchEnd",
      touchPoints: [],
    });
    await page.waitForTimeout(900);
  };

  const trackBox = await page.locator("[data-tt-track]").boundingBox();
  const beforeSwipe = await page.evaluate(() => ({
    y: window.scrollY,
    x: document.querySelector("[data-tt-track]").scrollLeft,
  }));
  await swipe(
    { x: trackBox.x + trackBox.width - 60, y: trackBox.y + 250 },
    { x: trackBox.x + 60, y: trackBox.y + 250 },
  );
  const afterSwipe = await page.evaluate(() => ({
    y: window.scrollY,
    x: document.querySelector("[data-tt-track]").scrollLeft,
  }));
  check(
    afterSwipe.x > beforeSwipe.x + 60,
    `${tag}: horizontal swipe did not move the carousel (${beforeSwipe.x} -> ${afterSwipe.x})`,
  );
  check(
    Math.abs(afterSwipe.y - beforeSwipe.y) <= 2,
    `${tag}: horizontal swipe scrolled the page`,
  );

  await page.evaluate(() => {
    const track = document.querySelector("[data-tt-track]");
    track.scrollLeft = 0;
  });
  await page.waitForTimeout(250);
  const beforeVertical = await page.evaluate(() => ({
    y: window.scrollY,
    x: document.querySelector("[data-tt-track]").scrollLeft,
  }));
  await swipe(
    { x: trackBox.x + trackBox.width / 2, y: trackBox.y + 400 },
    { x: trackBox.x + trackBox.width / 2, y: trackBox.y + 140 },
  );
  const afterVertical = await page.evaluate(() => ({
    y: window.scrollY,
    x: document.querySelector("[data-tt-track]").scrollLeft,
  }));
  check(
    afterVertical.y > beforeVertical.y + 40,
    `${tag}: vertical swipe did not scroll the page`,
  );
  check(
    Math.abs(afterVertical.x - beforeVertical.x) <= 2,
    `${tag}: vertical swipe moved the carousel`,
  );

  check(errors.length === 0, `${tag}: console errors ${errors.join(" | ")}`);
  results.mobile = {
    width: card.rect.width,
    height: card.rect.height,
    touchAction,
    scrollable: canScroll,
    horizontalSwipe: afterSwipe.x - beforeSwipe.x,
    verticalSwipe: afterVertical.y - beforeVertical.y,
  };
  await context.close();
}

async function runReduced(browser) {
  const tag = "reduced";
  const { context, page, errors } = await open(browser, { reduced: true });
  await page.waitForFunction(
    () =>
      document
        .querySelector("[data-tt-carousel]")
        ?.getAttribute("data-tt-motion") === "off",
    null,
    { timeout: 8000 },
  ).catch(() => {});
  await scrollToSection(page);
  await page.waitForTimeout(500);
  const state = await read(page);
  check(state.present, `${tag}: section missing`);
  checkCards(state, tag, 3);
  const transforms = await page.evaluate(() =>
    [...document.querySelectorAll("[data-tt-card]")].map(
      (card) => getComputedStyle(card).transform,
    ),
  );
  check(
    transforms.every((value) => value === "none" || value === "matrix(1, 0, 0, 1, 0, 0)"),
    `${tag}: decorative entrance transform present ${transforms.join(" | ")}`,
  );
  await page.locator("[data-tt-next]").click();
  await page.waitForTimeout(90);
  const instant = await read(page);
  check(
    instant.track.scrollLeft >= state.cards[1].rect.left - state.track.rect.left - 2,
    `${tag}: navigation was not immediate (${instant.track.scrollLeft})`,
  );
  check(instant.status === "02 / 03", `${tag}: status ${instant.status}`);
  await captureSection(page, "reduced.png");

  // DEL-04.2: reduced motion opens the centered player directly, with no
  // thumbnail expansion, and closes without a decorative timeline.
  await page.locator("[data-tt-play]").first().click();
  await page.waitForFunction(
    () => Boolean(document.querySelector("[data-tt-dialog][open]")),
    null,
    { timeout: 5000 },
  );
  await page.waitForTimeout(80);
  const lightbox = await page.evaluate(() => {
    const poster = document.querySelector("[data-tt-dialog-poster]");
    const video = document.querySelector("[data-tt-dialog-video]");
    const close = document.querySelector("[data-tt-dialog-close]");
    const media = document.querySelector("[data-tt-dialog-media]");
    const mediaBox = media.getBoundingClientRect();
    return {
      posterDisplay: poster ? getComputedStyle(poster).display : null,
      videoOpacity: video ? +getComputedStyle(video).opacity : null,
      mediaOpacity: media ? +getComputedStyle(media).opacity : null,
      closeOpacity: close ? +getComputedStyle(close).opacity : null,
      closeTransform: close ? getComputedStyle(close).transform : null,
      center: {
        x: +(mediaBox.x + mediaBox.width / 2).toFixed(1),
        y: +(mediaBox.y + mediaBox.height / 2).toFixed(1),
      },
      viewport: { w: window.innerWidth, h: window.innerHeight },
    };
  });
  check(
    lightbox.posterDisplay === "none",
    `${tag}: reduced motion still expands the poster`,
  );
  check(lightbox.videoOpacity === 1, `${tag}: reduced video not visible`);
  check(lightbox.mediaOpacity === 1, `${tag}: reduced video stage not visible`);
  check(lightbox.closeOpacity === 1, `${tag}: reduced close not visible`);
  check(
    lightbox.closeTransform === "none",
    `${tag}: reduced close keeps a rotation (${lightbox.closeTransform})`,
  );
  check(
    near(lightbox.center.x, lightbox.viewport.w / 2, 2) &&
      near(lightbox.center.y, lightbox.viewport.h / 2, 2),
    `${tag}: reduced lightbox is not centered`,
  );
  await page.screenshot({ path: path.join(OUT, "video-dialog-reduced.png") });
  const reducedCloseStart = Date.now();
  await page.keyboard.press("Escape");
  await page.waitForFunction(
    () => !document.querySelector("[data-tt-dialog]"),
    null,
    { timeout: 3000 },
  );
  const reducedCloseMs = Date.now() - reducedCloseStart;
  check(
    reducedCloseMs <= 400,
    `${tag}: reduced close took ${reducedCloseMs}ms`,
  );
  check(
    (await page.evaluate(() => document.documentElement.style.overflow)) === "",
    `${tag}: reduced close left the scroll locked`,
  );
  check(errors.length === 0, `${tag}: console errors ${errors.join(" | ")}`);
  results.reduced = {
    status: instant.status,
    scrollLeft: instant.track.scrollLeft,
    lightbox,
    closeMs: reducedCloseMs,
  };
  await context.close();
}

async function runNoJS(browser) {
  const tag = "nojs";
  const { context, page, errors } = await open(browser, {
    javaScriptEnabled: false,
    settle: 400,
  });
  const state = await read(page);
  check(state.present, `${tag}: section missing`);
  checkCards(state, tag, 3);
  check(state.overflow === false, `${tag}: horizontal overflow`);
  check(
    state.track && state.track.scrollWidth > state.track.clientWidth,
    `${tag}: testimonials are not reachable by native scrolling`,
  );
  check(
    state.cards[0].playHref === "/video/creative-cat-showreel.mp4",
    `${tag}: video destination missing without JavaScript`,
  );
  // With JavaScript disabled, script-based evaluation is unavailable. Use a
  // native viewport capture of the card area so the fixed header is not
  // stitched into a tall element screenshot, and allow lazy media to decode.
  await page.locator("[data-tt-track]").scrollIntoViewIfNeeded();
  await page.waitForTimeout(1200);
  await page.screenshot({ path: path.join(OUT, "nojs.png") });
  check(errors.length === 0, `${tag}: console errors ${errors.join(" | ")}`);
  results.nojs = { cards: state.cards.length, scrollable: true };
  await context.close();
}

async function runEnlarged(browser) {
  const tag = "enlarged";
  const { context, page, errors } = await open(browser, { fontSize: 24 });
  await scrollToSection(page);
  await page.waitForTimeout(800);
  const state = await read(page);
  check(state.present, `${tag}: section missing`);
  checkCards(state, tag, 3);
  check(state.overflow === false, `${tag}: horizontal overflow`);
  const controls = await page.evaluate(() => {
    const button = document.querySelector("[data-tt-next]");
    const rect = button.getBoundingClientRect();
    return { width: rect.width, height: rect.height };
  });
  check(
    controls.width >= 44 && controls.height >= 44,
    `${tag}: control target ${controls.width}x${controls.height}`,
  );
  await captureSection(page, "enlarged.png");
  check(errors.length === 0, `${tag}: console errors ${errors.join(" | ")}`);
  results.enlarged = { controls };
  await context.close();
}

async function runVideo(browser) {
  const tag = "video";
  const { context, page, errors } = await open(browser);
  await scrollToSection(page);
  await page.waitForTimeout(900);

  const play = page.locator("[data-tt-play]").first();
  /*
   * Centre the control through the project's own scroller and use a raw mouse
   * click. Playwright's locator click scrolls the element into view first,
   * which would move the page before the dialog opens and make the scroll-lock
   * assertion meaningless.
   */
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
    return play.boundingBox();
  };

  const openLightbox = async () => {
    const playBox = await centrePlay();
    if (!playBox) throw new Error(`${tag}: play control has no box`);
    const frameBox = await page
      .locator("[data-tt-media-frame]")
      .first()
      .boundingBox();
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

  // ---------------------------------------------------------- opening motion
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
      posterDisplay: poster ? getComputedStyle(poster).display : null,
      poster: rect(poster),
      scrimOpacity: scrim ? +getComputedStyle(scrim).opacity : 0,
      mediaOpacity: media ? +getComputedStyle(media).opacity : 0,
      videoRect: rect(media),
    };
  });
  check(
    opening.posterDisplay === "block",
    `${tag}: expansion poster missing (${opening.posterDisplay})`,
  );
  check(
    opening.poster !== null && opening.poster.w > 8 && opening.poster.h > 8,
    `${tag}: expansion poster has no box`,
  );
  check(opening.scrimOpacity > 0, `${tag}: backdrop did not fade in`);
  if (frameBox && opening.poster) {
    check(
      opening.poster.w >= frameBox.width - 6,
      `${tag}: expansion did not start at the thumbnail (${opening.poster.w} vs ${frameBox.width})`,
    );
    check(
      opening.mediaOpacity < 0.99,
      `${tag}: the video stage is visible before the poster lands`,
    );
  }
  await page.screenshot({ path: path.join(OUT, "video-dialog-opening.png") });

  // --------------------------------------------------------- settled lightbox
  await waitForDialogSettled(page);
  const settled = await page.evaluate(() => {
    const dialog = document.querySelector("[data-tt-dialog]");
    const media = document.querySelector("[data-tt-dialog-media]");
    const video = document.querySelector("[data-tt-dialog-video]");
    const close = document.querySelector("[data-tt-dialog-close]");
    const scrim = document.querySelector("[data-tt-dialog-scrim]");
    const poster = document.querySelector("[data-tt-dialog-poster]");
    const heading = dialog
      ? document.getElementById(dialog.getAttribute("aria-labelledby") ?? "")
      : null;
    const mediaBox = media?.getBoundingClientRect();
    const closeBox = close?.getBoundingClientRect();
    const headingBox = heading?.getBoundingClientRect();
    const dialogStyle = dialog ? getComputedStyle(dialog) : null;
    const mediaStyle = media ? getComputedStyle(media) : null;
    const videoStyle = video ? getComputedStyle(video) : null;
    const closeStyle = close ? getComputedStyle(close) : null;
    const scrimStyle = scrim ? getComputedStyle(scrim) : null;
    const lenis = window.__heroLenis?.instance?.();
    return {
      open: dialog?.open ?? false,
      dialogBg: dialogStyle?.backgroundColor ?? "",
      dialogColor: dialogStyle?.color ?? "",
      dialogMargin: dialogStyle?.margin ?? "",
      hasPanel: Boolean(document.querySelector("[data-tt-dialog-panel]")),
      hasHead: Boolean(document.querySelector("[data-tt-dialog-head]")),
      media: mediaBox
        ? {
            x: +mediaBox.x.toFixed(1),
            y: +mediaBox.y.toFixed(1),
            w: +mediaBox.width.toFixed(1),
            h: +mediaBox.height.toFixed(1),
            radius: mediaStyle?.borderRadius ?? "",
            fit: videoStyle?.objectFit ?? "",
            bg: mediaStyle?.backgroundColor ?? "",
          }
        : null,
      center: mediaBox
        ? {
            x: +(mediaBox.x + mediaBox.width / 2).toFixed(1),
            y: +(mediaBox.y + mediaBox.height / 2).toFixed(1),
          }
        : null,
      viewport: { w: window.innerWidth, h: window.innerHeight },
      videoRatio:
        video && video.videoWidth && video.videoHeight
          ? +(video.videoWidth / video.videoHeight).toFixed(4)
          : null,
      close: closeBox
        ? {
            x: +closeBox.x.toFixed(1),
            y: +closeBox.y.toFixed(1),
            w: +closeBox.width.toFixed(1),
            h: +closeBox.height.toFixed(1),
            bg: closeStyle?.backgroundColor ?? "",
            color: closeStyle?.color ?? "",
            label: close?.getAttribute("aria-label") ?? "",
          }
        : null,
      scrim: {
        opacity: scrimStyle ? +scrimStyle.opacity : 0,
        color: scrimStyle?.backgroundColor ?? "",
        filter: scrimStyle?.backdropFilter ?? "",
      },
      posterDisplay: poster ? getComputedStyle(poster).display : null,
      heading: headingBox
        ? {
            w: +headingBox.width.toFixed(2),
            h: +headingBox.height.toFixed(2),
            text: heading?.textContent?.trim() ?? "",
          }
        : null,
      focusInside: dialog ? dialog.contains(document.activeElement) : false,
      videosInDialog: dialog?.querySelectorAll("video").length ?? 0,
      sourceSrc:
        video?.querySelector("source")?.getAttribute("src") ?? "",
      preload: video?.getAttribute("preload") ?? "",
      autoplay: video?.hasAttribute("autoplay") ?? false,
      lenisStopped: lenis?.isStopped ?? null,
      htmlOverflow: document.documentElement.style.overflow,
      bodyOverflow: document.body.style.overflow,
      scrollY: window.scrollY,
      overflowX: document.documentElement.scrollWidth > window.innerWidth + 1,
    };
  });

  check(settled.open, `${tag}: dialog did not open`);
  check(
    settled.dialogBg === "rgba(0, 0, 0, 0)",
    `${tag}: dialog surface is not transparent (${settled.dialogBg})`,
  );
  check(!settled.hasPanel, `${tag}: white modal panel is still rendered`);
  check(!settled.hasHead, `${tag}: visible dialog heading is still rendered`);
  check(settled.dialogColor === "rgb(255, 255, 255)", `${tag}: dialog ink ${settled.dialogColor}`);
  check(settled.htmlOverflow === "hidden", `${tag}: html not locked`);
  check(settled.bodyOverflow === "hidden", `${tag}: body not locked`);
  check(
    Math.abs(settled.scrollY - scrollBefore) <= 1,
    `${tag}: scroll position moved ${scrollBefore} -> ${settled.scrollY}`,
  );
  check(settled.focusInside, `${tag}: focus did not move inside the dialog`);
  check(settled.videosInDialog === 1, `${tag}: ${settled.videosInDialog} dialog videos`);
  check(
    settled.sourceSrc === "/video/creative-cat-showreel.mp4",
    `${tag}: source ${settled.sourceSrc}`,
  );
  check(settled.preload === "metadata", `${tag}: preload ${settled.preload}`);
  check(settled.autoplay === false, `${tag}: video autoplays`);
  check(settled.lenisStopped === true, `${tag}: Lenis was not stopped`);
  check(settled.overflowX === false, `${tag}: horizontal overflow`);

  if (settled.media && settled.center) {
    const { media, center, viewport } = settled;
    check(
      near(center.x, viewport.w / 2, 2) && near(center.y, viewport.h / 2, 2),
      `${tag}: video is not centered (${center.x},${center.y} in ${viewport.w}x${viewport.h})`,
    );
    check(
      media.x >= -0.5 &&
        media.y >= -0.5 &&
        media.x + media.w <= viewport.w + 0.5 &&
        media.y + media.h <= viewport.h + 0.5,
      `${tag}: video does not fit the viewport`,
    );
    check(
      media.w <= 1280 && media.w <= viewport.w,
      `${tag}: video width ${media.w}`,
    );
    check(media.radius === "8px", `${tag}: media radius ${media.radius}`);
    check(media.fit === "contain", `${tag}: video object-fit ${media.fit}`);
    check(
      media.w <= viewport.w * 0.83,
      `${tag}: desktop video wider than 82vw (${media.w})`,
    );
    if (settled.videoRatio) {
      check(
        near(media.w / media.h, settled.videoRatio, 0.02),
        `${tag}: aspect ratio ${(media.w / media.h).toFixed(3)} vs ${settled.videoRatio}`,
      );
    }
  } else {
    check(false, `${tag}: media box missing`);
  }

  if (settled.close) {
    const { close, viewport } = settled;
    check(
      close.w >= 44 && close.h >= 44,
      `${tag}: close target ${close.w}x${close.h}`,
    );
    check(
      close.x > viewport.w / 2 && close.y < 80,
      `${tag}: close control not at the upper-right (${close.x},${close.y})`,
    );
    check(
      close.bg !== "rgba(0, 0, 0, 0)" && close.color === "rgb(255, 255, 255)",
      `${tag}: close surface ${close.bg} / icon ${close.color}`,
    );
    check(
      close.label.includes("Close") && close.label.includes("testimonial video"),
      `${tag}: close label ${close.label}`,
    );
  } else {
    check(false, `${tag}: close control missing`);
  }

  check(
    settled.scrim.opacity >= 0.95,
    `${tag}: backdrop opacity ${settled.scrim.opacity}`,
  );
  check(
    settled.scrim.color.includes("0.92"),
    `${tag}: backdrop colour ${settled.scrim.color}`,
  );
  check(
    settled.scrim.filter.includes("blur"),
    `${tag}: backdrop blur missing (${settled.scrim.filter})`,
  );
  check(
    settled.posterDisplay === "none",
    `${tag}: decorative poster was not removed`,
  );
  check(
    settled.heading !== null &&
      settled.heading.w <= 1.5 &&
      settled.heading.h <= 1.5 &&
      settled.heading.text.includes("Sample Client"),
    `${tag}: accessible dialog name missing or visible`,
  );

  await page.screenshot({ path: path.join(OUT, "video-dialog.png") });

  // ----------------------------------------------------------- playback state
  await page.evaluate(() => {
    const video = document.querySelector("[data-tt-dialog-video]");
    if (video) video.play().catch(() => {});
  });
  await page.waitForTimeout(450);
  const playback = await page.evaluate(() => {
    const video = document.querySelector("[data-tt-dialog-video]");
    return {
      paused: video?.paused ?? true,
      time: +(video?.currentTime ?? 0).toFixed(2),
      players: document.querySelectorAll("[data-tt-dialog] video").length,
    };
  });
  check(playback.paused === false, `${tag}: video did not play`);
  check(playback.players === 1, `${tag}: ${playback.players} active players`);

  // ----------------------------------------------------------- close / Escape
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
  check(closing.present, `${tag}: closed without choreography`);
  check(closing.paused === true, `${tag}: playback did not pause on close`);
  check(
    closing.posterDisplay === "block",
    `${tag}: reverse poster missing (${closing.posterDisplay})`,
  );
  check(closing.locked === "hidden", `${tag}: lock released mid-close`);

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
    active: document.activeElement?.getAttribute("aria-label") ?? "",
    dialogPresent: Boolean(document.querySelector("[data-tt-dialog]")),
  }));
  check(closed.htmlOverflow === "", `${tag}: html lock not released`);
  check(closed.bodyOverflow === "", `${tag}: body lock not released`);
  check(
    Math.abs(closed.scrollY - scrollBefore) <= 1,
    `${tag}: close moved the page`,
  );
  check(!closed.dialogPresent, `${tag}: dialog survived the close`);
  check(
    closed.active.includes("development fixture video for Sample Client"),
    `${tag}: focus did not return (${closed.active})`,
  );

  // --------------------------------------------------------- close control path
  await openLightbox();
  await waitForDialogSettled(page);
  await page.locator("[data-tt-dialog-close]").click();
  await page.waitForFunction(
    () => !document.querySelector("[data-tt-dialog]"),
    null,
    { timeout: 5000 },
  );
  await page.waitForTimeout(150);
  check(
    (await page.evaluate(() => document.activeElement?.getAttribute("aria-label") ?? ""))
      .includes("development fixture video for Sample Client"),
    `${tag}: close control did not restore focus`,
  );

  // ---------------------------------------------------------- backdrop dismissal
  await openLightbox();
  await waitForDialogSettled(page);
  await page.mouse.click(12, 12);
  await page.waitForFunction(
    () => !document.querySelector("[data-tt-dialog]"),
    null,
    { timeout: 5000 },
  );
  await page.waitForTimeout(150);
  const backdropClosed = await page.evaluate(() => ({
    dialogPresent: Boolean(document.querySelector("[data-tt-dialog]")),
    locked: document.documentElement.style.overflow,
    active: document.activeElement?.getAttribute("aria-label") ?? "",
  }));
  check(!backdropClosed.dialogPresent, `${tag}: backdrop did not dismiss`);
  check(backdropClosed.locked === "", `${tag}: backdrop left the lock on`);
  check(
    backdropClosed.active.includes("development fixture video for Sample Client"),
    `${tag}: backdrop dismissal lost focus restoration`,
  );

  // ------------------------------------------------------- rapid open and close
  await openLightbox();
  await page.keyboard.press("Escape");
  await page.waitForTimeout(40);
  await page.keyboard.press("Escape");
  await page.waitForFunction(
    () => !document.querySelector("[data-tt-dialog]"),
    null,
    { timeout: 5000 },
  );
  await page.waitForTimeout(150);
  const rapid = await page.evaluate(() => ({
    dialogPresent: Boolean(document.querySelector("[data-tt-dialog]")),
    posterPresent: Boolean(document.querySelector("[data-tt-dialog-poster]")),
    htmlOverflow: document.documentElement.style.overflow,
    bodyOverflow: document.body.style.overflow,
    active: document.activeElement?.getAttribute("aria-label") ?? "",
  }));
  check(!rapid.dialogPresent, `${tag}: rapid close left the dialog open`);
  check(!rapid.posterPresent, `${tag}: rapid close left a stale poster layer`);
  check(
    rapid.htmlOverflow === "" && rapid.bodyOverflow === "",
    `${tag}: rapid close left the scroll locked`,
  );
  check(
    rapid.active.includes("development fixture video for Sample Client"),
    `${tag}: rapid close lost focus restoration`,
  );

  check(errors.length === 0, `${tag}: console errors ${errors.join(" | ")}`);
  results.video = {
    open: settled.open,
    dialogs: settled.videosInDialog,
    source: settled.sourceSrc,
    lenisStopped: settled.lenisStopped,
    dialogBg: settled.dialogBg,
    media: settled.media,
    center: settled.center,
    viewport: settled.viewport,
    videoRatio: settled.videoRatio,
    close: settled.close,
    scrimOpacity: settled.scrim.opacity,
    opening: {
      startedAtThumbnail: frameBox
        ? opening.poster && opening.poster.w >= frameBox.width - 6
        : null,
      poster: opening.poster,
      scrimOpacity: opening.scrimOpacity,
    },
    focusReturned: closed.active.includes(
      "development fixture video for Sample Client",
    ),
    playback,
  };
  await context.close();
}

async function runVideoMobile(browser) {
  const tag = "video-mobile";
  const { context, page, errors } = await open(browser, {
    viewport: { width: 390, height: 844 },
    isMobile: true,
    hasTouch: true,
    settle: 1400,
  });

  const play = page.locator("[data-tt-play]").first();
  await play.scrollIntoViewIfNeeded();
  await page.waitForTimeout(500);
  await play.click();
  await page.waitForFunction(
    () => Boolean(document.querySelector("[data-tt-dialog][open]")),
    null,
    { timeout: 5000 },
  );
  await waitForDialogSettled(page);

  const state = await page.evaluate(() => {
    const media = document.querySelector("[data-tt-dialog-media]");
    const video = document.querySelector("[data-tt-dialog-video]");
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
      ratio:
        video.videoWidth && video.videoHeight
          ? +(mediaBox.width / mediaBox.height).toFixed(3)
          : null,
      videoRatio:
        video.videoWidth && video.videoHeight
          ? +(video.videoWidth / video.videoHeight).toFixed(3)
          : null,
      fits:
        mediaBox.left >= -0.5 &&
        mediaBox.top >= -0.5 &&
        mediaBox.right <= window.innerWidth + 0.5 &&
        mediaBox.bottom <= window.innerHeight + 0.5,
      overflowX: document.documentElement.scrollWidth > window.innerWidth + 1,
    };
  });

  check(
    near(state.center.x, state.viewport.w / 2, 2) &&
      near(state.center.y, state.viewport.h / 2, 2),
    `${tag}: video is not centered`,
  );
  check(state.fits, `${tag}: video does not fit the mobile viewport`);
  check(state.overflowX === false, `${tag}: horizontal overflow`);
  check(
    state.media.w >= state.viewport.w * 0.88,
    `${tag}: video narrower than 88vw (${state.media.w})`,
  );
  check(
    state.close.w >= 44 && state.close.h >= 44,
    `${tag}: close target ${state.close.w}x${state.close.h}`,
  );
  check(
    state.close.x + state.close.w <= state.viewport.w &&
      state.close.y >= 0,
    `${tag}: close control outside the safe area`,
  );
  if (state.ratio && state.videoRatio) {
    check(
      near(state.ratio, state.videoRatio, 0.02),
      `${tag}: aspect ratio ${state.ratio} vs ${state.videoRatio}`,
    );
  }

  await page.screenshot({ path: path.join(OUT, "video-dialog-mobile.png") });

  await page.keyboard.press("Escape");
  await page.waitForFunction(
    () => !document.querySelector("[data-tt-dialog]"),
    null,
    { timeout: 5000 },
  );
  await page.waitForTimeout(150);
  check(
    (await page.evaluate(() => document.documentElement.style.overflow)) === "",
    `${tag}: scroll lock left on`,
  );
  check(errors.length === 0, `${tag}: console errors ${errors.join(" | ")}`);
  results.videoMobile = state;
  await context.close();
}

async function runPublicGate(browser) {
  const tag = "public";
  const { context, page, errors, status } = await open(browser);
  check(status === 200, `${tag}: status ${status}`);

  const state = await read(page);
  check(!state.present, `${tag}: testimonial section is published`);
  checkOrder(state, tag, false);
  check(state.overflow === false, `${tag}: horizontal overflow`);

  const body = await page.evaluate(() => document.body.innerHTML);
  const forbidden = [
    "data-testimonials",
    "data-tt-card",
    "Placeholder Studio",
    "Sample Client",
    "Fixture Client",
    "Example Group",
  ];
  forbidden.forEach((needle) => {
    check(!body.includes(needle), `${tag}: unapproved fixture content "${needle}"`);
  });

  // The finalized order is still visible around the absent section.
  await page.evaluate(() => {
    const capabilities = document.querySelector("[data-capabilities]");
    if (!capabilities) return;
    const top =
      capabilities.getBoundingClientRect().bottom + window.scrollY - window.innerHeight;
    const lenis = window.__heroLenis?.instance?.();
    if (lenis) lenis.scrollTo(top, { immediate: true, force: true });
    else window.scrollTo({ top, behavior: "instant" });
  });
  await page.waitForTimeout(600);
  await page.screenshot({ path: path.join(OUT, "public-handoff.png") });

  check(errors.length === 0, `${tag}: console errors ${errors.join(" | ")}`);
  results.public = { present: false, order: state.order.join(" > ") };
  await context.close();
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
  const target = path.join(OUT, "testimonials.mp4");
  fs.rmSync(framesDir, { recursive: true, force: true });
  fs.mkdirSync(framesDir, { recursive: true });

  const { context, page } = await open(browser, { settle: 1200 });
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
    return section
      ? { start: section.getBoundingClientRect().top + window.scrollY, height: section.offsetHeight }
      : null;
  });
  if (!top) {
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

  await scroll(top.start - 260);
  await hold(8);
  for (let index = 1; index <= 10; index += 1) {
    await scroll(top.start - 260 + (index / 10) * 220);
    await capture(60);
  }
  await hold(4);
  await page.locator("[data-tt-next]").click();
  await hold(10, 55);
  await hold(6);
  await page.locator("[data-tt-next]").click();
  await hold(10, 55);
  await hold(6);
  await page.locator("[data-tt-prev]").click();
  await hold(10, 55);
  await hold(8);

  await context.close();

  results.recording = encodeRecording(framesDir, target, frame);
}

/**
 * DEL-04.2 evidence: thumbnail activation -> cinematic expansion -> playback ->
 * closing reversal, captured at 15fps.
 */
async function runLightboxRecording(browser) {
  if (!FFMPEG || !fs.existsSync(FFMPEG)) {
    console.log("SKIP lightbox recording: set FFMPEG_PATH to a full ffmpeg build");
    results.lightboxRecording = { skipped: true };
    return;
  }

  const framesDir = path.join(OUT, "frames-lightbox");
  const target = path.join(OUT, "testimonials-lightbox.mp4");
  fs.rmSync(framesDir, { recursive: true, force: true });
  fs.mkdirSync(framesDir, { recursive: true });

  const { context, page } = await open(browser, { settle: 1400 });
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

  const scrollTarget = await page.evaluate(() => {
    const element = document.querySelector("[data-tt-play]");
    if (!element) return window.scrollY;
    const box = element.getBoundingClientRect();
    return box.top + window.scrollY + box.height / 2 - window.innerHeight / 2;
  });
  await page.evaluate((value) => {
    const lenis = window.__heroLenis?.instance?.();
    if (lenis) lenis.scrollTo(value, { immediate: true, force: true });
    else window.scrollTo({ top: value, behavior: "instant" });
  }, scrollTarget);
  await page.waitForTimeout(500);

  const playBox = await page.locator("[data-tt-play]").first().boundingBox();
  await hold(5, 90);
  if (!playBox) {
    await context.close();
    results.lightboxRecording = { skipped: true };
    return;
  }
  await page.mouse.click(
    playBox.x + playBox.width / 2,
    playBox.y + playBox.height / 2,
  );
  await page.waitForFunction(
    () => Boolean(document.querySelector("[data-tt-dialog][open]")),
    null,
    { timeout: 5000 },
  );
  for (let index = 0; index < 18; index += 1) await capture(45);
  await waitForDialogSettled(page);
  await hold(3, 90);
  await page.evaluate(() => {
    const video = document.querySelector("[data-tt-dialog-video]");
    if (video) video.play().catch(() => {});
  });
  await hold(12, 90);
  await page.keyboard.press("Escape");
  for (let index = 0; index < 14; index += 1) await capture(50);
  await page.waitForFunction(
    () => !document.querySelector("[data-tt-dialog]"),
    null,
    { timeout: 5000 },
  );
  await hold(3, 100);

  await context.close();

  results.lightboxRecording = encodeRecording(framesDir, target, frame);
}

(async () => {
  fs.mkdirSync(OUT, { recursive: true });
  const browser = await chromium.launch(launchOptions());

  let mode = EXPECT;
  if (mode !== "fixtures" && mode !== "empty") {
    const probe = await open(browser, { settle: 600 });
    const present = (await probe.page.locator("[data-testimonials]").count()) > 0;
    mode = present ? "fixtures" : "empty";
    await probe.context.close();
  }

  if (mode === "empty") {
    await runPublicGate(browser);
  } else {
    await runDesktop(browser);
    await runIntermediate(browser);
    await runDark(browser);
    await runTablet(browser);
    await runMobile(browser);
    await runReduced(browser);
    await runNoJS(browser);
    await runEnlarged(browser);
    await runVideo(browser);
    await runVideoMobile(browser);
    await runRecording(browser);
    await runLightboxRecording(browser);
  }

  await browser.close();

  results.base = BASE;
  results.mode = mode;
  results.knownWarnings = knownWarnings;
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
