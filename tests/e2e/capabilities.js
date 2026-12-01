/*
 * DEL-03 - End-to-End Digital Capabilities verification.
 *
 * Read-only checks against the running site. Covers placement and homepage
 * order, the six owner-supplied illustrations, the 3/2/1 grid geometry, the
 * GSAP 180-degree flip, hover reversal, stationary neighbours, keyboard and
 * touch control, explicit/hover overlap, reverse-face orientation and complete
 * copy, light/dark surfaces, reduced motion, no JavaScript, enlarged text,
 * horizontal overflow, and a short MP4 walkthrough when FFMPEG_PATH is set.
 *
 * Works against a development server and a fresh production build; it depends
 * only on public DOM hooks (`data-cap-*`), never on a development-only API.
 *
 * Usage:
 *   HERO_BASE_URL=http://localhost:3000/ node tests/e2e/capabilities.js
 *
 * Recording (optional but used for the DEL-03 evidence):
 *   FFMPEG_PATH=C:/Users/<you>/AppData/Local/Programs/Stremio/ffmpeg.exe \
 *   node tests/e2e/capabilities.js
 */

const fs = require("node:fs");
const path = require("node:path");
const { execFileSync } = require("node:child_process");
const { chromium, launchOptions } = require("../lib/playwright");
const { out } = require("../lib/paths");

const BASE = process.env.HERO_BASE_URL || "http://localhost:3000/";
const OUT = out(process.env.CAP_OUT || "capabilities");
const FFMPEG = process.env.FFMPEG_PATH;

const CARD_TITLES = [
  "Brand Design",
  "Digital Marketing",
  "Web & App Development",
  "SaaS Design",
  "Video & Motion",
  "UI/UX Design",
];

const CARD_SLUGS = [
  "brand-design",
  "digital-marketing",
  "web-and-app-development",
  "saas-design",
  "viedo-and-motion",
  "ui-ux-design",
];

const CARD_CAPABILITIES = [
  ["Brand strategy.", "Visual identity systems.", "Packaging and collateral."],
  ["SEO.", "Social media marketing.", "Performance marketing."],
  ["Website development.", "Mobile applications.", "Custom integrations."],
  ["Dashboard design.", "Product interfaces.", "Scalable design systems."],
  ["Video editing.", "Motion graphics.", "Visual storytelling."],
  ["User experience.", "Interface design.", "Interactive prototyping."],
];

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
    deviceScaleFactor: 1,
    reducedMotion: options.reduced ? "reduce" : "no-preference",
    javaScriptEnabled: options.javaScriptEnabled ?? true,
    colorScheme: "light",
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
    if (message.type() === "error") errors.push(message.text());
  });

  const response = await page.goto(BASE, { waitUntil: "networkidle" });
  if (options.javaScriptEnabled !== false) {
    await page.evaluate(() => document.fonts.ready).catch(() => {});
  }
  await page.waitForTimeout(options.settle ?? 1200);

  if (options.javaScriptEnabled !== false) {
    await page
      .waitForFunction(
        (reduced) => {
          const section = document.querySelector("[data-capabilities]");
          if (!section) return false;
          if (reduced) return section.getAttribute("data-cap-motion") === "off";
          return section.getAttribute("data-cap-enhanced") === "true";
        },
        options.reduced ?? false,
        { timeout: 8000 },
      )
      .catch(() => {});
  }

  return { context, page, errors, status: response?.status() ?? 0 };
}

async function scrollTo(page, top) {
  await page.evaluate((value) => {
    const lenis = window.__heroLenis?.instance?.();
    if (lenis) lenis.scrollTo(value, { immediate: true, force: true });
    else window.scrollTo({ top: value, behavior: "instant" });
  }, top);
  await page.waitForTimeout(140);
}

async function sectionTop(page) {
  return page.evaluate(() => {
    const el = document.querySelector("[data-capabilities]");
    return el.getBoundingClientRect().top + window.scrollY;
  });
}

async function gridTop(page) {
  return page.evaluate(() => {
    const el = document.querySelector("[data-cap-grid]");
    return el.getBoundingClientRect().top + window.scrollY;
  });
}

async function nextSectionTop(page) {
  return page.evaluate(() => {
    const el = document.querySelector("[data-next-level]");
    return el.getBoundingClientRect().top + window.scrollY;
  });
}

