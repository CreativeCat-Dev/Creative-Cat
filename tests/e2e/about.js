"use strict";

/*
 * DEL-ABOUT-A / DEL-ABOUT-B / DEL-ABOUT-MEDIA-SCROLL-R1 — The Quiet Connection
 * suite.
 *
 * Read-only checks against a running site. The suite covers the complete About
 * route: the Human × Cat hero (text-only opening, scroll-driven full-width
 * film, static still or optical plate), Inside Our Imagination with the five
 * practice attributes, the three creative principles, Beyond the Ordinary with
 * five canonical projects, Our Creative Philosophy and the shared
 * approval-gated testimonials.
 *
 *   HERO_BASE_URL=http://localhost:3100/ node tests/e2e/about.js
 *
 * When public/about/hero/human-cat-desktop.mp4 exists the run automatically
 * becomes the actual-film verification. The film is a frame source driven by
 * scroll, not a playback: the suite measures the concealed opening, the 10%
 * subject emergence, the 25/50/75/85/100% frames, a reverse sweep back to the
 * clean text-only opening, a rapid direction change, the sticky release into
 * the story, the withheld source outside the hero and the static
 * reduced-motion / Save-Data / no-JS presentations.
 *
 *   ABOUT_EXPECT_TESTIMONIAL_FIXTURE=1 HERO_BASE_URL=http://localhost:3000/ \
 *     node tests/e2e/about.js
 *
 * Evidence is written to tests/.local/out/about-final unless ABOUT_OUT names
 * another folder below tests/.local/out (this checkpoint uses about-scroll-r1).
 * This script never writes to public/.
 */

const fs = require("node:fs");
const path = require("node:path");
const { spawnSync } = require("node:child_process");
const { chromium, launchOptions } = require("../lib/playwright");
const { out } = require("../lib/paths");

const BASE = process.env.HERO_BASE_URL || "http://localhost:3100/";
const ABOUT = new URL("about", BASE).href;
const OUT = out(process.env.ABOUT_OUT || "about-final");
const HERO_DIR = path.join(__dirname, "..", "..", "public", "about", "hero");
const DELIVERED_FILM = path.join(HERO_DIR, "human-cat-desktop.mp4");
const DELIVERED_SCRUB = path.join(HERO_DIR, "human-cat-desktop.scrub.mp4");
const DELIVERED_CONNECTED = path.join(
  HERO_DIR,
  "poster-connected-desktop.webp",
);
const REAL_FILM_PRESENT = fs.existsSync(DELIVERED_FILM);
const SCRUB_PRESENT = fs.existsSync(DELIVERED_SCRUB);
const CONNECTED_PRESENT = fs.existsSync(DELIVERED_CONNECTED);
const FILM_OVERRIDE = process.env.ABOUT_EXPECT_FILM;
const EXPECT_FILM =
  FILM_OVERRIDE === "1" || (FILM_OVERRIDE !== "0" && REAL_FILM_PRESENT);
const EXPECT_REAL_FILM = EXPECT_FILM && REAL_FILM_PRESENT;
const EXPECT_SCRUB = EXPECT_REAL_FILM && SCRUB_PRESENT;
const SCRUB_SOURCE_RE = /\/about\/hero\/human-cat-desktop\.scrub\.mp4$/;
const CONNECTED_POSTER = "/about/hero/poster-connected-desktop.webp";
const OPENING_POSTER = "/about/hero/poster-desktop.webp";
const FILM_INSTRUCTION = "Scroll to connect";
const RUNWAY_RATIO = 1.5;
const FRAME_START = 0.24;
const FRAME_END = 0.85;
const REVEAL_END = 0.24;
const EXPECT_TESTIMONIAL_FIXTURE =
  process.env.ABOUT_EXPECT_TESTIMONIAL_FIXTURE === "1";
const BASELINE_HEIGHT = Number(process.env.ABOUT_BASELINE_HEIGHT || 6372);

const PRACTICES = [
  "Strategy",
  "Design",
  "Development",
  "Motion",
  "Growth",
];

const PRINCIPLES = ["Curiosity", "Character", "Craft"];

/**
 * The gallery in DOM/composition order. Artwork sizes are the canonical
 * intrinsic dimensions in `lib/work.ts`; the suite asserts them rather than
 * trusting the presentation data.
 */
const GALLERY = [
  {
    slug: "right-sight",
    name: "Right Sight",
    category: "Branding",
    href: "/work/right-sight",
    width: 1254,
    height: 1254,
  },
  {
    slug: "zero",
    name: "Zero",
    category: "Branding",
    href: "/work/zero",
    width: 1672,
    height: 941,
  },
  {
    slug: "exciting-sundarban",
    name: "Exciting Sundarban",
    category: "Branding",
    href: "/work/exciting-sundarban",
    width: 1254,
    height: 1254,
  },
  {
    slug: "project-we",
    name: "Project WE",
    category: "Social Media",
    href: "/work/project-we",
    width: 1254,
    height: 1254,
  },
  {
    slug: "yogic-rhythm",
    name: "Yogic Rhythm",
    category: "Social Media",
    href: "/work/yogic-rhythm",
    width: 1672,
    height: 941,
  },
];

const GALLERY_HEADING = "Beyond the ordinary.";
const PHILOSOPHY_HEADING = "Curiosity is where everything begins.";
const PHILOSOPHY_SUPPORT = "Everything else is craft.";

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

  if (options.initScript) {
    await context.addInitScript(options.initScript);
  }
  if (options.route) {
    await context.route(options.route.pattern, options.route.handler);
  }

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

/**
 * The scroll experience is added after hydration. Waiting for the runway
 * attribute is the reliable signal that the environment has been evaluated,
 * whether it resolved to scroll or static.
 */
async function waitForFilmMode(page, expected, timeout = 8000) {
  try {
    await page.waitForFunction(
      (scroll) => {
        const runway = document.querySelector("[data-about-hero-runway]");
        if (!runway) return false;
        return runway.hasAttribute("data-about-hero-scroll") === scroll;
      },
      expected,
      { timeout },
    );
    return true;
  } catch {
    return false;
  }
}

async function waitForFilmReady(page, timeout = 25000) {
  try {
    await page.waitForFunction(
      () => {
        const video = document.querySelector("[data-about-hero-video]");
        return Boolean(
          video &&
            video.currentSrc &&
            video.readyState >= 2 &&
            video.dataset.presentedFrame !== undefined,
        );
      },
      undefined,
      { timeout },
    );
    return true;
  } catch {
    return false;
  }
}

async function waitForPresentedFrame(
  page,
  expected,
  tolerance = 1,
  timeout = 8000,
) {
  try {
    await page.waitForFunction(
      ({ target, slack }) => {
        const video = document.querySelector("[data-about-hero-video]");
        const value = Number(video?.dataset.presentedFrame);
        return Number.isFinite(value) && Math.abs(value - target) <= slack;
      },
      { target: expected, slack: tolerance },
      { timeout, polling: 50 },
    );
    return true;
  } catch {
    return false;
  }
}

async function scrollToFilmProgress(page, progress) {
  const target = await page.evaluate((value) => {
    const runway = document.querySelector("[data-about-hero-runway]");
    if (!runway) return null;
    const top = runway.getBoundingClientRect().top + window.scrollY;
    const travel = runway.getBoundingClientRect().height - window.innerHeight;
    const y = top + travel * value;
    window.scrollTo(0, y);
    return y;
  }, progress);

  if (target === null) return;
  await page
    .waitForFunction((y) => Math.abs(window.scrollY - y) <= 1, target, {
      timeout: 3000,
    })
    .catch(() => {});
  // A scroll event is dispatched before the next frame; ScrollTrigger's
  // onUpdate and the hero's CSS custom properties then settle in that frame.
  await page.evaluate(
    () =>
      new Promise((resolve) => {
        requestAnimationFrame(() => requestAnimationFrame(resolve));
      }),
  );
}

async function filmSnapshot(page) {
  return page.evaluate(() => {
    const runway = document.querySelector("[data-about-hero-runway]");
    const hero = document.querySelector("[data-about-hero]");
    const stage = document.querySelector("[data-about-hero-stage]");
    const video = document.querySelector("[data-about-hero-video]");
    const inner = document.querySelector("[data-about-hero-inner]");
    const poster = document.querySelector("[data-about-hero-poster] img");
    const posterFallback = document.querySelector(
      "[data-about-hero-poster-fallback] img",
    );
    const frame = document.querySelector("[data-about-hero-media-frame]");
    const cue = document.querySelector("[data-about-cue]");
    const instruction = document.querySelector("[data-about-film-instruction]");
    const box = (element) => {
      if (!element) return null;
      const rect = element.getBoundingClientRect();
      return {
        top: Math.round(rect.top),
        bottom: Math.round(rect.bottom),
        left: Math.round(rect.left),
        right: Math.round(rect.right),
        width: Math.round(rect.width),
        height: Math.round(rect.height),
      };
    };
    const style = (element) =>
      element ? getComputedStyle(element) : null;
    const cueClip = style(cue)?.clipPath ?? null;
    const cueBox = box(cue);
    const instructionStyle = style(instruction);
    return {
      scrollY: Math.round(window.scrollY),
      viewport: window.innerHeight,
      viewportWidth: window.innerWidth,
      scrollHeight: document.documentElement.scrollHeight,
      sectionMode: hero?.getAttribute("data-about-hero-mode") ?? null,
      scrollMode: runway?.hasAttribute("data-about-hero-scroll") ?? false,
      runway: box(runway),
      hero: box(hero),
      stage: box(stage),
      frame: box(frame),
      title: box(document.querySelector("[data-about-hero-title]")),
      inner: box(inner),
      stageOpacity: style(stage)?.opacity ?? null,
      stageMask: style(stage)?.maskImage ?? null,
      mediaOpen: stage?.hasAttribute("data-about-media-open") ?? false,
      mediaFallback: stage?.hasAttribute("data-about-media-fallback") ?? false,
      introOpacity: style(inner)?.opacity ?? null,
      instruction:
        instructionStyle?.display === "none"
          ? null
          : instruction?.textContent.trim() ?? null,
      instructionDisplay: instructionStyle?.display ?? null,
      controls: document.querySelectorAll("[data-about-film-control]").length,
      captions: document.querySelectorAll("[data-about-film-caption]").length,
      progressRail: document.querySelectorAll("[data-about-film-progress]")
        .length,
      cueVisible:
        Boolean(cueBox) &&
        cueBox.width > 8 &&
        cueClip !== "inset(50%)",
      cueHref: cue?.getAttribute("href") ?? null,
      poster: poster?.getAttribute("src") ?? null,
      posterHidden:
        document
          .querySelector("[data-about-hero-poster]")
          ?.hasAttribute("data-hidden") ?? null,
      posterFallback: posterFallback?.getAttribute("src") ?? null,
      posterFallbackDisplay: style(
        document.querySelector("[data-about-hero-poster-fallback]"),
      )?.display ?? null,
      video: video
        ? {
            src: video.getAttribute("src") ?? "",
            currentSrc: video.currentSrc,
            paused: video.paused,
            ended: video.ended,
            time: Number.isFinite(video.currentTime)
              ? Number(video.currentTime.toFixed(4))
              : null,
            duration: Number.isFinite(video.duration) ? video.duration : null,
            width: video.videoWidth,
            height: video.videoHeight,
            readyState: video.readyState,
            desired: video.dataset.desiredFrame ?? null,
            presented: video.dataset.presentedFrame ?? null,
            seeks: Number(video.dataset.seeks || 0),
            lastSeekMs: video.dataset.lastSeekMs
              ? Number(video.dataset.lastSeekMs)
              : null,
            failed: video.dataset.failed ?? null,
          }
        : null,
    };
  });
}