async function scrollToSection(page, offset = 80) {
  await scrollTo(page, (await sectionTop(page)) - offset);
  await page.waitForTimeout(1500);
}

async function scrollToGrid(page, offset = 110) {
  await scrollTo(page, (await gridTop(page)) - offset);
  await page.waitForTimeout(500);
  await page
    .waitForFunction(
      () =>
        [...document.querySelectorAll("[data-cap-card] img")].every(
          (image) => image.complete && image.naturalWidth > 0,
        ),
      null,
      { timeout: 8000 },
    )
    .catch(() => {});
  await page
    .waitForFunction(
      () =>
        [...document.querySelectorAll("[data-cap-card]")].every((card) => {
          const style = getComputedStyle(card);
          return (
            style.opacity === "1" &&
            (style.transform === "none" || style.transform === "matrix(1, 0, 0, 1, 0, 0)")
          );
        }),
      null,
      { timeout: 8000 },
    )
    .catch(() => {});
}

const READ = () => {
  const section = document.querySelector("[data-capabilities]");
  const grid = document.querySelector("[data-cap-grid]");
  const cards = [...document.querySelectorAll("[data-cap-card]")];
  const rect = (el) => {
    if (!el) return null;
    const r = el.getBoundingClientRect();
    return {
      left: +r.left.toFixed(2),
      top: +r.top.toFixed(2),
      right: +r.right.toFixed(2),
      bottom: +r.bottom.toFixed(2),
      width: +r.width.toFixed(2),
      height: +r.height.toFixed(2),
    };
  };
  const matrix = (el) => {
    const transform = el ? getComputedStyle(el).transform : "none";
    if (!transform || transform === "none") return new DOMMatrixReadOnly();
    return new DOMMatrixReadOnly(transform);
  };
  const angle = (el) => {
    const m = matrix(el);
    // CSS rotateY puts +sin in m13 for a negative turn; negating it gives the
    // same clockwise 0..180 reading that GSAP's rotationY uses.
    let degrees = (Math.atan2(-m.m13, m.m11) * 180) / Math.PI;
    if (degrees < 0) degrees += 360;
    return Math.round(degrees * 10) / 10;
  };
  const order = [
    ...document.querySelectorAll(
      "main > [data-hero-story], main > [data-capabilities], main > [data-next-level], main > [data-selected-work], main > [data-studio]",
    ),
  ].map((el) => {
    if (el.hasAttribute("data-hero-story")) return "hero";
    if (el.hasAttribute("data-capabilities")) return "capabilities";
    if (el.hasAttribute("data-next-level")) return "next-level";
    if (el.hasAttribute("data-selected-work")) return "selected-work";
    if (el.hasAttribute("data-studio")) return "studio";
    return "unknown";
  });

  const cardData = cards.map((card) => {
    const rotator = card.querySelector("[data-cap-rotator]");
    const front = card.querySelector('[data-cap-face="front"]');
    const back = card.querySelector('[data-cap-face="back"]');
    const frontTitle = card.querySelector("[data-cap-front-title]");
    const button = card.querySelector("[data-cap-control]");
    const image = front?.querySelector("img");
    const list = back?.querySelector("[data-cap-list]");
    const listItems = list ? [...list.querySelectorAll("li")] : [];
    const backRect = back ? back.getBoundingClientRect() : null;
    const listBottom = backRect
      ? listItems.reduce(
          (max, item) => Math.max(max, item.getBoundingClientRect().bottom - backRect.top),
          0,
        )
      : 0;
    const desc = back?.querySelector("[data-cap-back-desc]");
    const backTitle = back?.querySelector("[data-cap-back-title]");
    const descBottom =
      backRect && desc ? desc.getBoundingClientRect().bottom - backRect.top : 0;
    const backMatrix = matrix(back);
    const combined = matrix(rotator).multiply(backMatrix);

    return {
      title: frontTitle?.textContent?.trim() ?? "",
      number: card.querySelector("[data-cap-number]")?.textContent?.trim() ?? "",
      backText: back?.textContent ?? "",
      capabilities: listItems.map((item) => item.textContent?.trim() ?? ""),
      description: desc?.textContent?.trim() ?? "",
      image: image
        ? {
            src: image.getAttribute("src") ?? "",
            alt: image.getAttribute("alt") ?? "",
            naturalWidth: image.naturalWidth,
            naturalHeight: image.naturalHeight,
            complete: image.complete,
          }
        : null,
      rect: rect(card),
      rotatorRect: rect(rotator),
      frontRect: rect(front),
      backRect: rect(back),
      aspect: rect(rotator) ? +(rect(rotator).width / rect(rotator).height).toFixed(4) : 0,
      flow: card.getAttribute("data-cap-flow"),
      rotation: angle(rotator),
      combinedM11: +combined.m11.toFixed(4),
      backface: back ? getComputedStyle(back).backfaceVisibility : null,
      transformStyle: rotator ? getComputedStyle(rotator).transformStyle : null,
      perspective: card.querySelector("[data-cap-perspective]")
        ? getComputedStyle(card.querySelector("[data-cap-perspective]")).perspective
        : null,
      frontPosition: front ? getComputedStyle(front).position : null,
      backPosition: back ? getComputedStyle(back).position : null,
      frontTransform: front ? getComputedStyle(front).transform : null,
      backTransform: back ? getComputedStyle(back).transform : null,
      controlDisplay: button ? getComputedStyle(button).display : null,
      expanded: button?.getAttribute("aria-expanded") ?? null,
      controlLabel: button?.getAttribute("aria-label") ?? null,
      cardOpacity: getComputedStyle(card).opacity,
      cardTransform: getComputedStyle(card).transform,
      backBg: back ? getComputedStyle(back).backgroundColor : null,
      backClientHeight: back?.clientHeight ?? 0,
      backScrollHeight: back?.scrollHeight ?? 0,
      listBottom: +listBottom.toFixed(2),
      descBottom: +descBottom.toFixed(2),
      frontOver:
        frontTitle && front
          ? frontTitle.offsetTop + frontTitle.offsetHeight + 18 - front.clientHeight
          : null,
      frontTitleOverflow: frontTitle
        ? frontTitle.scrollWidth > frontTitle.clientWidth + 1
        : false,
      backTitleOverflow: backTitle
        ? backTitle.scrollWidth > backTitle.clientWidth + 1
        : false,
      descOverflow: desc ? desc.scrollWidth > desc.clientWidth + 1 : false,
      listOverflow: listItems.some((item) => item.scrollWidth > item.clientWidth + 1),
      buttonRect: rect(button),
    };
  });

  const titleElement = document.querySelector("[data-cap-title]");
  return {
    enhanced: section?.getAttribute("data-cap-enhanced") ?? null,
    motion: section?.getAttribute("data-cap-motion") ?? null,
    titleOverflow: titleElement
      ? titleElement.scrollWidth > titleElement.clientWidth + 1
      : false,
    sectionBg: section ? getComputedStyle(section).backgroundColor : null,
    sectionRect: rect(section),
    gridRect: rect(grid),
    gridCols: grid ? getComputedStyle(grid).gridTemplateColumns.split(" ").filter(Boolean) : [],
    gridGap: grid ? parseFloat(getComputedStyle(grid).columnGap) : 0,
    rowGap: grid ? parseFloat(getComputedStyle(grid).rowGap) : 0,
    intro: {
      eyebrow: document.querySelector("[data-cap-eyebrow]")?.textContent?.trim() ?? "",
      title: document.querySelector("[data-cap-title]")?.textContent?.trim() ?? "",
      support: document.querySelector("[data-cap-support]")?.textContent?.trim() ?? "",
    },
    order,
    cards: cardData,
    overflow: document.documentElement.scrollWidth > window.innerWidth + 1,
  };
};

const read = (page) => page.evaluate(READ);

async function cardCenter(page, index) {
  const box = await page.locator("[data-cap-card]").nth(index).boundingBox();
  if (!box) throw new Error(`card ${index} has no box`);
  return { x: box.x + box.width / 2, y: box.y + box.height / 2 };
}

async function hoverCard(page, index) {
  const point = await cardCenter(page, index);
  await page.mouse.move(point.x, point.y);
}

async function checkCopy(state, tag) {
  check(state.cards.length === 6, `${tag}: six cards, found ${state.cards.length}`);
  check(!state.titleOverflow, `${tag}: section title clipped horizontally`);
  state.cards.forEach((card, index) => {
    check(!card.frontTitleOverflow, `${tag}: card ${index} front title clipped`);
    check(!card.backTitleOverflow, `${tag}: card ${index} reverse title clipped`);
    check(!card.descOverflow, `${tag}: card ${index} description clipped`);
    check(!card.listOverflow, `${tag}: card ${index} capabilities clipped`);
    check(card.title === CARD_TITLES[index], `${tag}: card ${index} title ${card.title}`);
    check(
      card.capabilities.join(" ") === CARD_CAPABILITIES[index].join(" "),
      `${tag}: card ${index} capabilities ${card.capabilities.join(" | ")}`,
    );
    const imageSrc = decodeURIComponent(card.image?.src ?? "");
    check(
      imageSrc.includes(`/service/${CARD_SLUGS[index]}/cover.webp`),
      `${tag}: card ${index} image ${card.image?.src}`,
    );
    check((card.image?.alt?.length ?? 0) > 10, `${tag}: card ${index} alt missing`);
    check(card.backText.includes(CARD_TITLES[index]), `${tag}: card ${index} reverse title`);
    check(card.backText.includes(card.description), `${tag}: card ${index} reverse description`);
    CARD_CAPABILITIES[index].forEach((capability) => {
      check(
        card.backText.includes(capability),
        `${tag}: card ${index} reverse capability ${capability}`,
      );
    });
  });
}