/** The frame index a normalised scroll progress should present. */
function frameForProgress(progress, frames = 72) {
  const t = Math.min(
    1,
    Math.max(0, (progress - FRAME_START) / (FRAME_END - FRAME_START)),
  );
  return Math.round(t * (frames - 1));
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
      runway: rect("[data-about-hero-runway]"),
      title: rect("[data-about-hero-title]"),
      support: rect("[data-about-hero-support]"),
      cue: rect("[data-about-cue]"),
      plate: rect("[data-about-hero-plate]"),
      mediaFrame: rect("[data-about-hero-media-frame]"),
      filmUi: rect("[data-about-hero-film-ui]"),
      story: rect("#inside-our-imagination"),
      principles: rect("[data-about-principles]"),
      gallery: rect("[data-about-gallery]"),
      galleryField: rect("[data-about-gallery-field]"),
      philosophy: rect("[data-about-philosophy]"),
      footer: rect("[data-footer]"),
      galleryItems: [...document.querySelectorAll("[data-about-gallery-item]")].map(
        (item) => {
          const frame = item.querySelector("[data-about-gallery-frame]");
          return frame
            ? {
                slot: item.getAttribute("data-slot"),
                width: Math.round(frame.offsetWidth),
                height: Math.round(frame.offsetHeight),
              }
            : null;
        },
      ),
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
      media: (() => {
        const frame = document.querySelector("[data-about-hero-media-frame]");
        const video = document.querySelector("[data-about-hero-video]");
        if (!frame) return null;
        const box = frame.getBoundingClientRect();
        return {
          width: Math.round(box.width),
          height: Math.round(box.height),
          videoFilter: video ? getComputedStyle(video).filter : null,
          vignette:
            getComputedStyle(frame, "::after").backgroundImage.slice(0, 48) ||
            null,
        };
      })(),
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
    if (EXPECT_FILM) await waitForFilmMode(page, true);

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
          gallery: position("[data-about-gallery]"),
          philosophy: position("[data-about-philosophy]"),
          testimonials: position("[data-testimonials]"),
          footer: position("[data-footer]"),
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
        galleryHeading: document
          .querySelector("[data-about-gallery-title]")
          ?.textContent.trim(),
        gallerySupport: document
          .querySelector("[data-about-gallery-support]")
          ?.textContent.trim(),
        galleryAll: document
          .querySelector("[data-about-gallery-all]")
          ?.getAttribute("href"),
        galleryItems: [...document.querySelectorAll("[data-about-gallery-item]")].map(
          (item) => ({
            slot: item.getAttribute("data-slot"),
            name: item
              .querySelector("[data-about-gallery-name]")
              ?.textContent.trim(),
            category: item
              .querySelector("[data-about-gallery-category]")
              ?.textContent.trim(),
            href: item
              .querySelector("[data-about-gallery-link]")
              ?.getAttribute("href"),
            linkCount: item.querySelectorAll("a[href]").length,
            opacity: getComputedStyle(item).opacity,
          }),
        ),
        philosophyHeading: document
          .querySelector("[data-about-philosophy-title]")
          ?.textContent.trim()
          .replace(/\s+/g, " "),
        philosophyWords: document.querySelectorAll(
          "[data-about-philosophy-word]",
        ).length,
        philosophySupport: document
          .querySelector("[data-about-philosophy-support]")
          ?.textContent.trim()
          .replace(/\s+/g, " "),
        philosophyH2: document.querySelectorAll(
          "[data-about-philosophy] h2",
        ).length,
        testimonials: document.querySelectorAll("[data-testimonials]").length,
        testimonialFixture: document
          .querySelector("[data-testimonials]")
          ?.getAttribute("data-tt-fixture"),
        testimonialCards: document.querySelectorAll("[data-tt-card]").length,
        videos: document.querySelectorAll("video").length,
        filmControls: document.querySelectorAll("[data-about-film-control]")
          .length,
        filmCaptions: document.querySelectorAll("[data-about-film-caption]")
          .length,
        filmProgressRail: document.querySelectorAll(
          "[data-about-film-progress]",
        ).length,
        stageOpacity: (() => {
          const stage = document.querySelector("[data-about-hero-stage]");
          return stage ? getComputedStyle(stage).opacity : null;
        })(),
        introOpacity: (() => {
          const inner = document.querySelector("[data-about-hero-inner]");
          return inner ? getComputedStyle(inner).opacity : null;
        })(),
        scrollMode:
          document
            .querySelector("[data-about-hero-runway]")
            ?.hasAttribute("data-about-hero-scroll") ?? false,
        runwayHeight: Math.round(
          document
            .querySelector("[data-about-hero-runway]")
            ?.getBoundingClientRect().height ?? 0,
        ),
        viewportHeight: window.innerHeight,
        instruction:
          document
            .querySelector("[data-about-film-instruction]")
            ?.textContent.trim() ?? null,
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
        info.positions.story < info.positions.principles &&
        info.positions.principles < info.positions.gallery &&
        info.positions.gallery < info.positions.philosophy &&
        info.positions.philosophy < info.positions.footer,
      `complete section order (${JSON.stringify(info.positions)})`,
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
      info.galleryHeading === GALLERY_HEADING,
      `gallery heading (${info.galleryHeading})`,
    );
    check(
      info.gallerySupport === "Different ideas. Distinctive expressions.",
      "gallery supporting line",
    );
    check(info.galleryAll === "/work", "gallery Work destination");
    check(info.galleryItems.length === 5, "five gallery projects");
    check(
      info.galleryItems.map((item) => item.name).join("|") ===
        GALLERY.map((project) => project.name).join("|"),
      "gallery project names and order",
    );
    check(
      info.galleryItems.map((item) => item.href).join("|") ===
        GALLERY.map((project) => project.href).join("|"),
      "gallery destinations are canonical",
    );
    check(
      info.galleryItems.every((item) => item.linkCount === 1),
      "one semantic link per gallery project",
    );
    check(
      info.galleryItems.every((item) => item.opacity === "1"),
      "gallery items are visible before any interaction",
    );
    check(
      info.galleryItems.every(
        (item, index) => item.category === GALLERY[index].category,
      ),
      "gallery categories match the canonical collection",
    );
    check(
      info.philosophyHeading === PHILOSOPHY_HEADING,
      `philosophy heading (${info.philosophyHeading})`,
    );
    check(info.philosophyWords === 5, "philosophy words rendered once each");
    check(info.philosophyH2 === 1, "philosophy keeps one semantic h2");
    check(
      info.philosophySupport === PHILOSOPHY_SUPPORT,
      `philosophy supporting line (${info.philosophySupport})`,
    );
    if (EXPECT_TESTIMONIAL_FIXTURE) {
      check(info.testimonials === 1, "development testimonial fixture mounts");
      check(
        info.testimonialFixture === "true",
        "development testimonial fixture is labelled",
      );
      check(info.testimonialCards === 3, "development fixture cards render");
      check(
        info.positions.testimonials > info.positions.philosophy &&
          info.positions.testimonials < info.positions.footer,
        "testimonials sit between philosophy and the footer",
      );
    } else {
      check(
        info.testimonials === 0,
        "production renders no testimonial section without approved records",
      );
      check(
        info.testimonialCards === 0,
        "production renders no testimonial cards",
      );
    }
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
      check(info.scrollMode === true, "film mode activates the scroll runway");
      check(
        info.instruction === FILM_INSTRUCTION,
        `film mode shows the scroll instruction (${info.instruction})`,
      );
      check(info.filmControls === 0, "no time-based playback control exists");
      check(info.filmCaptions === 0, "no film caption competes with the hero");
      check(
        info.filmProgressRail === 0,
        "no local progress rail duplicates the global line",
      );
      check(
        info.stageOpacity === "0",
        `the opening media plane is concealed (${info.stageOpacity})`,
      );
      check(
        info.introOpacity === "1",
        `the opening typography is visible (${info.introOpacity})`,
      );
      check(
        Math.abs(info.runwayHeight - info.viewportHeight * RUNWAY_RATIO) <= 4,
        `the scroll runway is 1.5 viewports tall (${info.runwayHeight} vs ${info.viewportHeight * RUNWAY_RATIO})`,
      );
    } else {
      check(info.videos === 0, "no video element without approved footage");
      check(
        info.filmControls === 0,
        "no dead playback control without approved footage",
      );
      check(
        info.scrollMode === false,
        "no scroll runway without approved footage",
      );
      check(info.instruction === null, "no film instruction without footage");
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

async function waitForGalleryImages(page) {
  await page
    .waitForFunction(
      () => {
        const images = [
          ...document.querySelectorAll("[data-about-gallery-frame] img"),
        ];
        return (
          images.length > 0 &&
          images.every((image) => image.complete && image.naturalWidth > 0)
        );
      },
      undefined,
      { timeout: 30000 },
    )
    .catch(() => {});
}

/* ----------------------------------------------------------------- gallery */

async function checkGallery(browser) {
  const { context, page, messages } = await open(browser);
  try {
    await scrollTo(page, "#beyond-the-ordinary");
    await waitForGalleryImages(page);
    await page.waitForTimeout(700);

    const state = await page.evaluate((expected) => {
      const section = document.querySelector("[data-about-gallery]");
      const field = document.querySelector("[data-about-gallery-field]");
      const fieldBox = field.getBoundingClientRect();

      const items = [...document.querySelectorAll("[data-about-gallery-item]")].map(
        (item, index) => {
          const project = expected[index];
          const link = item.querySelector("[data-about-gallery-link]");
          const frame = item.querySelector("[data-about-gallery-frame]");
          const image = frame.querySelector("img");
          const caption = item.querySelector("[data-about-gallery-caption]");
          const linkBox = link.getBoundingClientRect();

          const points = [
            ["center", 0.5, 0.5],
            ["top-left", 0.1, 0.1],
            ["bottom-right", 0.9, 0.9],
          ];

          const hits = points
            .map(([name, fx, fy]) => {
              const x = linkBox.left + linkBox.width * fx;
              const y = linkBox.top + linkBox.height * fy;
              if (x < 0 || y < 0 || x > innerWidth || y > innerHeight) {
                return { name, inViewport: false, owner: null };
              }
              const element = document.elementFromPoint(x, y);
              return {
                name,
                inViewport: true,
                owner:
                  element?.closest("[data-about-gallery-item]") === item &&
                  element !== null,
              };
            })
            .filter((hit) => hit.inViewport);

          return {
            slot: Number(item.getAttribute("data-slot")),
            name: item
              .querySelector("[data-about-gallery-name]")
              ?.textContent.trim(),
            category: item
              .querySelector("[data-about-gallery-category]")
              ?.textContent.trim(),
            href: link.getAttribute("href"),
            ariaLabel: link.getAttribute("aria-label"),
            links: item.querySelectorAll("a[href]").length,
            frameOverflow: getComputedStyle(frame).overflow,
            captionOpacity: getComputedStyle(caption).opacity,
            captionColor: getComputedStyle(caption).color,
            src: decodeURIComponent(image.getAttribute("src") || ""),
            attrWidth: Number(image.getAttribute("width")),
            attrHeight: Number(image.getAttribute("height")),
            naturalWidth: image.naturalWidth,
            naturalHeight: image.naturalHeight,
            renderedRatio:
              image.clientHeight > 0 ? image.clientWidth / image.clientHeight : 0,
            expectedRatio: project.width / project.height,
            linkWidth: Math.round(linkBox.width),
            linkHeight: Math.round(linkBox.height),
            hits,
          };
        },
      );

      const all = document.querySelector("[data-about-gallery-all]");
      const allBox = all.getBoundingClientRect();

      return {
        sectionHeight: Math.round(section.getBoundingClientRect().height),
        fieldWidth: Math.round(fieldBox.width),
        fieldHeight: Math.round(fieldBox.height),
        surface: section.getAttribute("data-header-surface"),
        allHref: all.getAttribute("href"),
        allHeight: Math.round(allBox.height),
        items,
      };
    }, GALLERY);

    record("gallery", state);

    check(state.surface === "inherit", "gallery declares the theme surface");
    check(
      state.sectionHeight >= 780 && state.sectionHeight <= 1200,
      `gallery section height is close to the target (${state.sectionHeight})`,
    );
    check(
      state.fieldWidth >= 1100 && state.fieldWidth <= 1280,
      `gallery content measure (${state.fieldWidth})`,
    );
    check(
      state.fieldHeight >= 480 && state.fieldHeight <= 700,
      `gallery composition height (${state.fieldHeight})`,
    );
    check(state.allHref === "/work", "gallery Work destination");
    check(state.allHeight >= 44, "Work destination keeps a 44px target");
    check(state.items.length === 5, "five canonical gallery panels");

    state.items.forEach((item, index) => {
      const project = GALLERY[index];
      check(
        item.slot === index + 1,
        `panel ${index + 1} keeps composition order (${item.slot})`,
      );
      check(item.name === project.name, `${project.name}: accessible name`);
      check(
        item.ariaLabel === `View ${project.name} project`,
        `${project.name}: link label`,
      );
      check(item.href === project.href, `${project.name}: canonical destination`);
      check(item.links === 1, `${project.name}: one semantic link`);
      check(
        item.src.includes(`/work/${project.slug}/cover.png`),
        `${project.name}: canonical artwork`,
      );
      check(
        item.attrWidth === project.width && item.attrHeight === project.height,
        `${project.name}: intrinsic dimensions (${item.attrWidth}x${item.attrHeight})`,
      );
      check(
        item.naturalWidth > 0 &&
          Math.abs(
            item.naturalWidth / item.naturalHeight - project.width / project.height,
          ) < 0.02,
        `${project.name}: loaded artwork keeps the native ratio`,
      );
      check(
        Math.abs(item.renderedRatio - item.expectedRatio) < 0.02,
        `${project.name}: rendered artwork is not stretched (${item.renderedRatio.toFixed(2)} vs ${item.expectedRatio.toFixed(2)})`,
      );
      check(
        item.frameOverflow === "hidden",
        `${project.name}: artwork sits inside an identifiable frame`,
      );
      check(
        item.captionOpacity === "1" && item.captionColor === "rgb(255, 255, 255)",
        `${project.name}: caption is visible without hover`,
      );
      check(
        item.hits.length >= 3 && item.hits.every((hit) => hit.owner),
        `${project.name}: every pointer point hits its own panel`,
      );
    });

    const errors = messages.filter(
      (message) => message.type === "error" || message.type === "pageerror",
    );
    check(errors.length === 0, `gallery has no console errors (${errors.length})`);
    if (errors.length) record("galleryConsoleErrors", errors);

    await page.screenshot({ path: path.join(OUT, "gallery-desktop-rest.png") });
  } finally {
    await context.close();
  }
}

async function checkGalleryInteraction(browser) {
  const { context, page, messages } = await open(browser);
  try {
    await scrollTo(page, "#beyond-the-ordinary");
    await waitForGalleryImages(page);
    await page.waitForTimeout(500);

    // Pointer tilt: fine-pointer desktop only.
    const link = page.locator(
      '[data-about-gallery-item][data-slot="3"] [data-about-gallery-link]',
    );
    const box = await link.boundingBox();
    let tilt = { supported: false };
    if (box) {
      await page.mouse.move(
        box.x + box.width * 0.2,
        box.y + box.height * 0.25,
      );
      await page.waitForTimeout(500);
      const during = await page.evaluate(() =>
        getComputedStyle(
          document.querySelector(
            '[data-about-gallery-item][data-slot="3"] [data-about-gallery-tilt]',
          ),
        ).transform,
      );
      await page.mouse.move(2, 2);
      await page.waitForTimeout(900);
      const after = await page.evaluate(() =>
        getComputedStyle(
          document.querySelector(
            '[data-about-gallery-item][data-slot="3"] [data-about-gallery-tilt]',
          ),
        ).transform,
      );
      tilt = {
        supported: during.includes("matrix3d") && during !== after,
        during,
        after,
        restored: /^matrix\(1, 0, 0, 1, 0, 0\)$/.test(after),
      };
    }
    record("galleryTilt", tilt);
    check(tilt.supported, "gallery pointer tilt responds on a fine pointer");
    check(tilt.restored, "gallery tilt restores when the pointer leaves");

    // Scroll drift: read the same wrappers after a scroll change.
    const galleryTop = await page.evaluate(
      () =>
        document.querySelector("#beyond-the-ordinary").getBoundingClientRect()
          .top + window.scrollY,
    );
    const readDrift = () =>
      page.evaluate(() =>
        [...document.querySelectorAll("[data-about-gallery-scroll]")].map(
          (element) => getComputedStyle(element).transform,
        ),
      );

    await page.evaluate((top) => window.scrollTo(0, top - 500), galleryTop);
    await page.waitForTimeout(500);
    const before = await readDrift();
    await page.evaluate((top) => window.scrollTo(0, top - 120), galleryTop);
    await page.waitForTimeout(500);
    const after = await readDrift();

    const translateOnly = (transform) =>
      /^matrix\(1, 0, 0, 1, 0, -?[\d.]+\)$/.test(transform);
    const changed = before.some((value, index) => value !== after[index]);
    const differential = new Set(after).size > 1;

    record("galleryDrift", { before, after });
    check(changed, "gallery scroll drift responds to scrolling");
    check(differential, "gallery panels move at different rates");
    check(
      before.every(translateOnly) && after.every(translateOnly),
      "scroll wrapper owns translation only",
    );

    // Keyboard: tab until every gallery link is reached.
    await page.evaluate(() => window.scrollTo(0, 0));
    await page.click("h1");
    const focus = { links: [], workLink: null, tabs: 0 };
    for (let index = 0; index < 70; index += 1) {
      await page.keyboard.press("Tab");
      focus.tabs = index + 1;
      const active = await page.evaluate(() => {
        const element = document.activeElement;
        if (!element) return null;
        const style = getComputedStyle(element);
        const rect = element.getBoundingClientRect();
        const center = document.elementFromPoint(
          rect.left + rect.width / 2,
          rect.top + rect.height / 2,
        );
        return {
          label:
            element.getAttribute("aria-label") ||
            element.textContent.trim().replace(/\s+/g, " "),
          isGalleryLink: element.hasAttribute("data-about-gallery-link"),
          isWorkLink: element.hasAttribute("data-about-gallery-all"),
          outlineWidth: style.outlineWidth,
          outlineStyle: style.outlineStyle,
          width: Math.round(rect.width),
          height: Math.round(rect.height),
          topmost:
            center === element ||
            element.contains(center) ||
            Boolean(center?.closest("[data-about-gallery-link]") === element),
        };
      });
      if (!active) continue;

      if (active.isGalleryLink && focus.links.length < 5) {
        focus.links.push(active);
        if (focus.links.length === 1) {
          await page.screenshot({
            path: path.join(OUT, "gallery-keyboard-focus.png"),
          });
        }
      }
      if (active.isWorkLink && !focus.workLink) focus.workLink = active;
      if (focus.links.length === 5 && focus.workLink) break;
    }

    record("galleryKeyboard", focus);
    check(
      focus.workLink !== null,
      "keyboard reaches the gallery Work destination",
    );
    if (focus.workLink) {
      check(
        focus.workLink.outlineWidth !== "0px" &&
          focus.workLink.outlineStyle !== "none",
        "Work destination shows a focus ring",
      );
      check(
        focus.workLink.height >= 44,
        "Work destination keeps a 44px keyboard target",
      );
    }
    check(focus.links.length === 5, "keyboard reaches all five projects");
    focus.links.forEach((active) => {
      check(
        active.outlineWidth !== "0px" && active.outlineStyle !== "none",
        `${active.label}: visible focus ring`,
      );
      check(active.topmost, `${active.label}: focus is not visually obscured`);
    });

    const errors = messages.filter(
      (message) => message.type === "error" || message.type === "pageerror",
    );
    check(
      errors.length === 0,
      `gallery interaction has no console errors (${errors.length})`,
    );
  } finally {
    await context.close();
  }
}

/* --------------------------------------------------------------- navigation */

async function checkNavigation(browser) {
  const { context, page, messages } = await open(browser);
  try {
    await scrollTo(page, "#beyond-the-ordinary");
    await waitForGalleryImages(page);
    await page.waitForTimeout(700);

    const before = await page.evaluate(() => ({
      path: window.location.pathname,
      scrollY: Math.round(window.scrollY),
    }));

    await page.click(
      '[data-about-gallery-item][data-slot="1"] [data-about-gallery-link]',
    );
    await page.waitForURL("**/work/right-sight", { timeout: 30000 });
    await page.waitForTimeout(1200);

    const destination = await page.evaluate(() => ({
      path: window.location.pathname,
      heading: document.querySelector("h1")?.textContent.trim(),
    }));

    await page.goBack({ waitUntil: "networkidle" });
    await page.waitForTimeout(1600);

    const after = await page.evaluate(() => ({
      path: window.location.pathname,
      scrollY: Math.round(window.scrollY),
      items: document.querySelectorAll("[data-about-gallery-item]").length,
      links: document.querySelectorAll("[data-about-gallery-link]").length,
      galleryTop: Math.round(
        document.querySelector("#beyond-the-ordinary")?.getBoundingClientRect()
          .top ?? -1,
      ),
    }));

    record("navigation", { before, destination, after });

    check(
      destination.path === "/work/right-sight",
      `gallery link opens the canonical case study (${destination.path})`,
    );
    check(
      Boolean(destination.heading && destination.heading.includes("Right Sight")),
      "case study destination renders its project",
    );
    check(after.path === "/about", "Back restores the About route");
    check(after.items === 5 && after.links === 5, "Back restores all gallery links");
    check(
      Math.abs(after.galleryTop) <= 2,
      `Back restores the gallery at the viewport top (${after.galleryTop})`,
    );
    check(
      after.scrollY > 100,
      `Back restores a scrolled About document (${after.scrollY})`,
    );

    const errors = messages.filter(
      (message) =>
        message.type === "error" ||
        message.type === "pageerror" ||
        /Invalid property scrollTrigger|Missing plugin/i.test(message.text),
    );
    check(
      errors.length === 0,
      `route navigation leaves no console or GSAP errors (${errors.length})`,
    );
    if (errors.length) record("navigationErrors", errors);
  } finally {
    await context.close();
  }
}

/* --------------------------------------------------------------- philosophy */

async function checkPhilosophy(browser) {
  const report = {};

  for (const scheme of ["light", "dark"]) {
    const { context, page, messages } = await open(browser, {
      colorScheme: scheme,
    });

    try {
      await page.evaluate(() => {
        const section = document.querySelector("#about-philosophy");
        window.scrollTo(
          0,
          section.getBoundingClientRect().top + window.scrollY,
        );
      });
      await page.waitForTimeout(1400);

      const state = await page.evaluate(() => {
        const section = document.querySelector("[data-about-philosophy]");
        const title = document.querySelector("[data-about-philosophy-title]");
        const support = document.querySelector("[data-about-philosophy-support]");
        const stop = document.querySelector("[data-about-philosophy-stop]");
        const header = document.querySelector("header");

        return {
          dark: document.documentElement.classList.contains("dark"),
          heading: title.textContent.trim().replace(/\s+/g, " "),
          h2: section.querySelectorAll("h2").length,
          words: [...document.querySelectorAll("[data-about-philosophy-word]")].length,
          wordOpacity: [
            ...document.querySelectorAll("[data-about-philosophy-word]"),
          ].map((word) => getComputedStyle(word).opacity),
          support: support.textContent.trim().replace(/\s+/g, " "),
          stop: stop.textContent,
          supportOpacity: getComputedStyle(support).opacity,
          sectionHeight: Math.round(section.getBoundingClientRect().height),
          background: getComputedStyle(section).backgroundImage,
          color: getComputedStyle(title).color,
          surface: header.getAttribute("data-surface"),
          navBackground: getComputedStyle(
            header.querySelector(".nav-shell"),
          ).backgroundColor,
          links: section.querySelectorAll("a[href], button").length,
        };
      });

      report[scheme] = state;

      check(
        state.heading === PHILOSOPHY_HEADING,
        `${scheme}: philosophy heading`,
      );
      check(state.h2 === 1, `${scheme}: one semantic philosophy h2`);
      check(state.words === 5, `${scheme}: five words rendered once each`);
      check(
        state.wordOpacity.every((opacity) => opacity === "1"),
        `${scheme}: philosophy words are revealed`,
      );
      check(
        state.support === PHILOSOPHY_SUPPORT && state.stop === ".",
        `${scheme}: supporting statement and coral punctuation`,
      );
      check(
        state.supportOpacity === "1",
        `${scheme}: supporting statement is visible`,
      );
      check(
        state.sectionHeight >= 450 && state.sectionHeight <= 850,
        `${scheme}: philosophy height is close to the target (${state.sectionHeight})`,
      );
      check(
        state.background.includes("linear-gradient"),
        `${scheme}: wine surface is rendered`,
      );
      check(state.color === "rgb(255, 255, 255)", `${scheme}: white philosophy type`);
      check(
        state.surface === "dark" && state.navBackground === "rgb(21, 14, 52)",
        `${scheme}: navbar switches to the dark surface over the wine`,
      );
      check(state.links === 0, `${scheme}: philosophy adds no CTA`);

      const errors = messages.filter(
        (message) => message.type === "error" || message.type === "pageerror",
      );
      check(
        errors.length === 0,
        `${scheme}: philosophy has no console errors (${errors.length})`,
      );

      await page.screenshot({
        path: path.join(OUT, `philosophy-desktop-${scheme}.png`),
      });
    } finally {
      await context.close();
    }
  }

  record("philosophy", report);

  // Header surface transitions across the whole route. A shorter viewport
  // lets the footer reach the header probe at maximum scroll; at 900px the
  // footer is shorter than the viewport and philosophy correctly remains
  // behind the navbar at the bottom of the page.
  const { context, page } = await open(browser, {
    viewport: { width: 1440, height: 760 },
  });
  try {
    const readSurface = async (selector) => {
      await page.evaluate((value) => {
        const element = document.querySelector(value);
        window.scrollTo(
          0,
          element.getBoundingClientRect().top + window.scrollY,
        );
      }, selector);
      await page.waitForTimeout(700);
      return page.evaluate(() => {
        const header = document.querySelector("header");
        return {
          surface: header.getAttribute("data-surface"),
          navBackground: getComputedStyle(
            header.querySelector(".nav-shell"),
          ).backgroundColor,
        };
      });
    };

    const gallery = await readSurface("#beyond-the-ordinary");
    const philosophy = await readSurface("#about-philosophy");
    const footer = await readSurface("[data-footer]");

    record("headerSurfaces", { gallery, philosophy, footer });
    check(gallery.surface === "inherit", "header inherits over the gallery");
    check(
      philosophy.surface === "dark",
      "header switches dark over the philosophy",
    );
    check(footer.surface === "inherit", "header inherits over the footer");
  } finally {
    await context.close();
  }
}

/* ------------------------------------------------------------- testimonials */

async function checkTestimonials(browser) {
  const { context, page } = await open(browser);
  try {
    const state = await page.evaluate(() => {
      const section = document.querySelector("[data-testimonials]");
      const philosophy = document.querySelector("[data-about-philosophy]");
      const footer = document.querySelector("[data-footer]");
      const philosophyBottom =
        philosophy.getBoundingClientRect().bottom + window.scrollY;
      const footerTop = footer.getBoundingClientRect().top + window.scrollY;

      return {
        sections: document.querySelectorAll("[data-testimonials]").length,
        fixture: section?.getAttribute("data-tt-fixture") ?? null,
        cards: document.querySelectorAll("[data-tt-card]").length,
        gap: Math.round(footerTop - philosophyBottom),
      };
    });

    record("testimonials", state);

    if (EXPECT_TESTIMONIAL_FIXTURE) {
      check(state.sections === 1, "fixture: testimonial section mounts");
      check(state.fixture === "true", "fixture: labelled development records");
      check(state.cards === 3, "fixture: three carousel cards");
      await page.evaluate(() =>
        document
          .querySelector("[data-testimonials]")
          ?.scrollIntoView({ block: "center" }),
      );
      await page.waitForTimeout(900);
      await page.screenshot({
        path: path.join(OUT, "testimonials-fixture-dev.png"),
      });
    } else {
      check(
        state.sections === 0,
        "production publishes no testimonial section",
      );
      check(state.cards === 0, "production publishes no testimonial cards");
      check(
        Math.abs(state.gap) <= 4,
        `production leaves no reserved testimonial gap (${state.gap}px)`,
      );
    }
  } finally {
    await context.close();
  }
}

async function checkAnchor(browser) {
  const { context, page } = await open(browser);
  try {
    await page.evaluate(() => {
      document.querySelector("[data-about-cue]")?.click();
    });
    await page
      .waitForFunction(
        () => {
          const story = document.querySelector("#inside-our-imagination");
          const top = story ? story.getBoundingClientRect().top : -1;
          return top >= -2 && top <= 200;
        },
        undefined,
        { timeout: 8000 },
      )
      .catch(() => {});
    await page.waitForTimeout(500);

    const anchor = await page.evaluate(() => {
      const story = document.querySelector("#inside-our-imagination");
      const runway = document.querySelector("[data-about-hero-runway]");
      const box = story.getBoundingClientRect();
      return {
        hash: window.location.hash,
        top: Math.round(box.top),
        scrollY: Math.round(window.scrollY),
        margin: parseFloat(getComputedStyle(story).scrollMarginTop),
        runwayHeight: Math.round(
          runway?.getBoundingClientRect().height ?? 0,
        ),
        viewport: window.innerHeight,
        scrollMode:
          runway?.hasAttribute("data-about-hero-scroll") ?? false,
      };
    });

    record("anchor", anchor);
    check(anchor.hash === "#inside-our-imagination", "cue sets the story hash");
    check(anchor.scrollY > 100, "cue moves the document");
    check(
      anchor.top >= 0 && anchor.top <= anchor.margin + 24,
      `story lands under the navbar (top ${anchor.top}, margin ${anchor.margin})`,
    );
    if (EXPECT_FILM && anchor.scrollMode) {
      check(
        anchor.scrollY >= anchor.runwayHeight - anchor.viewport - 2,
        `cue bypasses the complete hero corridor (${anchor.scrollY} vs ${anchor.runwayHeight - anchor.viewport})`,
      );
    }
  } finally {
    await context.close();
  }

  // A direct hash load must resolve against the grown runway, not the shorter
  // pre-hydration document, and must not fetch the media.
  const direct = await open(browser, {
    url: `${ABOUT}#inside-our-imagination`,
    settle: 1400,
  });
  try {
    const state = await direct.page.evaluate(() => {
      const story = document.querySelector("#inside-our-imagination");
      const runway = document.querySelector("[data-about-hero-runway]");
      const video = document.querySelector("[data-about-hero-video]");
      return {
        hash: window.location.hash,
        top: Math.round(story.getBoundingClientRect().top),
        margin: parseFloat(getComputedStyle(story).scrollMarginTop),
        scrollY: Math.round(window.scrollY),
        scrollMode:
          runway?.hasAttribute("data-about-hero-scroll") ?? false,
        mediaSrc: video?.getAttribute("src") || video?.currentSrc || "",
      };
    });
    record("directHash", { ...state, mediaRequests: direct.videoRequests.length });
    check(
      state.hash === "#inside-our-imagination",
      "direct hash keeps its target",
    );
    check(
      state.top >= 0 && state.top <= state.margin + 24,
      `direct hash lands under the navbar (top ${state.top}, margin ${state.margin})`,
    );
    check(
      state.mediaSrc === "",
      "direct hash outside the hero withholds the media source",
    );
    check(
      direct.videoRequests.length === 0,
      "direct hash outside the hero requests no media",
    );
  } finally {
    await direct.context.close();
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

  if (EXPECT_FILM) {
    check(
      lightState.media && lightState.media.width > 0,
      "light theme: the film frame has a box",
    );
    check(
      darkState.media && darkState.media.width > 0,
      "dark theme: the film frame has a box",
    );
    check(
      lightState.media?.width === darkState.media?.width &&
        lightState.media?.height === darkState.media?.height,
      "film frame keeps one geometry across themes",
    );
    check(
      lightState.media?.videoFilter !== darkState.media?.videoFilter,
      "light and dark apply different media treatments",
    );
    check(
      lightState.media?.vignette !== darkState.media?.vignette,
      "dark theme adds its own media vignette",
    );
  }
}

async function checkResponsive(browser) {
  const viewports = [
    { name: "desktop-1440", width: 1440, height: 900, scroll: true },
    { name: "laptop-1280", width: 1280, height: 800, scroll: true },
    { name: "laptop-1024-tall", width: 1024, height: 768, scroll: true },
    { name: "laptop-1024", width: 1024, height: 600, scroll: false },
    { name: "tablet-834", width: 834, height: 1194, scroll: false },
    { name: "mobile-390", width: 390, height: 844, scroll: false },
    { name: "mobile-320", width: 320, height: 720, scroll: false },
    { name: "landscape-844", width: 844, height: 390, scroll: false },
  ];

  const measurements = {};

  for (const viewport of viewports) {
    const { context, page, messages, videoRequests } = await open(browser, {
      viewport: { width: viewport.width, height: viewport.height },
    });

    try {
      if (EXPECT_FILM) await waitForFilmMode(page, viewport.scroll);

      const size = await overflow(page);
      const boxes = await geometry(page);
      const film = EXPECT_FILM ? await filmSnapshot(page) : null;

      measurements[viewport.name] = {
        ...size,
        ...boxes,
        film,
        mediaRequests: videoRequests.length,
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
      check(
        boxes.gallery &&
          boxes.gallery.height > 300 &&
          boxes.philosophy &&
          boxes.philosophy.height > 300,
        `${viewport.name}: gallery and philosophy render`,
      );
      check(
        boxes.galleryItems.length === 5 &&
          boxes.galleryItems.every((item) => item.width > 0 && item.height > 0),
        `${viewport.name}: five gallery panels have boxes`,
      );
      check(
        boxes.galleryItems.every((item) => {
          const project = GALLERY[Number(item.slot) - 1];
          return (
            project &&
            Math.abs(item.width / item.height - project.width / project.height) <
              0.03
          );
        }),
        `${viewport.name}: gallery keeps every native artwork ratio`,
      );
      check(
        boxes.gallery && boxes.gallery.right <= viewport.width + 1,
        `${viewport.name}: gallery stays inside the viewport`,
      );

      if (EXPECT_FILM && film) {
        const frame = boxes.mediaFrame;
        check(Boolean(frame), `${viewport.name}: film frame renders`);
        if (frame) {
          check(
            Math.abs(frame.width / frame.height - 16 / 9) < 0.025,
            `${viewport.name}: film frame keeps the 16:9 master ratio`,
          );
          check(
            frame.left >= -1 && frame.right <= viewport.width + 1,
            `${viewport.name}: film frame stays inside the viewport`,
          );
          check(
            Math.abs(frame.left - (viewport.width - frame.right)) <= 2,
            `${viewport.name}: film frame is horizontally centred`,
          );
          check(
            boxes.plate === null,
            `${viewport.name}: optical plate is absent when the film exists`,
          );
          if (viewport.scroll) {
            check(
              Math.abs(frame.width - viewport.width) <= 2,
              `${viewport.name}: the cinematic plane spans the full viewport (${frame.width})`,
            );
            check(
              film.stageOpacity === "0" && film.introOpacity === "1",
              `${viewport.name}: the opening stays typographic (${film.stageOpacity}/${film.introOpacity})`,
            );
          } else {
            check(
              boxes.title && boxes.title.top >= frame.bottom - 2,
              `${viewport.name}: headline starts below the static still`,
            );
          }
        }

        check(
          film.scrollMode === viewport.scroll,
          `${viewport.name}: scroll mode is ${viewport.scroll ? "active" : "withheld"} (${film.scrollMode})`,
        );
        check(
          film.instruction === (viewport.scroll ? FILM_INSTRUCTION : null),
          `${viewport.name}: instruction matches the mode (${film.instruction})`,
        );
        check(
          film.instructionDisplay === (viewport.scroll ? "flex" : "none"),
          `${viewport.name}: instruction display matches the mode (${film.instructionDisplay})`,
        );
        check(
          film.controls === 0,
          `${viewport.name}: no time-based playback control`,
        );
        check(
          film.captions === 0,
          `${viewport.name}: no film caption competes with the hero`,
        );
        check(
          film.progressRail === 0,
          `${viewport.name}: no local progress rail duplicates the global line`,
        );
        check(
          film.cueVisible === false,
          `${viewport.name}: the bypass anchor is visually hidden at rest`,
        );
        check(
          film.cueHref === "#inside-our-imagination",
          `${viewport.name}: the bypass anchor keeps its destination`,
        );

        if (viewport.scroll) {
          check(
            Math.abs(film.runway.height - viewport.height * RUNWAY_RATIO) <= 4,
            `${viewport.name}: the runway is 1.5 viewports tall (${film.runway.height})`,
          );
          check(
            await waitForFilmReady(page),
            `${viewport.name}: the frame source becomes ready`,
          );
          const ready = await filmSnapshot(page);
          check(
            Boolean(ready.video?.currentSrc),
            `${viewport.name}: the source is assigned at the top of the page`,
          );
          check(
            ready.video?.paused === true,
            `${viewport.name}: the frame source never plays`,
          );
          check(
            videoRequests.length === 1,
            `${viewport.name}: exactly one media request (${videoRequests.length})`,
          );
          check(
            ready.poster === OPENING_POSTER,
            `${viewport.name}: the scroll source starts from the frame-zero poster`,
          );
          if (EXPECT_REAL_FILM) {
            check(
              ready.video?.width === 1920 && ready.video?.height === 1080,
              `${viewport.name}: the master decodes at 1920x1080`,
            );
            check(
              ready.video?.presented === "0",
              `${viewport.name}: the opening frame is presented at scroll 0`,
            );
          }
          if (EXPECT_SCRUB) {
            check(
              SCRUB_SOURCE_RE.test(
                ready.video?.currentSrc
                  ? new URL(ready.video.currentSrc).pathname
                  : "",
              ),
              `${viewport.name}: the seek derivative is the scroll source`,
            );
          }
        } else {
          check(
            Math.abs((film.runway?.height ?? 0) - (film.hero?.height ?? 0)) <= 2,
            `${viewport.name}: no runway is added in static mode`,
          );
          check(
            videoRequests.length === 0,
            `${viewport.name}: static mode requests no media (${videoRequests.length})`,
          );
          check(
            (film.video?.src ?? "") === "",
            `${viewport.name}: static mode assigns no source`,
          );
          check(
            film.poster ===
              (CONNECTED_PRESENT ? CONNECTED_POSTER : OPENING_POSTER),
            `${viewport.name}: static mode shows the connected still (${film.poster})`,
          );
          check(
            film.stageOpacity === "1",
            `${viewport.name}: the static still is visible (${film.stageOpacity})`,
          );
        }
      }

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
      if (viewport.name === "laptop-1024") {
        await page.screenshot({
          path: path.join(OUT, "hero-laptop-1024.png"),
        });
      }
      if (viewport.name === "laptop-1024-tall") {
        await page.screenshot({
          path: path.join(OUT, "hero-laptop-1024-tall.png"),
        });
      }
      if (viewport.name === "laptop-1280") {
        await page.screenshot({
          path: path.join(OUT, "hero-laptop-1280.png"),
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
    await page.waitForTimeout(700);

    const size = await overflow(page);
    const boxes = await geometry(page);
    const film = EXPECT_FILM ? await filmSnapshot(page) : null;
    const chrome = await page.evaluate(() => {
      const header = document.querySelector("header")?.getBoundingClientRect();
      const eyebrow = document
        .querySelector("[data-about-hero-eyebrow]")
        ?.getBoundingClientRect();
      return {
        headerBottom: header ? Math.round(header.bottom) : null,
        eyebrowTop: eyebrow ? Math.round(eyebrow.top) : null,
      };
    });
    record("enlargedText", { ...size, ...boxes, ...chrome });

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
    check(
      chrome.eyebrowTop !== null &&
        chrome.headerBottom !== null &&
        chrome.eyebrowTop >= chrome.headerBottom + 1,
      `enlarged text: eyebrow clears the taller navbar (${chrome.eyebrowTop} vs ${chrome.headerBottom})`,
    );
    if (EXPECT_FILM && boxes.mediaFrame) {
      check(
        Math.abs(boxes.mediaFrame.width / boxes.mediaFrame.height - 16 / 9) <
          0.025,
        "enlarged text: film keeps its native ratio",
      );

      // Enlarged type is only a reason to leave the sticky stage when the
      // measured hero no longer fits it. At 1440 it still fits, so the scroll
      // experience remains valid; the check is on the measured outcome rather
      // than on the font size alone.
      const contentFits = await page.evaluate(() => {
        const section = document.querySelector("[data-about-hero]");
        return section
          ? section.scrollHeight <= window.innerHeight + 1
          : false;
      });
      record("enlargedTextFit", {
        contentFits,
        scrollMode: film?.scrollMode,
        stageOpacity: film?.stageOpacity,
        introOpacity: film?.introOpacity,
        sectionHeight: film?.hero?.height,
      });
      if (contentFits) {
        check(
          film?.scrollMode === true,
          "enlarged text: a fitting hero keeps the scroll experience",
        );
        check(
          film?.stageOpacity === "0" && film?.introOpacity === "1",
          "enlarged text: the fitting hero keeps the clean text-only opening",
        );
        check(
          Math.abs(
            (film?.runway?.height ?? 0) -
              (film?.viewport ?? 900) * RUNWAY_RATIO,
          ) <= 4,
          "enlarged text: the fitting hero keeps its 1.5-viewport runway",
        );
        check(
          film?.instruction === FILM_INSTRUCTION,
          "enlarged text: the scroll instruction remains",
        );
      } else {
        check(
          film?.scrollMode === false,
          "enlarged text: a hero that no longer fits returns to natural flow",
        );
        check(
          boxes.title.top >= boxes.mediaFrame.bottom - 2,
          "enlarged text: the static headline clears the film",
        );
        check(
          Math.abs((film?.runway?.height ?? 0) - (film?.hero?.height ?? 0)) <= 2,
          "enlarged text: no scroll runway is added when static",
        );
        check(
          film?.instruction === null,
          "enlarged text: no scroll instruction is claimed when static",
        );
        check(
          film?.poster ===
            (CONNECTED_PRESENT ? CONNECTED_POSTER : OPENING_POSTER),
          `enlarged text: the connected still is shown (${film?.poster})`,
        );
      }
    }
    check(
      boxes.galleryItems.length === 5 &&
        boxes.galleryItems.every((item) => {
          const project = GALLERY[Number(item.slot) - 1];
          return (
            project &&
            Math.abs(item.width / item.height - project.width / project.height) <
              0.03
          );
        }),
      "enlarged text: gallery keeps every native artwork ratio",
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
    if (EXPECT_FILM) await waitForFilmMode(page, false);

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
        scrollMode:
          document
            .querySelector("[data-about-hero-runway]")
            ?.hasAttribute("data-about-hero-scroll") ?? false,
        instruction:
          document
            .querySelector("[data-about-film-instruction]")
            ?.textContent.trim() ?? null,
      };
    });

    record("reducedMotion", state);
    check(state.intro === "1", "reduced motion: story is final, not staged");
    check(state.practice === "1", "reduced motion: practice rows are visible");
    check(state.eyebrow === "1", "reduced motion: hero eyebrow is visible");
    check(state.titleLine === "1", "reduced motion: hero title is visible");
    check(videoRequests.length === 0, "reduced motion: no media request");

    if (EXPECT_FILM) {
      const film = await page.evaluate(() => {
        const el = document.querySelector("[data-about-hero-video]");
        const poster = document.querySelector("[data-about-hero-poster]");
        const runway = document.querySelector("[data-about-hero-runway]");
        const hero = document.querySelector("[data-about-hero]");
        const stage = document.querySelector("[data-about-hero-stage]");
        return {
          videos: document.querySelectorAll("video").length,
          src: el?.getAttribute("src") || el?.currentSrc || "",
          paused: el?.paused,
          posterOpacity: poster ? getComputedStyle(poster).opacity : null,
          poster: poster?.querySelector("img")?.getAttribute("src") ?? null,
          stageOpacity: stage ? getComputedStyle(stage).opacity : null,
          scrollMode: runway?.hasAttribute("data-about-hero-scroll") ?? false,
          runwayHeight: Math.round(
            runway?.getBoundingClientRect().height ?? 0,
          ),
          heroHeight: Math.round(hero?.getBoundingClientRect().height ?? 0),
          instruction: (() => {
            const el = document.querySelector("[data-about-film-instruction]");
            return el && getComputedStyle(el).display !== "none"
              ? el.textContent.trim()
              : null;
          })(),
        };
      });
      record("reducedMotionFilm", film);
      check(film.videos === 1, "reduced motion: the film element exists");
      check(
        film.src === "",
        "reduced motion: no automatic media source",
      );
      check(film.paused === true, "reduced motion: the film never plays");
      check(film.posterOpacity === "1", "reduced motion: the still is visible");
      check(film.stageOpacity === "1", "reduced motion: the media plane is visible");
      check(film.scrollMode === false, "reduced motion: no sticky runway");
      check(
        Math.abs(film.runwayHeight - film.heroHeight) <= 2,
        "reduced motion: the hero stays in natural flow",
      );
      check(
        film.instruction === null,
        "reduced motion: no scroll instruction is claimed",
      );
      check(
        film.poster === (CONNECTED_PRESENT ? CONNECTED_POSTER : OPENING_POSTER),
        `reduced motion: the connected still is shown (${film.poster})`,
      );
    }

    await page.evaluate(() => {
      document.querySelector("#beyond-the-ordinary")?.scrollIntoView();
    });
    await waitForGalleryImages(page);
    await page.waitForTimeout(900);

    const galleryState = await page.evaluate(() => ({
      items: document.querySelectorAll("[data-about-gallery-item]").length,
      links: document.querySelectorAll("[data-about-gallery-link]").length,
      drift: [...document.querySelectorAll("[data-about-gallery-scroll]")].map(
        (element) => getComputedStyle(element).transform,
      ),
      tilt: [...document.querySelectorAll("[data-about-gallery-tilt]")].map(
        (element) => getComputedStyle(element).transform,
      ),
      opacity: [
        ...document.querySelectorAll("[data-about-gallery-item]"),
      ].map((element) => getComputedStyle(element).opacity),
    }));

    record("reducedMotionGallery", galleryState);
    check(galleryState.items === 5, "reduced motion: five static panels");
    check(galleryState.links === 5, "reduced motion: all five links");
    check(
      galleryState.drift.every(
        (transform) => transform === "matrix(1, 0, 0, 1, 0, 0)",
      ),
      "reduced motion: no gallery scroll drift",
    );
    check(
      galleryState.tilt.every(
        (transform) => transform === "matrix(1, 0, 0, 1, 0, 0)",
      ),
      "reduced motion: no pointer tilt transform",
    );
    check(
      galleryState.opacity.every((opacity) => opacity === "1"),
      "reduced motion: gallery panels are visible",
    );

    await page.evaluate(() => {
      document.querySelector("#about-philosophy")?.scrollIntoView();
    });
    await page.waitForTimeout(800);

    const philosophyState = await page.evaluate(() => ({
      words: [...document.querySelectorAll("[data-about-philosophy-word]")].map(
        (element) => getComputedStyle(element).opacity,
      ),
      support: getComputedStyle(
        document.querySelector("[data-about-philosophy-support]"),
      ).opacity,
      heading: document
        .querySelector("[data-about-philosophy-title]")
        ?.textContent.trim()
        .replace(/\s+/g, " "),
    }));

    record("reducedMotionPhilosophy", philosophyState);
    check(
      philosophyState.words.every((opacity) => opacity === "1"),
      "reduced motion: philosophy words are final",
    );
    check(
      philosophyState.support === "1",
      "reduced motion: supporting statement is final",
    );
    check(
      philosophyState.heading === PHILOSOPHY_HEADING,
      "reduced motion: complete statement remains",
    );

    await page.evaluate(() => {
      document.querySelector("#beyond-the-ordinary")?.scrollIntoView();
    });
    await waitForGalleryImages(page);
    await page.waitForTimeout(500);
    await page.screenshot({
      path: path.join(OUT, "gallery-reduced-motion.png"),
    });

    await page.evaluate(() => {
      document.querySelector("#about-philosophy")?.scrollIntoView();
    });
    await page.waitForTimeout(400);
    await page.screenshot({
      path: path.join(OUT, "philosophy-reduced-motion.png"),
    });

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
      gallery: document.querySelectorAll("[data-about-gallery-item]").length,
      galleryLinks: document.querySelectorAll("[data-about-gallery-link]").length,
      galleryOpacity: [
        ...document.querySelectorAll("[data-about-gallery-item]"),
      ].map((element) => getComputedStyle(element).opacity),
      galleryAll: document
        .querySelector("[data-about-gallery-all]")
        ?.getAttribute("href"),
      philosophyHeading: document
        .querySelector("[data-about-philosophy-title]")
        ?.textContent.trim()
        .replace(/\s+/g, " "),
      philosophyWords: document.querySelectorAll(
        "[data-about-philosophy-word]",
      ).length,
      philosophyOpacity: [
        ...document.querySelectorAll("[data-about-philosophy-word]"),
      ].map((element) => getComputedStyle(element).opacity),
      testimonials: document.querySelectorAll("[data-testimonials]").length,
      videos: document.querySelectorAll("video").length,
      controls: document.querySelectorAll("[data-about-film-control]").length,
      videoSrc:
        document
          .querySelector("[data-about-hero-video]")
          ?.getAttribute("src") ?? null,
      scrollMode:
        document
          .querySelector("[data-about-hero-runway]")
          ?.hasAttribute("data-about-hero-scroll") ?? false,
      runwayHeight: Math.round(
        document
          .querySelector("[data-about-hero-runway]")
          ?.getBoundingClientRect().height ?? 0,
      ),
      heroHeight: Math.round(
        document
          .querySelector("[data-about-hero]")
          ?.getBoundingClientRect().height ?? 0,
      ),
      instruction: (() => {
        const el = document.querySelector("[data-about-film-instruction]");
        return el && getComputedStyle(el).display !== "none"
          ? el.textContent.trim()
          : null;
      })(),
      scrollHeight: document.documentElement.scrollHeight,
      stageOpacity: (() => {
        const stage = document.querySelector("[data-about-hero-stage]");
        return stage ? getComputedStyle(stage).opacity : null;
      })(),
      poster: (() => {
        const image = document.querySelector(
          "[data-about-hero-poster-fallback] img",
        );
        if (!image) return null;
        return {
          src: image.getAttribute("src"),
          width: image.naturalWidth,
          height: image.naturalHeight,
          display: getComputedStyle(
            document.querySelector("[data-about-hero-poster-fallback]"),
          ).display,
        };
      })(),
      openingPosterDisplay: (() => {
        const poster = document.querySelector("[data-about-hero-poster]");
        return poster ? getComputedStyle(poster).display : null;
      })(),
      frame: (() => {
        const frame = document.querySelector("[data-about-hero-media-frame]");
        if (!frame) return null;
        const box = frame.getBoundingClientRect();
        return { width: Math.round(box.width), height: Math.round(box.height) };
      })(),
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
    check(info.gallery === 5, "no-JS: five gallery projects");
    check(info.galleryLinks === 5, "no-JS: every project remains a link");
    check(
      info.galleryOpacity.every((opacity) => opacity === "1"),
      "no-JS: gallery is complete and visible",
    );
    check(info.galleryAll === "/work", "no-JS: Work destination remains");
    check(
      info.philosophyHeading === PHILOSOPHY_HEADING,
      "no-JS: complete philosophy statement",
    );
    check(info.philosophyWords === 5, "no-JS: philosophy words rendered");
    check(
      info.philosophyOpacity.every((opacity) => opacity === "1"),
      "no-JS: philosophy words are visible",
    );
    if (!EXPECT_TESTIMONIAL_FIXTURE) {
      check(info.testimonials === 0, "no-JS: no unapproved testimonials");
    }
    check(
      info.videos === (EXPECT_FILM ? 1 : 0),
      EXPECT_FILM
        ? "no-JS: the film poster layer renders with no source"
        : "no-JS: no video element without footage",
    );
    if (EXPECT_FILM) {
      check(
        info.stageOpacity === "1",
        "no-JS: the static media plane is visible",
      );
      check(
        info.openingPosterDisplay === "none",
        "no-JS: the frame-zero poster is withheld",
      );
      check(
        info.poster?.src === CONNECTED_POSTER,
        "no-JS: the connected still is the visible hero layer",
      );
      check(
        info.poster?.width === 1920 && info.poster?.height === 1080,
        "no-JS: the connected still keeps the 1920x1080 master frame",
      );
      check(
        info.poster?.display === "block",
        "no-JS: the connected still fallback is displayed",
      );
      check(
        info.frame &&
          Math.abs(info.frame.width / info.frame.height - 16 / 9) < 0.025,
        "no-JS: poster frame keeps the 16:9 ratio",
      );
      check(
        info.scrollMode === false,
        "no-JS: no scroll runway is added",
      );
      check(
        Math.abs(info.runwayHeight - info.heroHeight) <= 2,
        `no-JS: the hero stays in natural flow (${info.runwayHeight} vs ${info.heroHeight})`,
      );
      check(
        info.instruction === null,
        "no-JS: no scroll instruction is claimed",
      );
      check(
        info.videoSrc === null,
        "no-JS: no media source is assigned",
      );
    }
    check(info.controls === 0, "no-JS: no dead playback control");
    check(
      info.cue === "#inside-our-imagination",
      "no-JS: scroll cue still links to the story",
    );
    check(info.storyOpacity === "1", "no-JS: story is visible without motion");

    // The anchor must work natively, without the scroll enhancement. It is
    // visually hidden until focused, so activate it programmatically rather
    // than requiring pointer visibility.
    await page.evaluate(() => {
      document.querySelector("[data-about-cue]")?.click();
    });
    await page.waitForTimeout(350);
    const anchored = await page.evaluate(() => {
      const story = document.querySelector("#inside-our-imagination");
      const box = story.getBoundingClientRect();
      return {
        top: Math.round(box.top),
        scrollY: Math.round(window.scrollY),
        margin: parseFloat(getComputedStyle(story).scrollMarginTop),
      };
    });
    record("noJsAnchor", anchored);
    check(anchored.scrollY > 100, "no-JS: the cue moves the document");
    check(
      anchored.top >= 0 && anchored.top <= anchored.margin + 24,
      `no-JS: the story lands under the navbar (top ${anchored.top}, margin ${anchored.margin})`,
    );

    await page.evaluate(() => window.scrollTo(0, 0));
    await page.waitForTimeout(300);
    await page.screenshot({ path: path.join(OUT, "hero-no-js.png") });

    await page.evaluate(() => {
      document.querySelector("#beyond-the-ordinary")?.scrollIntoView();
    });
    await waitForGalleryImages(page);
    await page.waitForTimeout(400);
    await page.screenshot({ path: path.join(OUT, "gallery-no-js.png") });

    await page.evaluate(() => {
      document.querySelector("#about-philosophy")?.scrollIntoView();
    });
    await page.waitForTimeout(200);
    await page.screenshot({ path: path.join(OUT, "philosophy-no-js.png") });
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
        galleryRequests: resources.filter((entry) =>
          /\/work\/[^/]+\/cover\.png|\/_next\/image\?url=%2Fwork%2F/.test(
            entry.name,
          ),
        ).length,
        film: (() => {
          const video = document.querySelector("[data-about-hero-video]");
          const entry = resources.find((resource) =>
            /\/about\/hero\/.+\.mp4/.test(resource.name),
          );
          if (!video && !entry) return null;
          return {
            src: entry?.name || video?.currentSrc || null,
            duration: Number.isFinite(video?.duration) ? video.duration : null,
            width: video?.videoWidth || null,
            height: video?.videoHeight || null,
            transferBytes: entry?.transferSize || 0,
            responseEnd: entry ? Math.round(entry.responseEnd) : null,
          };
        })(),
        height: document.documentElement.scrollHeight,
        heights: {
          gallery: Math.round(
            document
              .querySelector("[data-about-gallery]")
              .getBoundingClientRect().height,
          ),
          galleryField: Math.round(
            document
              .querySelector("[data-about-gallery-field]")
              .getBoundingClientRect().height,
          ),
          philosophy: Math.round(
            document
              .querySelector("[data-about-philosophy]")
              .getBoundingClientRect().height,
          ),
        },
      };
    });

    const started = Date.now();
    await page.evaluate(() => {
      document.querySelector("[data-about-cue]")?.click();
    });
    await page.waitForFunction(() => window.scrollY > 100, undefined, {
      timeout: 5000,
    });
    const cueScrollMs = Date.now() - started;

    // Let the smooth cue settle at the story before requesting the next band.
    // A scrollIntoView fired mid-animation is consumed by the running tween.
    await page
      .waitForFunction(
        () => {
          const story = document.querySelector("#inside-our-imagination");
          const top = story ? story.getBoundingClientRect().top : -1;
          return top >= -2 && top <= 200;
        },
        undefined,
        { timeout: 8000 },
      )
      .catch(() => {});
    const cueSettleMs = Date.now() - started;
    await page.waitForTimeout(600);

    await page.evaluate(() => {
      document.querySelector("#beyond-the-ordinary")?.scrollIntoView();
    });
    await waitForGalleryImages(page);
    await page.waitForTimeout(500);
    const gallery = await page.evaluate(() => ({
      images: document.querySelectorAll("[data-about-gallery-frame] img").length,
      loaded: [
        ...document.querySelectorAll("[data-about-gallery-frame] img"),
      ].filter((image) => image.complete && image.naturalWidth > 0).length,
      requests: performance
        .getEntriesByType("resource")
        .filter((entry) =>
          /\/work\/[^/]+\/cover\.png|\/_next\/image\?url=%2Fwork%2F/.test(
            entry.name,
          ),
        ).length,
    }));

    // A scripted 90-frame scroll through the gallery while the page's own GSAP
    // ticker and Lenis are live. This measures presented frame intervals on
    // this machine; it is not a GPU trace or a field metric.
    const frameIntervals = await page.evaluate(
      () =>
        new Promise((resolve) => {
          const deltas = [];
          let last = performance.now();
          let count = 0;
          const step = (now) => {
            deltas.push(now - last);
            last = now;
            window.scrollBy(0, 8);
            count += 1;
            if (count < 90) {
              requestAnimationFrame(step);
            } else {
              const sorted = deltas.slice(1).sort((a, b) => a - b);
              const pick = (fraction) =>
                sorted.length
                  ? Number(
                      sorted[
                        Math.min(
                          sorted.length - 1,
                          Math.floor(sorted.length * fraction),
                        )
                      ].toFixed(1),
                    )
                  : 0;
              resolve({
                samples: sorted.length,
                p50: pick(0.5),
                p95: pick(0.95),
                max: sorted.length
                  ? Number(sorted[sorted.length - 1].toFixed(1))
                  : 0,
                over50ms: sorted.filter((value) => value > 50).length,
              });
            }
          };
          requestAnimationFrame(step);
        }),
    );

    if (EXPECT_REAL_FILM && data.film) {
      check(
        data.film.width === 1920 && data.film.height === 1080,
        `performance: delivered master is 1920x1080 (${data.film.width}x${data.film.height})`,
      );
      check(
        Number.isFinite(data.film.duration) &&
          Math.abs(data.film.duration - 3) < 0.1,
        `performance: delivered master is three seconds (${data.film.duration})`,
      );
      check(
        data.film.transferBytes > 0,
        "performance: the delivered master transferred over the network",
      );
      if (EXPECT_SCRUB) {
        check(
          SCRUB_SOURCE_RE.test(
            data.film.src ? new URL(data.film.src).pathname : "",
          ),
          "performance: the seek derivative is the transferred source",
        );
      }
    }

    record("performance", {
      ...data,
      cueScrollMs,
      cueSettleMs,
      gallery,
      frameIntervals,
      baselineHeight: BASELINE_HEIGHT,
      heightDelta: data.height - BASELINE_HEIGHT,
      viewport: "1440x900",
      // One section-local hero trigger plus the four pre-existing scroll
      // systems recorded by DEL-ABOUT-B.
      scrollTriggers: 6,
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

    // Gallery resting and pointer-tilt states.
    await scrollTo(page, "#beyond-the-ordinary");
    await waitForGalleryImages(page);
    await page.waitForTimeout(900);
    await page.screenshot({ path: path.join(OUT, "gallery-1440.png") });

    const galleryLink = page.locator(
      '[data-about-gallery-item][data-slot="2"] [data-about-gallery-link]',
    );
    const galleryBox = await galleryLink.boundingBox();
    if (galleryBox) {
      await page.mouse.move(
        galleryBox.x + galleryBox.width * 0.2,
        galleryBox.y + galleryBox.height * 0.3,
      );
      await page.waitForTimeout(500);
      await page.screenshot({
        path: path.join(OUT, "gallery-hover-1440.png"),
      });
      await page.mouse.move(2, 2);
      await page.waitForTimeout(600);
    }

    // Philosophy with the navbar on its dark surface.
    await scrollTo(page, "#about-philosophy");
    await page.waitForTimeout(1000);
    await page.screenshot({ path: path.join(OUT, "philosophy-1440.png") });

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
      path: path.join(OUT, "about-final-overview-light.png"),
      fullPage: true,
    });

    record("overviewHeight", height);
  } finally {
    await context.close();
  }

  // Full-page dark overview.
  const dark = await open(browser, { colorScheme: "dark" });
  try {
    const height = await dark.page.evaluate(
      () => document.documentElement.scrollHeight,
    );
    for (let y = 0; y < height; y += 600) {
      await dark.page.evaluate((position) => window.scrollTo(0, position), y);
      await dark.page.waitForTimeout(100);
    }
    await dark.page.evaluate(() => window.scrollTo(0, 0));
    await dark.page.waitForTimeout(500);
    await dark.page.screenshot({
      path: path.join(OUT, "about-final-overview-dark.png"),
      fullPage: true,
    });
  } finally {
    await dark.context.close();
  }

  // Tablet and mobile gallery compositions.
  for (const viewport of [
    { width: 834, height: 1194, name: "gallery-tablet-834" },
    { width: 390, height: 844, name: "gallery-mobile-390" },
  ]) {
    const view = await open(browser, { viewport });
    try {
      await view.page.evaluate(() => {
        document.querySelector("#beyond-the-ordinary")?.scrollIntoView({
          block: "start",
        });
      });
      await waitForGalleryImages(view.page);
      await view.page.waitForTimeout(900);
      await view.page.screenshot({
        path: path.join(OUT, `${viewport.name}.png`),
      });
    } finally {
      await view.context.close();
    }
  }
}

/* --------------------------------------------------------------- film mode */

async function checkFilm(browser) {
  const { context, page, videoRequests } = await open(browser, {
    settle: 1600,
    initScript: () => {
      window.__aboutFilmEvents = { plays: 0, playing: 0, ended: 0 };
      const isHero = (event) =>
        event.target?.hasAttribute?.("data-about-hero-video") === true;
      document.addEventListener(
        "play",
        (event) => {
          if (isHero(event)) window.__aboutFilmEvents.plays += 1;
        },
        true,
      );
      document.addEventListener(
        "playing",
        (event) => {
          if (isHero(event)) window.__aboutFilmEvents.playing += 1;
        },
        true,
      );
      document.addEventListener(
        "ended",
        (event) => {
          if (isHero(event)) window.__aboutFilmEvents.ended += 1;
        },
        true,
      );
    },
  });

  const screenshot = (name) =>
    page.screenshot({ path: path.join(OUT, name), fullPage: false });

  try {
    check(
      (await page.locator("[data-about-hero-video]").count()) === 1,
      "film: exactly one video element",
    );
    check(
      (await page.locator("[data-about-hero-media-frame]").count()) === 1,
      "film: exactly one 16:9 media frame",
    );
    check(
      await waitForFilmMode(page, true),
      "film: the scroll experience activates at desktop size",
    );
    check(await waitForFilmReady(page), "film: the frame source becomes ready");

    const initial = await filmSnapshot(page);
    record("scrollInitial", initial);
    check(initial.scrollMode === true, "film: the runway is active");
    check(
      initial.sectionMode === "scroll",
      `film: the section records scroll mode (${initial.sectionMode})`,
    );
    check(
      Math.abs(initial.runway.height - initial.viewport * RUNWAY_RATIO) <= 4,
      `film: the runway is 1.5 viewports tall (${initial.runway.height})`,
    );
    check(initial.controls === 0, "film: no time-based playback control");
    check(
      initial.captions === 0,
      "film: no caption competes with the opening",
    );
    check(
      initial.progressRail === 0,
      "film: no local progress rail duplicates the global line",
    );
    check(
      initial.instruction === FILM_INSTRUCTION,
      `film: the scroll instruction is shown (${initial.instruction})`,
    );
    check(
      initial.instructionDisplay === "flex",
      "film: the scroll instruction is visible in scroll mode",
    );
    check(
      initial.stageOpacity === "0",
      `film: the media plane is concealed at progress zero (${initial.stageOpacity})`,
    );
    check(
      initial.introOpacity === "1",
      `film: the opening typography is visible (${initial.introOpacity})`,
    );
    check(
      initial.mediaOpen === false,
      "film: the reveal mask is closed at progress zero",
    );
    check(
      initial.cueVisible === false,
      "film: the bypass anchor is visually hidden at rest",
    );
    check(
      initial.cueHref === "#inside-our-imagination",
      "film: the bypass anchor keeps the story destination",
    );
    check(
      Boolean(initial.video?.currentSrc),
      "film: the source is assigned at the top of the page",
    );
    if (EXPECT_SCRUB) {
      check(
        SCRUB_SOURCE_RE.test(
          initial.video?.currentSrc
            ? new URL(initial.video.currentSrc).pathname
            : "",
        ),
        `film: the seek derivative is the scroll source (${initial.video?.currentSrc})`,
      );
    } else {
      check(
        /\/about\/hero\/human-cat-desktop\.mp4$/.test(
          initial.video?.currentSrc
            ? new URL(initial.video.currentSrc).pathname
            : "",
        ),
        "film: the delivered master is the fallback scroll source",
      );
    }
    check(initial.video?.paused === true, "film: the frame source never plays");
    check(initial.video?.ended === false, "film: the frame source does not end");
    check(
      initial.video?.presented === "0",
      `film: the opening frame is presented at scroll 0 (${initial.video?.presented})`,
    );
    check(
      videoRequests.length === 1,
      `film: exactly one media request (${videoRequests.length})`,
    );
    check(
      initial.poster === OPENING_POSTER,
      `film: the first-frame poster is the scroll source (${initial.poster})`,
    );
    check(
      initial.frame &&
        Math.abs(initial.frame.width / initial.frame.height - 16 / 9) < 0.025,
      "film: the cinematic plane keeps the 16:9 master ratio",
    );
    check(
      initial.frame &&
        Math.abs(initial.frame.width - initial.viewportWidth) <= 2,
      `film: the cinematic plane spans the viewport (${initial.frame?.width})`,
    );
    check(
      initial.frame &&
        Math.abs(initial.frame.left) <= 2 &&
        Math.abs(initial.frame.right - initial.viewportWidth) <= 2,
      `film: the cinematic plane is full-bleed (${initial.frame?.left}-${initial.frame?.right})`,
    );
    if (EXPECT_REAL_FILM) {
      check(
        initial.video?.width === 1920 && initial.video?.height === 1080,
        `film: the master decodes at 1920x1080 (${initial.video?.width}x${initial.video?.height})`,
      );
      check(
        Number.isFinite(initial.video?.duration) &&
          Math.abs(initial.video.duration - 3) < 0.1,
        `film: the master runs three seconds (${initial.video?.duration})`,
      );
    }

    const events = await page.evaluate(() => window.__aboutFilmEvents);
    record("scrollEvents", events);
    check(events.plays === 0, "film: play() is never called");
    check(events.playing === 0, "film: no playback session starts");
    check(events.ended === 0, "film: no playback end fires");

    await screenshot("scroll-00-opening.png");

    // 1. The concealed plane and the opening type hold while the page is still.
    const frozenTime = initial.video?.time;
    await page.waitForTimeout(900);
    const held = await filmSnapshot(page);
    record("scrollHold", {
      before: frozenTime,
      after: held.video?.time,
      paused: held.video?.paused,
      stageOpacity: held.stageOpacity,
      introOpacity: held.introOpacity,
    });
    check(
      held.video?.time === frozenTime,
      `film: the frame does not advance while the scroll is still (${held.video?.time})`,
    );
    check(held.video?.paused === true, "film: holding keeps the media paused");
    check(
      held.stageOpacity === "0" && held.introOpacity === "1",
      "film: the opening stays text-only while the scroll is still",
    );

    // 2. Forward phases: emergence, full-width connection, final frame.
    const phases = [0.1, 0.25, 0.5, 0.75, 0.85, 1];
    const forward = [];
    for (const progress of phases) {
      await scrollToFilmProgress(page, progress);
      const expected = frameForProgress(progress);
      const reached = await waitForPresentedFrame(page, expected, 1);
      const snapshot = await filmSnapshot(page);
      const latency = snapshot.video?.lastSeekMs ?? null;
      forward.push({
        progress,
        expected,
        desired: snapshot.video?.desired,
        presented: snapshot.video?.presented,
        time: snapshot.video?.time,
        latency,
        paused: snapshot.video?.paused,
        stageOpacity: snapshot.stageOpacity,
        introOpacity: snapshot.introOpacity,
        mediaOpen: snapshot.mediaOpen,
        heroTop: snapshot.hero?.top,
        frame: snapshot.frame,
      });
      record(`scrollPhase${Math.round(progress * 100)}`, forward[forward.length - 1]);

      check(
        reached,
        `film: ${Math.round(progress * 100)}% reaches frame ${expected} (${snapshot.video?.presented})`,
      );
      check(
        Math.abs(Number(snapshot.video?.presented) - expected) <= 1,
        `film: ${Math.round(progress * 100)}% presents the target frame`,
      );
      check(
        snapshot.video?.paused === true,
        `film: ${Math.round(progress * 100)}% never starts playback`,
      );
      check(
        Number.isFinite(snapshot.video?.time) &&
          snapshot.video.time >= 0 &&
          snapshot.video.time <= snapshot.video.duration,
        `film: ${Math.round(progress * 100)}% stays inside the playable range`,
      );
      if (progress < 1) {
        check(
          Math.abs(snapshot.hero?.top ?? -1) <= 1,
          `film: ${Math.round(progress * 100)}% keeps the stage sticky`,
        );
      }
      if (progress >= REVEAL_END) {
        check(
          snapshot.stageOpacity === "1",
          `film: ${Math.round(progress * 100)}% shows the full media plane`,
        );
        check(
          snapshot.mediaOpen === true,
          `film: ${Math.round(progress * 100)}% completes the edge reveal`,
        );
        check(
          snapshot.introOpacity === "0",
          `film: ${Math.round(progress * 100)}% clears the opening type from the gesture`,
        );
        check(
          snapshot.frame &&
            Math.abs(snapshot.frame.width - snapshot.viewportWidth) <= 2,
          `film: ${Math.round(progress * 100)}% keeps the full-width plane (${snapshot.frame?.width})`,
        );
      } else if (progress > 0.05) {
        check(
          Number(snapshot.introOpacity) > 0 &&
            Number(snapshot.introOpacity) < 1,
          `film: ${Math.round(progress * 100)}% is fading the opening type (${snapshot.introOpacity})`,
        );
        check(
          snapshot.mediaOpen === false,
          `film: ${Math.round(progress * 100)}% is still opening the edge reveal`,
        );
      }
      if (progress >= FRAME_END) {
        check(
          snapshot.video?.presented === String(frameForProgress(1)),
          `film: ${Math.round(progress * 100)}% presents the final decoded frame`,
        );
      }
      await screenshot(
        `scroll-${String(Math.round(progress * 100)).padStart(2, "0")}.png`,
      );
    }
    record("scrollForward", forward);

    // 3. The final frame is held at the end of the travel, before release.
    const final = await filmSnapshot(page);
    check(
      final.video?.presented === String(frameForProgress(1)),
      `film: the final frame is held before release (${final.video?.presented})`,
    );
    check(
      Math.abs(final.hero?.top ?? -1) <= 1,
      "film: the final frame is still sticky before release",
    );

    // 4. Release into the story.
    await page.evaluate(() => {
      const runway = document.querySelector("[data-about-hero-runway]");
      if (!runway) return;
      const top = runway.getBoundingClientRect().top + window.scrollY;
      const end = top + runway.getBoundingClientRect().height - window.innerHeight;
      window.scrollTo(0, end + 400);
    });
    await page.waitForTimeout(1000);
    const released = await filmSnapshot(page);
    const storyTop = await page.evaluate(() => {
      const story = document.querySelector("#inside-our-imagination");
      return story ? Math.round(story.getBoundingClientRect().top) : null;
    });
    record("scrollRelease", {
      ...released,
      storyTop,
    });
    check(
      (released.hero?.top ?? 0) < 0,
      `film: the sticky composition releases (${released.hero?.top})`,
    );
    check(
      storyTop !== null && storyTop < released.viewport,
      `film: the story follows the release (${storyTop})`,
    );
    check(
      released.video?.presented === String(frameForProgress(1)),
      "film: the final frame remains presented after release",
    );
    await screenshot("release-into-story.png");

    // 5. Reverse sweep from inside the story back to the clean opening.
    const reverse = [];
    let previousFrame = frameForProgress(1);
    for (const progress of [0.75, 0.5, 0.25, 0.1, 0]) {
      await scrollToFilmProgress(page, progress);
      const expected = frameForProgress(progress);
      const reached = await waitForPresentedFrame(page, expected, 1);
      const snapshot = await filmSnapshot(page);
      const presented = Number(snapshot.video?.presented);
      reverse.push({
        progress,
        expected,
        presented: snapshot.video?.presented,
        time: snapshot.video?.time,
        paused: snapshot.video?.paused,
        stageOpacity: snapshot.stageOpacity,
        introOpacity: snapshot.introOpacity,
        mediaOpen: snapshot.mediaOpen,
      });
      record(`scrollReverse${Math.round(progress * 100)}`, reverse[reverse.length - 1]);
      check(
        reached,
        `film: reverse to ${Math.round(progress * 100)}% presents frame ${expected} (${snapshot.video?.presented})`,
      );
      check(
        presented <= previousFrame + 1,
        `film: reverse to ${Math.round(progress * 100)}% only moves backwards`,
      );
      previousFrame = presented;
      if (progress === 0) {
        check(
          snapshot.stageOpacity === "0",
          `film: reverse to zero conceals the media plane (${snapshot.stageOpacity})`,
        );
        check(
          snapshot.introOpacity === "1",
          `film: reverse to zero restores the opening type (${snapshot.introOpacity})`,
        );
        check(
          snapshot.mediaOpen === false,
          "film: reverse to zero closes the edge reveal",
        );
      }
      await screenshot(
        `reverse-${String(Math.round(progress * 100)).padStart(2, "0")}.png`,
      );
    }
    record("scrollReverse", reverse);

    // 5b. Deep exit and return: the runway can leave the viewport entirely and
    // re-enter without the observer firing again at this exact position.
    await page.evaluate(() => {
      document.querySelector("#beyond-the-ordinary")?.scrollIntoView();
    });
    await page.waitForTimeout(900);
    const deepExit = await filmSnapshot(page);
    check(
      deepExit.hero?.bottom !== undefined && deepExit.hero.bottom < 0,
      "film: the hero can leave the viewport entirely",
    );
    await scrollToFilmProgress(page, 0.6);
    check(
      await waitForPresentedFrame(page, frameForProgress(0.6), 1),
      "film: returning from deep in the story reseeks to the corridor frame",
    );
    record("scrollDeepReturn", await filmSnapshot(page));
    await screenshot("scroll-deep-return.png");

    // 6. Rapid direction changes converge on the latest request.
    await scrollToFilmProgress(page, 0.95);
    await scrollToFilmProgress(page, 0.18);
    await scrollToFilmProgress(page, 0.64);
    const rapidTarget = frameForProgress(0.64);
    const converged = await waitForPresentedFrame(page, rapidTarget, 1);
    const rapid = await filmSnapshot(page);
    record("scrollRapid", {
      target: rapidTarget,
      desired: rapid.video?.desired,
      presented: rapid.video?.presented,
      time: rapid.video?.time,
      duration: rapid.video?.duration,
      paused: rapid.video?.paused,
      seeks: rapid.video?.seeks,
    });
    check(
      converged,
      `film: a rapid reversal converges on frame ${rapidTarget} (${rapid.video?.presented})`,
    );
    check(
      Math.abs(Number(rapid.video?.presented) - rapidTarget) <= 1,
      "film: the converged frame matches the latest scroll position",
    );
    check(
      Number.isFinite(rapid.video?.time) &&
        rapid.video.time >= 0 &&
        rapid.video.time <= rapid.video.duration,
      "film: a rapid reversal never seeks outside the playable range",
    );
    check(rapid.video?.paused === true, "film: rapid scrolling never plays");

    // 7. Hidden document suspension: the desired frame may change but the
    // presented frame must wait for visibility, then synchronise.
    await scrollToFilmProgress(page, 0.3);
    await waitForPresentedFrame(page, frameForProgress(0.3), 1);
    await page.evaluate(() => {
      Object.defineProperty(document, "hidden", {
        configurable: true,
        get: () => true,
      });
      document.dispatchEvent(new Event("visibilitychange"));
    });
    const hiddenStart = await filmSnapshot(page);
    await scrollToFilmProgress(page, 0.85);
    await page.waitForTimeout(700);
    const hiddenState = await filmSnapshot(page);
    record("scrollHidden", {
      before: hiddenStart.video?.presented,
      desired: hiddenState.video?.desired,
      presented: hiddenState.video?.presented,
    });
    check(
      hiddenState.video?.presented === hiddenStart.video?.presented,
      "film: a hidden document does not advance the presented frame",
    );
    await page.evaluate(() => {
      Object.defineProperty(document, "hidden", {
        configurable: true,
        get: () => false,
      });
      document.dispatchEvent(new Event("visibilitychange"));
    });
    const visibleTarget = frameForProgress(0.85);
    check(
      await waitForPresentedFrame(page, visibleTarget, 1),
      `film: visibility resynchronises to frame ${visibleTarget}`,
    );
    record("scrollVisible", await filmSnapshot(page));

    // 8. Poster-to-frame-zero continuity after returning to the opening.
    await scrollToFilmProgress(page, 0);
    await waitForPresentedFrame(page, 0, 1);
    await page.waitForTimeout(500);
    const continuity = await page.evaluate(async () => {
      const image = document.querySelector("[data-about-hero-poster] img");
      const el = document.querySelector("[data-about-hero-video]");
      if (!image || !el || !image.complete) return null;

      const width = 320;
      const height = 180;
      const sample = (source) => {
        const canvas = document.createElement("canvas");
        canvas.width = width;
        canvas.height = height;
        const context = canvas.getContext("2d", { willReadFrequently: true });
        context.drawImage(source, 0, 0, width, height);
        return context.getImageData(0, 0, width, height).data;
      };

      const posterPixels = sample(image);
      const videoPixels = sample(el);

      let delta = 0;
      for (let index = 0; index < posterPixels.length; index += 4) {
        delta += Math.abs(posterPixels[index] - videoPixels[index]);
        delta += Math.abs(posterPixels[index + 1] - videoPixels[index + 1]);
        delta += Math.abs(posterPixels[index + 2] - videoPixels[index + 2]);
      }

      return {
        meanDelta: delta / (width * height * 3),
        poster:
          image.naturalWidth && image.naturalHeight
            ? `${image.naturalWidth}x${image.naturalHeight}`
            : null,
      };
    });
    record("scrollPosterContinuity", continuity);
    if (EXPECT_REAL_FILM) {
      check(continuity !== null, "film: the poster can be compared with frame one");
      check(
        continuity && continuity.poster === "1920x1080",
        `film: the poster is the 1920x1080 master frame (${continuity?.poster})`,
      );
      check(
        continuity && continuity.meanDelta < 8,
        `film: the poster matches the first decoded frame (${continuity?.meanDelta?.toFixed?.(2)})`,
      );
    }

    // 9. Route cleanup: no duplicate controller, video, runway or instruction.
    await page.goto(new URL("work", BASE).href, { waitUntil: "networkidle" });
    await page.goto(ABOUT, { waitUntil: "networkidle" });
    await waitForFilmMode(page, true).catch(() => false);
    const after = await page.evaluate(() => ({
      videos: document.querySelectorAll("video").length,
      runways: document.querySelectorAll("[data-about-hero-runway]").length,
      instructions: document.querySelectorAll("[data-about-film-instruction]")
        .length,
      controls: document.querySelectorAll("[data-about-film-control]").length,
      captions: document.querySelectorAll("[data-about-film-caption]").length,
      progressRail: document.querySelectorAll("[data-about-film-progress]")
        .length,
      mode: document
        .querySelector("[data-about-hero]")
        ?.getAttribute("data-about-hero-mode"),
    }));
    record("filmRouteReturn", after);
    check(after.videos === 1, "film: one video after route return");
    check(after.runways === 1, "film: one runway after route return");
    check(
      after.instructions === 1,
      "film: one scroll instruction after route return",
    );
    check(after.controls === 0, "film: no control after route return");
    check(after.captions === 0, "film: no caption after route return");
    check(
      after.progressRail === 0,
      "film: no local progress rail after route return",
    );
    check(
      after.mode === "scroll",
      `film: the returning route resolves scroll mode (${after.mode})`,
    );
  } finally {
    await context.close();
  }
}

async function checkFilmFailure(browser) {
  const { context, page, videoRequests } = await open(browser, {
    settle: 1400,
    route: {
      pattern: "**/about/hero/*.mp4",
      handler: (route) => route.abort(),
    },
  });

  try {
    await waitForFilmMode(page, true).catch(() => false);
    await page.waitForTimeout(1800);
    await scrollToFilmProgress(page, 0.5);
    await page.waitForTimeout(700);
    const state = await page.evaluate(() => {
      const video = document.querySelector("[data-about-hero-video]");
      const poster = document.querySelector("[data-about-hero-poster]");
      const stage = document.querySelector("[data-about-hero-stage]");
      return {
        failed: video?.dataset.failed ?? null,
        opacity: video ? getComputedStyle(video).opacity : null,
        posterHidden: poster?.hasAttribute("data-hidden") ?? null,
        poster: poster?.querySelector("img")?.getAttribute("src") ?? null,
        stageOpacity: stage ? getComputedStyle(stage).opacity : null,
        mediaFallback:
          stage?.hasAttribute("data-about-media-fallback") ?? false,
        mediaMask: stage ? getComputedStyle(stage).maskImage : null,
        videos: document.querySelectorAll("video").length,
        controls: document.querySelectorAll("[data-about-film-control]").length,
        captions: document.querySelectorAll("[data-about-film-caption]").length,
        progressRail: document.querySelectorAll("[data-about-film-progress]")
          .length,
        instruction:
          document
            .querySelector("[data-about-film-instruction]")
            ?.textContent.trim() ?? null,
        scrollMode:
          document
            .querySelector("[data-about-hero-runway]")
            ?.hasAttribute("data-about-hero-scroll") ?? false,
        src: video?.getAttribute("src") ?? null,
      };
    });
    record("filmFailure", { ...state, mediaRequests: videoRequests.length });
    check(state.failed === "true", "film: unrecoverable media marks the layer");
    check(state.opacity === "0", "film: failed media returns to the still");
    check(state.posterHidden === false, "film: the still stays visible");
    check(
      state.poster === (CONNECTED_PRESENT ? CONNECTED_POSTER : OPENING_POSTER),
      `film: failure restores the connected still (${state.poster})`,
    );
    check(
      state.stageOpacity === "1",
      `film: failure reveals the still while scrolling (${state.stageOpacity})`,
    );
    check(
      state.mediaFallback === true,
      "film: failure switches the plane to the crossfade fallback",
    );
    check(
      state.mediaMask === "none",
      "film: the fallback does not use the edge reveal",
    );
    check(state.videos === 1, "film: failure keeps one video element");
    check(state.controls === 0, "film: failure adds no dead control");
    check(state.captions === 0, "film: failure adds no caption");
    check(
      state.progressRail === 0,
      "film: failure adds no local progress rail",
    );
    check(
      state.instruction === FILM_INSTRUCTION,
      "film: failure keeps the one instruction",
    );
    check(state.scrollMode === true, "film: failure keeps the scroll geometry");
    await page.screenshot({ path: path.join(OUT, "film-failure.png") });
  } finally {
    await context.close();
  }
}

/* --------------------------------------------------------- save-data policy */

async function checkSaveData(browser) {
  const context = await browser.newContext({
    viewport: { width: 1440, height: 900 },
    colorScheme: "light",
  });
  await context.addInitScript(() => {
    try {
      Object.defineProperty(Navigator.prototype, "connection", {
        configurable: true,
        get: () => ({ saveData: true, effectiveType: "4g" }),
      });
    } catch {
      /* the browser refused to expose the hint */
    }
  });

  const page = await context.newPage();
  const requests = [];
  page.on("request", (request) => {
    if (/\/about\/hero\/.+\.mp4/.test(request.url())) requests.push(request.url());
  });

  try {
    await page.goto(ABOUT, { waitUntil: "networkidle" });
    await waitForFilmMode(page, false);
    await page.waitForTimeout(900);

    const state = await page.evaluate(() => {
      const el = document.querySelector("[data-about-hero-video]");
      const runway = document.querySelector("[data-about-hero-runway]");
      const poster = document.querySelector("[data-about-hero-poster]");
      const stage = document.querySelector("[data-about-hero-stage]");
      const fallback = document.querySelector(
        "[data-about-hero-poster-fallback]",
      );
      return {
        saveData: Boolean(navigator.connection?.saveData),
        src: el?.getAttribute("src") || el?.currentSrc || "",
        paused: el?.paused,
        videos: document.querySelectorAll("video").length,
        controls: document.querySelectorAll("[data-about-film-control]").length,
        captions: document.querySelectorAll("[data-about-film-caption]").length,
        progressRail: document.querySelectorAll("[data-about-film-progress]")
          .length,
        scrollMode: runway?.hasAttribute("data-about-hero-scroll") ?? false,
        instruction: (() => {
          const el = document.querySelector("[data-about-film-instruction]");
          return el && getComputedStyle(el).display !== "none"
            ? el.textContent.trim()
            : null;
        })(),
        poster: poster?.querySelector("img")?.getAttribute("src") ?? null,
        posterVisible: poster ? getComputedStyle(poster).opacity : null,
        stageOpacity: stage ? getComputedStyle(stage).opacity : null,
        fallbackDisplay: fallback ? getComputedStyle(fallback).display : null,
      };
    });
    record("saveData", { ...state, requests: requests.length });

    check(state.saveData === true, "save-data: the hint is exposed");
    check(state.src === "", "save-data: no automatic media source");
    check(state.paused === true, "save-data: nothing plays");
    check(state.videos === 1, "save-data: the still-only video layer renders");
    check(state.controls === 0, "save-data: no playback control is exposed");
    check(state.captions === 0, "save-data: no film caption is exposed");
    check(
      state.progressRail === 0,
      "save-data: no local progress rail is exposed",
    );
    check(state.scrollMode === false, "save-data: no sticky runway is added");
    check(
      state.instruction === null,
      "save-data: no scroll instruction is claimed",
    );
    check(state.posterVisible === "1", "save-data: the still is visible");
    check(state.stageOpacity === "1", "save-data: the media plane is visible");
    check(
      state.fallbackDisplay === "none",
      "save-data: the no-JS fallback stays hidden",
    );
    check(
      state.poster === (CONNECTED_PRESENT ? CONNECTED_POSTER : OPENING_POSTER),
      `save-data: the connected still is shown (${state.poster})`,
    );
    check(requests.length === 0, "save-data: no video transfer");
  } finally {
    await context.close();
  }
}

/* ------------------------------------------------------------ film evidence */

async function captureFilmEvidence(browser) {
  const screenshotPhase = async (page, progress, name) => {
    await scrollToFilmProgress(page, progress);
    await waitForPresentedFrame(page, frameForProgress(progress), 1);
    await page.waitForTimeout(250);
    await page.screenshot({ path: path.join(OUT, name), fullPage: false });
  };

  const light = await browser.newContext({
    viewport: { width: 1440, height: 900 },
    colorScheme: "light",
  });
  const page = await light.newPage();
  try {
    await page.goto(ABOUT, { waitUntil: "networkidle" });
    await waitForFilmMode(page, true);
    await waitForFilmReady(page);
    await page.screenshot({
      path: path.join(OUT, "scroll-00-opening.png"),
    });
    for (const [progress, name] of [
      [0.1, "scroll-10.png"],
      [0.25, "scroll-25.png"],
      [0.5, "scroll-50.png"],
      [0.75, "scroll-75.png"],
      [0.85, "scroll-85.png"],
      [1, "scroll-100.png"],
    ]) {
      await screenshotPhase(page, progress, name);
    }
    await screenshotPhase(page, 0.5, "scroll-reverse-50.png");
    await screenshotPhase(page, 0.75, "scroll-reverse-75.png");
    await screenshotPhase(page, 0, "scroll-reverse-zero.png");

    // The same line must remain at the viewport top while the navbar is hidden
    // and continue without resetting when the navbar returns.
    await page.evaluate(() => window.scrollTo(0, 900));
    await page.waitForTimeout(700);
    await page.evaluate(() => window.scrollTo(0, 780));
    await page.waitForTimeout(700);
    await page.screenshot({
      path: path.join(OUT, "progress-navbar-visible.png"),
    });
    await page.evaluate(() => window.scrollBy(0, 700));
    await page.waitForTimeout(900);
    await page.screenshot({
      path: path.join(OUT, "progress-navbar-hidden.png"),
    });

    await page.evaluate(() => {
      const runway = document.querySelector("[data-about-hero-runway]");
      if (!runway) return;
      const top = runway.getBoundingClientRect().top + window.scrollY;
      const end = top + runway.getBoundingClientRect().height - window.innerHeight;
      window.scrollTo(0, end + 380);
    });
    await page.waitForTimeout(900);
    await page.screenshot({
      path: path.join(OUT, "release-into-story.png"),
    });
  } finally {
    await light.close();
  }

  const dark = await browser.newContext({
    viewport: { width: 1440, height: 900 },
    colorScheme: "dark",
  });
  const darkPage = await dark.newPage();
  try {
    await darkPage.goto(ABOUT, { waitUntil: "networkidle" });
    await waitForFilmMode(darkPage, true);
    await waitForFilmReady(darkPage);
    await darkPage.screenshot({
      path: path.join(OUT, "scroll-00-dark.png"),
    });
    await screenshotPhase(darkPage, 0.5, "scroll-50-dark.png");
    await screenshotPhase(darkPage, 1, "scroll-100-dark.png");
  } finally {
    await dark.close();
  }

  // Poster-only presentation with JavaScript disabled.
  const noJs = await browser.newContext({
    viewport: { width: 1440, height: 900 },
    colorScheme: "light",
    javaScriptEnabled: false,
  });
  const posterPage = await noJs.newPage();
  try {
    await posterPage.goto(ABOUT, { waitUntil: "networkidle" });
    await posterPage.waitForTimeout(500);
    await posterPage.screenshot({
      path: path.join(OUT, "film-poster-no-js.png"),
    });
  } finally {
    await noJs.close();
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

    await page.goto(ABOUT, { waitUntil: "networkidle" });
    await waitForFilmMode(page, true);
    await waitForFilmReady(page);
    await page.waitForTimeout(600);

    // Start the screencast on the opening frame, after the load and entrance,
    // so the clip is the gesture narrative rather than page-load chrome.
    const captureStartedAt = Date.now();
    await client.send("Page.startScreencast", {
      format: "jpeg",
      quality: 82,
      maxWidth: 1440,
      maxHeight: 900,
      everyNthFrame: 1,
    });

    const travel = await page.evaluate(() => {
      const runway = document.querySelector("[data-about-hero-runway]");
      return runway
        ? runway.getBoundingClientRect().height - window.innerHeight
        : 0;
    });

    const glide = async (from, to, steps, delay) => {
      for (let step = 1; step <= steps; step += 1) {
        const progress = from + ((to - from) * step) / steps;
        await scrollToFilmProgress(page, progress);
        await page.waitForTimeout(delay);
      }
    };

    // Clean typographic opening → scroll down: the type leaves, both subjects
    // emerge full-width and the gesture connects.
    await glide(0, 1, 34, 70);
    await page.waitForTimeout(800);

    // Scroll back up: the connection separates, the subjects withdraw and the
    // clean text-only opening returns.
    await glide(1, 0, 34, 55);
    await page.waitForTimeout(700);

    // Scroll down again: complete the connection and hold on the final frame.
    await glide(0, 1, 30, 65);
    await page.waitForTimeout(900);

    // Release the sticky composition into the story.
    await page.evaluate((distance) => {
      const runway = document.querySelector("[data-about-hero-runway]");
      if (!runway) return;
      const top = runway.getBoundingClientRect().top + window.scrollY;
      window.scrollTo(0, top + distance + 420);
    }, travel);
    await page.waitForTimeout(900);

    await client.send("Page.stopScreencast");
    const captureMs = Date.now() - captureStartedAt;
    await context.close();
    context = null;

    const frames = fs
      .readdirSync(frameDir)
      .filter((name) => name.endsWith(".jpg"))
      .sort();

    if (frames.length < 8) {
      throw new Error(`only ${frames.length} frames captured`);
    }

    // The screencast's capture rate is whatever the page produced, so encode at
    // the measured average instead of assuming 24 fps. That keeps the clip at
    // real speed rather than slow motion (or a jump cut).
    const captureFps = Math.max(
      12,
      Math.min(60, frames.length / Math.max(0.5, captureMs / 1000)),
    );

    const ffmpeg = findFfmpeg();
    if (!ffmpeg) {
      throw new Error("no FFmpeg build found; set PLAYWRIGHT_FFMPEG");
    }

    const input = Buffer.concat(
      frames.map((name) => fs.readFileSync(path.join(frameDir, name))),
    );
    const target = path.join(OUT, "about-scroll-motion.webm");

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
        captureFps.toFixed(2),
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

    record("recording", {
      path: target,
      frames: frames.length,
      bytes,
      captureMs,
      fps: Number(captureFps.toFixed(2)),
    });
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
    await checkGallery(browser);
    await checkGalleryInteraction(browser);
    await checkNavigation(browser);
    await checkPhilosophy(browser);
    await checkTestimonials(browser);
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
      await checkSaveData(browser);
      await captureFilmEvidence(browser);
      await checkFilm(browser);
      await checkFilmFailure(browser);
      await captureRecording(browser);
    }
  } finally {
    await browser.close();
  }

  fs.writeFileSync(
    path.join(OUT, "about-final-results.json"),
    `${JSON.stringify({ failures, results }, null, 2)}\n`,
  );

  console.log("");
  if (failures.length) {
    console.log(`RESULT FAIL — ${failures.length} failure(s)`);
    failures.forEach((failure) => console.log(`  - ${failure}`));
    process.exitCode = 1;
  } else {
    console.log(
      REAL_FILM_PRESENT
        ? "RESULT PASS — DEL-ABOUT-MEDIA-SCROLL-R1 actual-film route checks"
        : "RESULT PASS — DEL-ABOUT-B complete route checks",
    );
  }
  console.log(`Evidence: ${OUT}`);
})().catch((error) => {
  console.error(error);
  process.exitCode = 1;
});