async function runDesktop(browser) {
  const tag = "desktop";
  const { context, page, errors, status } = await open(browser);
  check(status === 200, `${tag}: status ${status}`);

  const initial = await read(page);
  check(
    initial.order.join(" > ") === "hero > capabilities > next-level > selected-work > studio",
    `${tag}: homepage order ${initial.order.join(" > ")}`,
  );
  check(initial.enhanced === "true", `${tag}: enhanced mode ${initial.enhanced}`);
  check(
    initial.intro.eyebrow.toLowerCase().includes("what we do") &&
      initial.intro.eyebrow.toLowerCase().includes("our expertise"),
    `${tag}: eyebrow ${initial.intro.eyebrow}`,
  );
  check(
    initial.intro.title.toLowerCase().includes("end-to-end digital capabilities"),
    `${tag}: title ${initial.intro.title}`,
  );
  check(
    initial.intro.support.toLowerCase().includes("first spark of an idea"),
    `${tag}: support ${initial.intro.support}`,
  );
  checkCopy(initial, tag);

  check(initial.gridCols.length === 3, `${tag}: columns ${initial.gridCols.length}`);
  check(near(initial.gridGap, 23, 2.5), `${tag}: column gap ${initial.gridGap}`);
  check(near(initial.rowGap, 23, 2.5), `${tag}: row gap ${initial.rowGap}`);
  check(
    initial.cards.every((card) => near(card.aspect, 0.8, 0.006)),
    `${tag}: card aspect ${initial.cards.map((card) => card.aspect).join(",")}`,
  );
  const widths = initial.cards.map((card) => card.rotatorRect.width);
  const heights = initial.cards.map((card) => card.rotatorRect.height);
  check(Math.max(...widths) - Math.min(...widths) <= 1, `${tag}: unequal card widths`);
  check(Math.max(...heights) - Math.min(...heights) <= 1, `${tag}: unequal card heights`);
  check(initial.overflow === false, `${tag}: horizontal overflow`);
  check(
    initial.cards.every((card) => card.perspective === "1200px"),
    `${tag}: perspective ${initial.cards.map((card) => card.perspective).join(",")}`,
  );
  check(
    initial.cards.every((card) => card.backface === "hidden"),
    `${tag}: backface visibility ${initial.cards.map((card) => card.backface).join(",")}`,
  );
  check(
    initial.cards.every((card) => card.transformStyle === "preserve-3d"),
    `${tag}: transform-style ${initial.cards.map((card) => card.transformStyle).join(",")}`,
  );
  check(
    initial.cards.every((card) => card.rotation === 0),
    `${tag}: cards start rotated`,
  );

  await scrollToGrid(page);
  const loaded = await read(page);
  check(
    loaded.cards.every(
      (card) => card.image?.complete && card.image.naturalWidth > 0 && card.image.naturalHeight > 0,
    ),
    `${tag}: illustrations did not decode`,
  );
  check(
    loaded.cards.every((card) => card.cardOpacity === "1"),
    `${tag}: entrance left a card hidden`,
  );
  check(
    loaded.cards.every(
      (card) => card.cardTransform === "none" || card.cardTransform === "matrix(1, 0, 0, 1, 0, 0)",
    ),
    `${tag}: entrance transform not identity`,
  );
  await page.mouse.move(5, 5);
  await page.waitForTimeout(300);
  await page.screenshot({ path: path.join(OUT, "desktop-light-front.png") });
  await page.locator("[data-cap-grid]").screenshot({
    path: path.join(OUT, "desktop-light-grid.png"),
  });
  await scrollToGrid(page);
  await page.mouse.move(5, 5);
  await page.waitForTimeout(300);

  await hoverCard(page, 0);
  await page.waitForTimeout(900);
  let state = await read(page);
  check(state.cards[0].rotation === 180, `${tag}: Brand hover rotation ${state.cards[0].rotation}`);
  check(state.cards[1].rotation === 0, `${tag}: neighbour moved on Brand hover`);
  check(state.cards[2].rotation === 0, `${tag}: second neighbour moved on Brand hover`);
  check(state.cards[0].expanded === "true", `${tag}: Brand aria-expanded ${state.cards[0].expanded}`);
  check(
    state.cards[0].combinedM11 > 0.99,
    `${tag}: reverse face mirrored (combined m11 ${state.cards[0].combinedM11})`,
  );
  check(
    state.cards[0].backTransform?.includes("matrix3d(-1"),
    `${tag}: reverse face transform ${state.cards[0].backTransform}`,
  );
  await page.screenshot({ path: path.join(OUT, "desktop-light-reverse.png") });
  await page.locator("[data-cap-card]").first().screenshot({
    path: path.join(OUT, "card-brand-reverse.png"),
  });

  await hoverCard(page, 1);
  await page.waitForTimeout(280);
  const mid = await read(page);
  check(
    mid.cards[1].rotation > 20 && mid.cards[1].rotation < 160,
    `${tag}: mid-flip rotation ${mid.cards[1].rotation}`,
  );
  await page.mouse.move(5, 5);
  await page.waitForTimeout(900);

  // The live tween would finish while a full-page screenshot encodes. Hold the
  // representative frame with an important transform override instead.
  const midStyle = await page.addStyleTag({
    content:
      "[data-cap-card]:nth-child(2) [data-cap-rotator] { transform: rotateY(62deg) !important; }",
  });
  await page.waitForTimeout(120);
  await page.screenshot({ path: path.join(OUT, "mid-flip.png") });
  await midStyle.evaluate((node) => node.remove());
  await page.waitForTimeout(300);

  const first = await cardCenter(page, 0);
  const second = await cardCenter(page, 1);
  const third = await cardCenter(page, 2);
  await page.mouse.move(first.x, first.y);
  await page.waitForTimeout(120);
  await page.mouse.move(second.x, second.y);
  await page.waitForTimeout(120);
  await page.mouse.move(first.x, first.y);
  await page.waitForTimeout(120);
  await page.mouse.move(second.x, second.y);
  await page.waitForTimeout(120);
  await page.mouse.move(first.x, first.y);
  await page.waitForTimeout(120);
  await page.mouse.move(second.x, second.y);
  await page.waitForTimeout(900);
  state = await read(page);
  check(state.cards[1].rotation === 180, `${tag}: rapid reversal did not settle on Digital`);
  check(state.cards[0].rotation === 0, `${tag}: rapid reversal left Brand open`);
  check(
    state.cards.every((card) => card.rotation === 0 || card.rotation === 180),
    `${tag}: rapid reversal left a card mid-flip`,
  );

  await page.mouse.move(first.x, first.y);
  await page.waitForTimeout(900);
  state = await read(page);
  check(state.cards[0].rotation === 180, `${tag}: alternating Brand did not open`);
  check(state.cards[1].rotation === 0, `${tag}: alternating Digital stayed open`);
  await page.mouse.move(second.x, second.y);
  await page.waitForTimeout(900);
  state = await read(page);
  check(state.cards[1].rotation === 180, `${tag}: alternating Digital did not open`);
  check(state.cards[0].rotation === 0, `${tag}: alternating Brand stayed open`);
  await page.mouse.move(third.x, third.y);
  await page.waitForTimeout(900);
  state = await read(page);
  check(state.cards[2].rotation === 180, `${tag}: alternating Web did not open`);
  check(state.cards[1].rotation === 0, `${tag}: alternating Digital stayed open`);

  await page.mouse.move(5, 5);
  await page.waitForTimeout(900);
  state = await read(page);
  check(state.cards.every((card) => card.rotation === 0), `${tag}: pointer leave did not close`);

  const button = page.locator("[data-cap-card]").first().locator("[data-cap-control]");
  await button.focus();
  await page.keyboard.press("Enter");
  await page.waitForTimeout(900);
  state = await read(page);
  check(state.cards[0].rotation === 180, `${tag}: Enter did not open`);
  check(state.cards[0].expanded === "true", `${tag}: Enter aria-expanded ${state.cards[0].expanded}`);
  check(
    await page.evaluate(() => document.activeElement?.hasAttribute("data-cap-control")),
    `${tag}: focus left the flip control after Enter`,
  );
  await page.keyboard.press("Space");
  await page.waitForTimeout(900);
  state = await read(page);
  check(state.cards[0].rotation === 0, `${tag}: Space did not close`);
  check(state.cards[0].expanded === "false", `${tag}: Space aria-expanded ${state.cards[0].expanded}`);
  check(
    await page.evaluate(() => document.activeElement?.hasAttribute("data-cap-control")),
    `${tag}: focus left the flip control after Space`,
  );

  await page.mouse.move(first.x, first.y);
  await page.waitForTimeout(900);
  await button.click();
  await page.waitForTimeout(900);
  state = await read(page);
  check(state.cards[0].rotation === 0, `${tag}: explicit collapse lost to hover`);
  await page.mouse.move(5, 5);
  await page.waitForTimeout(300);
  await page.mouse.move(first.x, first.y);
  await page.waitForTimeout(900);
  state = await read(page);
  check(state.cards[0].rotation === 180, `${tag}: hover did not re-arm after leaving`);
  await page.mouse.move(5, 5);
  await page.waitForTimeout(900);

  await page.evaluate(() => document.documentElement.classList.add("dark"));
  await page.waitForTimeout(400);
  await scrollToGrid(page);
  const dark = await read(page);
  check(dark.sectionBg === "rgb(21, 14, 52)", `${tag}: dark section bg ${dark.sectionBg}`);
  await page.screenshot({ path: path.join(OUT, "desktop-dark-front.png") });
  await page.locator("[data-cap-grid]").screenshot({
    path: path.join(OUT, "desktop-dark-grid.png"),
  });
  await scrollToGrid(page);
  await page.mouse.move(5, 5);
  await page.waitForTimeout(300);
  await hoverCard(page, 0);
  await page.waitForTimeout(900);
  const darkOpen = await read(page);
  check(darkOpen.cards[0].backBg === "rgb(99, 19, 57)", `${tag}: dark reverse bg ${darkOpen.cards[0].backBg}`);
  await page.locator("[data-cap-card]").first().screenshot({
    path: path.join(OUT, "card-brand-reverse-dark.png"),
  });

  check(errors.length === 0, `${tag}: console errors ${errors.join(" | ")}`);
  results.desktop = {
    grid: initial.gridCols,
    gap: initial.gridGap,
    card: initial.cards[0].rotatorRect,
    aspect: initial.cards[0].aspect,
    darkSection: dark.sectionBg,
    darkReverse: darkOpen.cards[0].backBg,
  };
  await context.close();
}

async function runTablet(browser) {
  const tag = "tablet";
  const { context, page, errors } = await open(browser, {
    viewport: { width: 834, height: 1112 },
  });
  await scrollToSection(page);
  const state = await read(page);
  checkCopy(state, tag);
  check(state.gridCols.length === 2, `${tag}: columns ${state.gridCols.length}`);
  check(state.overflow === false, `${tag}: horizontal overflow`);
  check(
    state.cards.every((card) => near(card.aspect, 0.8, 0.006)),
    `${tag}: card aspect ${state.cards.map((card) => card.aspect).join(",")}`,
  );
  check(
    state.cards.every((card) => card.controlDisplay === "grid"),
    `${tag}: flip control missing`,
  );
  await page.screenshot({ path: path.join(OUT, "tablet-front.png") });
  check(errors.length === 0, `${tag}: console errors ${errors.join(" | ")}`);
  results.tablet = { columns: state.gridCols.length, overflow: state.overflow };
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
  const state = await read(page);
  checkCopy(state, tag);
  check(state.gridCols.length === 1, `${tag}: columns ${state.gridCols.length}`);
  check(state.overflow === false, `${tag}: horizontal overflow`);
  check(state.cards[0].rotation === 0, `${tag}: initial rotation ${state.cards[0].rotation}`);
  await page.screenshot({ path: path.join(OUT, "mobile-front.png") });

  const control = page.locator("[data-cap-card]").first().locator("[data-cap-control]");
  await control.tap();
  await page.waitForTimeout(1000);
  const opened = await read(page);
  check(opened.cards[0].rotation === 180, `${tag}: tap rotation ${opened.cards[0].rotation}`);
  check(opened.cards[0].expanded === "true", `${tag}: tap aria-expanded ${opened.cards[0].expanded}`);
  await page.waitForTimeout(1200);
  const held = await read(page);
  check(held.cards[0].rotation === 180, `${tag}: tap state did not hold`);
  await page.locator("[data-cap-card]").first().screenshot({
    path: path.join(OUT, "mobile-reverse.png"),
  });

  await control.tap();
  await page.waitForTimeout(1000);
  const closed = await read(page);
  check(closed.cards[0].rotation === 0, `${tag}: second tap rotation ${closed.cards[0].rotation}`);
  check(closed.cards[0].expanded === "false", `${tag}: second tap aria-expanded ${closed.cards[0].expanded}`);
  check(errors.length === 0, `${tag}: console errors ${errors.join(" | ")}`);
  results.mobile = { columns: state.gridCols.length, overflow: state.overflow };
  await context.close();
}

async function runReduced(browser) {
  const tag = "reduced";
  const { context, page, errors } = await open(browser, { reduced: true });
  await scrollToSection(page);
  const state = await read(page);
  check(state.enhanced === null, `${tag}: enhanced ${state.enhanced}`);
  check(state.motion === "off", `${tag}: motion ${state.motion}`);
  check(
    state.cards.every((card) => card.controlDisplay === "none"),
    `${tag}: flip control still visible`,
  );
  check(
    state.cards.every((card) => card.frontPosition === "relative" && card.backPosition === "relative"),
    `${tag}: faces not in natural flow`,
  );
  check(
    state.cards.every((card) => card.rotation === 0),
    `${tag}: rotation present`,
  );
  check(
    state.cards.every((card) => card.cardOpacity === "1"),
    `${tag}: entrance hid a card`,
  );
  check(
    state.cards.every(
      (card) => card.cardTransform === "none" || card.cardTransform === "matrix(1, 0, 0, 1, 0, 0)",
    ),
    `${tag}: entrance displacement present`,
  );
  checkCopy(state, tag);
  check(state.overflow === false, `${tag}: horizontal overflow`);
  await page.screenshot({ path: path.join(OUT, "desktop-reduced.png") });
  check(errors.length === 0, `${tag}: console errors ${errors.join(" | ")}`);
  results.reduced = { motion: state.motion, cards: state.cards.length };
  await context.close();
}

async function runNoJS(browser) {
  const tag = "no-js";
  const { context, page } = await open(browser, { javaScriptEnabled: false });
  await page.locator("[data-capabilities]").scrollIntoViewIfNeeded();
  await page.waitForTimeout(400);
  const state = await read(page);
  check(state.enhanced === null, `${tag}: enhanced ${state.enhanced}`);
  check(
    state.cards.every((card) => card.controlDisplay === "none"),
    `${tag}: flip control visible`,
  );
  check(
    state.cards.every((card) => card.frontPosition === "relative" && card.backPosition === "relative"),
    `${tag}: faces not in natural flow`,
  );
  checkCopy(state, tag);
  check(state.overflow === false, `${tag}: horizontal overflow`);
  await page.screenshot({ path: path.join(OUT, "desktop-nojs.png") });
  results.noJs = { cards: state.cards.length };
  await context.close();
}

async function runEnlarged(browser) {
  const tag = "enlarged";
  const { context, page, errors } = await open(browser, { fontSize: 32 });
  await scrollToSection(page);
  const state = await read(page);
  check(state.overflow === false, `${tag}: horizontal overflow`);
  checkCopy(state, tag);
  state.cards.forEach((card, index) => {
    check(
      card.listBottom <= card.backClientHeight + 1,
      `${tag}: card ${index} capabilities clipped (${card.listBottom}/${card.backClientHeight})`,
    );
    check(
      card.descBottom <= card.backClientHeight + 1,
      `${tag}: card ${index} description clipped`,
    );
    check(
      card.flow === "true" || card.frontOver <= 0,
      `${tag}: card ${index} front title clipped (${card.frontOver})`,
    );
    if (card.flow === "true") {
      check(card.controlDisplay === "none", `${tag}: flowed card ${index} kept its control`);
    }
  });
  await page.screenshot({ path: path.join(OUT, "enlarged-32.png") });
  check(errors.length === 0, `${tag}: console errors ${errors.join(" | ")}`);
  results.enlarged = {
    fontSize: 32,
    flow: state.cards.filter((card) => card.flow === "true").length,
  };
  await context.close();

  const mobileTag = "enlarged-mobile";
  const mobile = await open(browser, {
    viewport: { width: 390, height: 844 },
    hasTouch: true,
    isMobile: true,
    fontSize: 40,
  });
  await scrollToSection(mobile.page);
  const mobileState = await read(mobile.page);
  check(mobileState.overflow === false, `${mobileTag}: horizontal overflow`);
  mobileState.cards.forEach((card, index) => {
    check(
      card.listBottom <= card.backClientHeight + 1,
      `${mobileTag}: card ${index} capabilities clipped`,
    );
    check(
      card.descBottom <= card.backClientHeight + 1,
      `${mobileTag}: card ${index} description clipped`,
    );
    if (card.flow === "true") {
      check(card.controlDisplay === "none", `${mobileTag}: flowed card ${index} kept its control`);
    }
  });
  await mobile.page.screenshot({ path: path.join(OUT, "mobile-enlarged.png") });
  check(
    mobile.errors.length === 0,
    `${mobileTag}: console errors ${mobile.errors.join(" | ")}`,
  );
  results.enlargedMobile = {
    fontSize: 40,
    flow: mobileState.cards.filter((card) => card.flow === "true").length,
  };
  await mobile.context.close();
}

function easeInOutCubic(t) {
  return t < 0.5 ? 4 * t * t * t : 1 - (-2 * t + 2) ** 3 / 2;
}

async function runRecording(browser) {
  if (!FFMPEG || !fs.existsSync(FFMPEG)) {
    console.log("SKIP recording: set FFMPEG_PATH to a full ffmpeg build");
    results.recording = { skipped: true };
    return;
  }

  const framesDir = path.join(OUT, "frames");
  const target = path.join(OUT, "capabilities.mp4");
  fs.rmSync(framesDir, { recursive: true, force: true });
  fs.mkdirSync(framesDir, { recursive: true });

  const { context, page } = await open(browser, { settle: 1600 });
  const section = await sectionTop(page);
  const grid = await gridTop(page);
  const next = await nextSectionTop(page);

  let frame = 0;
  const capture = async (settle = 70) => {
    await page.waitForTimeout(settle);
    await page.screenshot({
      path: path.join(framesDir, `frame-${String(frame).padStart(4, "0")}.png`),
    });
    frame += 1;
  };
  const camera = async (top) => {
    await scrollTo(page, top);
    await capture();
  };
  const walk = async (from, to, count) => {
    for (let index = 0; index < count; index += 1) {
      const t = easeInOutCubic(index / Math.max(1, count - 1));
      await camera(from + (to - from) * t);
    }
  };
  const hold = async (count, settle = 80) => {
    for (let index = 0; index < count; index += 1) await capture(settle);
  };

  await scrollTo(page, 0);
  await page.waitForTimeout(700);
  await hold(8);

  await walk(0, section - 80, 16);
  await hold(12);

  await walk(section - 80, grid - 110, 8);
  await hold(8);

  const first = await cardCenter(page, 0);
  const second = await cardCenter(page, 1);
  const third = await cardCenter(page, 2);

  await page.mouse.move(first.x, first.y);
  await hold(12);

  await page.mouse.move(5, 5);
  await hold(8);

  await page.mouse.move(second.x, second.y);
  await hold(12);

  await page.mouse.move(third.x, third.y);
  await hold(10);

  await page.mouse.move(first.x, first.y);
  await hold(6);
  await page.mouse.move(second.x, second.y);
  await hold(6);
  await page.mouse.move(third.x, third.y);
  await hold(8);
  await page.mouse.move(5, 5);
  await hold(5);

  await walk(grid - 110, next - 80, 14);
  await hold(8);

  await context.close();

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
  results.recording = { path: target, frames: frame, seconds: +(frame / 15).toFixed(1) };
}

(async () => {
  fs.mkdirSync(OUT, { recursive: true });
  const browser = await chromium.launch(launchOptions());

  await runDesktop(browser);
  await runTablet(browser);
  await runMobile(browser);
  await runReduced(browser);
  await runNoJS(browser);
  await runEnlarged(browser);
  await runRecording(browser);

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
