/*
 * DEL-SVC-A2/A3 / DEL-SVC-A4.1 - editorial service chapter verification.
 *
 * Read-only checks against the running site. Covers the seven-chapter order and
 * copy contract, the publication boundary (source-evidenced capabilities only),
 * stable chapter anchors and direct hash entry, canonical destinations and 404,
 * artwork placement and aspect, measured desktop geometry, natural chapter
 * heights, capability disclosure (mouse, keyboard, rapid input, one-open-per-
 * chapter), artwork hover and tilt recovery, the scroll entrance and focus
 * reveal, light/dark, nine responsive widths, enlarged text, short landscape,
 * reduced motion, no JavaScript, print exposure, console cleanliness, scroll
 * frame pacing and optional visual evidence.
 *
 * It depends only on public DOM hooks (`data-svc-*`, `data-chapter-id`,
 * `data-svc-cap-*`), never on a development-only API.
 *
 * Usage:
 *   HERO_BASE_URL=http://localhost:3100/ node tests/e2e/services-chapters.js
 *
 * Recordings (optional):
 *   FFMPEG_PATH=C:/path/to/ffmpeg.exe node tests/e2e/services-chapters.js
 *
 * Artefacts are written to `tests/.local/out/services-chapters/` by default;
 * set CH_OUT to keep a separate run.
 */

const fs = require("node:fs");
const path = require("node:path");
const { execFileSync } = require("node:child_process");
const { chromium, launchOptions } = require("../lib/playwright");
const { out } = require("../lib/paths");

const BASE = process.env.HERO_BASE_URL || "http://localhost:3000/";
const OUT = out(process.env.CH_OUT || "services-chapters");
const FFMPEG = process.env.FFMPEG_PATH;

/**
 * The published chapter contract: order, copy, artwork side, heading level, the
 * source-evidenced capability list and the pending boundary. Duplicating the
 * copy here is intentional - it is the assertion, not an implementation import.
 */
const CHAPTERS = [
  {
    id: "brand-design",
    service: "Brand Design",
    route: "/services/brand-design",
    artwork: "brand-design",
    side: "left",
    level: 2,
    discipline: "Brand / Identity",
    heading: "Build a brand worth remembering.",
    intro:
      "A visual identity should communicate more than appearance. Connect strategy, character and consistent visual expression across every brand touchpoint.",
    capabilities: [
      "Brand strategy",
      "Visual identity",
      "Packaging design",
      "Graphic design",
    ],
    pending: [
      "Logo design",
      "Corporate identity",
      "Brand guidelines",
      "Brand refresh",
    ],
  },
  {
    id: "ui-ux-design",
    service: "UI/UX Design",
    route: "/services/ui-ux-design",
    artwork: "ui-ux-design",
    side: "right",
    level: 2,
    discipline: "Experience / Interface",
    heading: "Designed for humans.",
    intro:
      "Create clear, intuitive digital experiences through thoughtful research, purposeful interfaces and consistent design systems.",
    capabilities: ["UI/UX design"],
    pending: [
      "UX consulting and strategy",
      "UX auditing",
      "UX research",
      "Usability testing",
      "Wireframing and prototyping",
      "Design systems",
    ],
  },
  {
    id: "web-development",
    service: "Web & App Development",
    route: "/services/web-app-development",
    artwork: "web-and-app-development",
    side: "left",
    level: 2,
    discipline: "Web / Development",
    heading: "Beyond the browser.",
    intro:
      "Bring brands and digital products to life through responsive websites, intuitive applications and thoughtfully engineered digital experiences.",
    capabilities: ["Responsive web development"],
    pending: [
      "Creative website design",
      "SaaS websites",
      "B2B websites",
      "Corporate websites",
      "Web applications",
      "E-commerce websites",
      "Website redesign",
      "Landing pages",
    ],
  },
  {
    id: "mobile-applications",
    service: "Web & App Development",
    route: "/services/web-app-development",
    artwork: null,
    compact: true,
    side: "right",
    level: 3,
    discipline: "Mobile / Applications",
    heading: "Experiences that move with you.",
    intro:
      "Carry the same brand and interface thinking onto the devices people keep with them.",
    capabilities: [],
    pending: [
      "Android applications",
      "iOS applications",
      "Cross-platform applications",
    ],
  },
  {
    id: "saas-design",
    service: "SaaS Design",
    route: "/services/saas-design",
    artwork: "saas-design",
    side: "left",
    level: 2,
    discipline: "Product / Systems",
    heading: "Make complexity feel simple.",
    intro:
      "Product design for software where clarity decides whether the interface works.",
    capabilities: [
      "SaaS product design",
      "Dashboard design",
      "CRM interfaces",
      "Product design systems",
    ],
    pending: ["Workflow design", "MVP prototyping"],
  },
  {
    id: "digital-marketing",
    service: "Digital Marketing",
    route: "/services/digital-marketing",
    artwork: "digital-marketing",
    side: "right",
    level: 2,
    discipline: "Marketing / Growth",
    heading: "Get noticed. Stay remembered.",
    intro:
      "Campaigns that earn attention, stay consistent and keep working after the first impression.",
    capabilities: [
      "Search engine optimization",
      "Social media marketing",
      "Performance marketing",
    ],
    pending: [
      "Digital marketing strategy",
      "Content strategy",
      "Campaign creatives",
      "Campaign analytics",
    ],
  },
  {
    id: "video-motion",
    service: "Video & Motion",
    route: "/services/video-motion",
    artwork: "viedo-and-motion",
    side: "left",
    level: 2,
    discipline: "Motion / Film",
    heading: "Bring ideas into motion.",
    intro:
      "Motion work that gives brands, products and stories a sense of pace and presence.",
    capabilities: [
      "Cinematic video editing",
      "Motion graphics",
      "Visual storytelling",
    ],
    pending: [
      "Brand animation",
      "Promotional videos",
      "Social media videos",
    ],
  },
];

const UNIQUE_ROUTES = [
  "brand-design",
  "ui-ux-design",
  "web-app-development",
  "saas-design",
  "digital-marketing",
  "video-motion",
];

const TOTAL_ROWS = CHAPTERS.reduce(
  (total, chapter) => total + chapter.capabilities.length,
  0,
);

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
    // `/favicon.ico` is fetched outside the page request context and is a
    // pre-existing site-wide 404; real page failures are caught by response.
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

async function scrollToChapter(page, id) {
  const top = await page.evaluate((chapterId) => {
    const section = document.querySelector(`[data-chapter-id="${chapterId}"]`);
    if (!section) return 0;
    return Math.max(0, section.getBoundingClientRect().top + window.scrollY - 60);
  }, id);
  await scrollTo(page, top);
}

async function revealAll(page) {
  const height = await page.evaluate(
    () => document.documentElement.scrollHeight,
  );
  for (let top = 0; top < height; top += 600) {
    await scrollTo(page, top);
  }
  await scrollTo(page, height);
  await page.waitForTimeout(900);
  await scrollTo(page, 0);
  await page.waitForTimeout(400);
}

/* --------------------------------------------------------------- structure */

async function runStructure(browser) {
  const tag = "structure";
  const view = await openPath(browser, "/services", { settle: 1200 });
  const { page, errors } = view;

  check(view.status === 200, `${tag}: status ${view.status}`);

  const hooks = await page.evaluate(() => ({
    page: Boolean(document.querySelector("[data-services-page]")),
    headerSurface: document
      .querySelector("[data-services-page]")
      ?.getAttribute("data-header-surface"),
    hero: Boolean(document.querySelector("[data-svc-hero]")),
    h1Count: document.querySelectorAll("h1").length,
    h1Text: document.querySelector("h1")?.textContent?.trim(),
    navigator: document.querySelectorAll("[data-svc-navigator]").length,
    navHooks: document.querySelectorAll(
      "[data-svc-nav-link], [data-svc-nav-preview], [data-svc-nav-frame]",
    ).length,
    motionWrappers: document.querySelectorAll("[data-svc-chapter-motion]")
      .length,
    chapterIds: Array.from(
      document.querySelectorAll("[data-svc-chapter]"),
    ).map((node) => node.getAttribute("data-chapter-id")),
  }));

  check(hooks.page, `${tag}: data-services-page missing`);
  check(
    hooks.headerSurface === "inherit",
    `${tag}: header surface ${hooks.headerSurface}`,
  );
  check(hooks.hero, `${tag}: hero missing`);
  check(hooks.h1Count === 1, `${tag}: h1 count ${hooks.h1Count}`);
  check(
    hooks.h1Text === "Creativity knows no limits.",
    `${tag}: h1 "${hooks.h1Text}"`,
  );
  check(hooks.navigator === 0, `${tag}: shared navigator still present`);
  check(hooks.navHooks === 0, `${tag}: navigator hooks still present`);
  check(hooks.motionWrappers === 7, `${tag}: motion wrappers ${hooks.motionWrappers}`);
  check(
    hooks.chapterIds.join(" ") === CHAPTERS.map((chapter) => chapter.id).join(" "),
    `${tag}: chapter order ${hooks.chapterIds.join(" ")}`,
  );

  const copy = await page.evaluate(() =>
    Array.from(document.querySelectorAll("[data-svc-chapter]")).map((node) => {
      const title = node.querySelector("[data-svc-chapter-title]");
      return {
        id: node.getAttribute("data-chapter-id"),
        level: node.getAttribute("data-level"),
        tag: title?.tagName.toLowerCase(),
        heading: title?.textContent?.trim(),
        intro: node.querySelector("[data-svc-chapter-intro]")?.textContent?.trim(),
        discipline: node
          .querySelector("[data-svc-chapter-discipline]")
          ?.textContent?.trim(),
        capabilities: Array.from(
          node.querySelectorAll("[data-svc-cap-title]"),
        ).map((cap) => cap.textContent?.trim()),
        rows: node.querySelectorAll("[data-svc-cap-item]").length,
        panelIds: Array.from(
          node.querySelectorAll("[data-svc-cap-panel-wrap]"),
        ).map((panel) => panel.id),
      };
    }),
  );

  copy.forEach((chapter, index) => {
    const expected = CHAPTERS[index];
    const label = `${tag}:${expected.id}`;
    check(chapter.tag === `h${expected.level}`, `${label}: heading tag ${chapter.tag}`);
    check(chapter.heading === expected.heading, `${label}: heading "${chapter.heading}"`);
    check(chapter.intro === expected.intro, `${label}: intro mismatch`);
    check(
      chapter.discipline === expected.discipline,
      `${label}: discipline "${chapter.discipline}"`,
    );
    check(
      chapter.capabilities.join(" | ") === expected.capabilities.join(" | "),
      `${label}: capabilities ${chapter.capabilities.join(" | ")}`,
    );
    check(
      chapter.rows === expected.capabilities.length,
      `${label}: rows ${chapter.rows}`,
    );
    check(
      new Set(chapter.panelIds).size === chapter.panelIds.length,
      `${label}: duplicate panel ids`,
    );
  });

  const h2 = await page.locator("[data-svc-chapter] h2").count();
  const h3 = await page.locator("[data-svc-chapter] h3").count();
  check(h2 === 6, `${tag}: chapter h2 count ${h2}`);
  check(h3 === 1, `${tag}: chapter h3 count ${h3}`);

  // Title/route coupling: the destination names the canonical service.
  const links = await page.evaluate(() =>
    Array.from(document.querySelectorAll("[data-svc-chapter-link]")).map(
      (node) => ({
        href: node.getAttribute("href"),
        text: node.textContent?.replace(/\s+/g, " ").trim(),
      }),
    ),
  );
  check(links.length === 7, `${tag}: chapter links ${links.length}`);
  links.forEach((link, index) => {
    const expected = CHAPTERS[index];
    check(link.href === expected.route, `${tag}:${expected.id} href ${link.href}`);
    check(
      link.text?.includes(
        `${expected.compact ? "Part of" : "Explore"} ${expected.service}`,
      ),
      `${tag}:${expected.id} link text "${link.text}"`,
    );
  });

  // DEL-SVC-A4.1 publication boundary: pending owner-confirmation records stay
  // in the content model but must not appear anywhere in the public HTML,
  // including the flight payload.
  const html = await page.content();
  const pendingTitles = CHAPTERS.flatMap((chapter) => chapter.pending);
  pendingTitles.forEach((title) => {
    check(!html.includes(title), `${tag}: pending capability published "${title}"`);
  });
  const publishedTitles = CHAPTERS.flatMap((chapter) => chapter.capabilities);
  publishedTitles.forEach((title) => {
    check(html.includes(title), `${tag}: published capability missing "${title}"`);
  });

  results.structure = {
    chapterIds: hooks.chapterIds,
    h1: hooks.h1Text,
    h2,
    h3,
    rows: copy.reduce((total, chapter) => total + chapter.rows, 0),
    publishedRows: TOTAL_ROWS,
    pendingRows: pendingTitles.length,
    pendingAbsent: pendingTitles.every((title) => !html.includes(title)),
    links,
  };

  check(errors.length === 0, `${tag}: console ${errors.join(" | ")}`);
  await page.screenshot({ path: path.join(OUT, "desktop-dark.png") });

  // One desktop capture per chapter, captured after its entrance has settled.
  for (const chapter of CHAPTERS) {
    const section = page.locator(`[data-chapter-id="${chapter.id}"]`);
    await section.scrollIntoViewIfNeeded();
    await page.evaluate(() => window.scrollBy(0, -70));
    await page.waitForTimeout(1200);
    await section.screenshot({
      path: path.join(OUT, `chapter-${chapter.id}.png`),
    });
  }
  await scrollTo(page, 0);
  await page.waitForTimeout(300);

  await view.context.close();
}

/* ------------------------------------------------------------- destinations */

async function runDestinations(browser) {
  const tag = "routes";
  for (const slug of UNIQUE_ROUTES) {
    const view = await openPath(browser, `/services/${slug}`, { settle: 700 });
    const { page, errors } = view;
    check(view.status === 200, `${tag}:${slug} status ${view.status}`);
    check(
      (await page.locator("[data-service-detail]").count()) === 1,
      `${tag}:${slug} detail missing`,
    );
    check(
      (await page.locator("h1").first().textContent())?.trim().length > 0,
      `${tag}:${slug} heading empty`,
    );
    check(errors.length === 0, `${tag}:${slug} console ${errors.join(" | ")}`);
    await view.context.close();
  }

  const missing = await openPath(browser, "/services/not-a-real-service", {
    settle: 400,
  });
  check(missing.status === 404, `${tag}: unknown slug status ${missing.status}`);
  await missing.context.close();

  // The unknown route must not be reachable from the page either.
  const index = await openPath(browser, "/services", { settle: 800 });
  const hrefs = await index.page
    .locator("[data-svc-chapter-link]")
    .evaluateAll((nodes) => nodes.map((node) => node.getAttribute("href")));
  const unique = [];
  hrefs.forEach((href) => {
    if (!unique.includes(href)) unique.push(href);
  });
  check(unique.length === 6, `${tag}: unique destinations ${unique.length}`);
  check(
    unique.join(" ") === UNIQUE_ROUTES.map((slug) => `/services/${slug}`).join(" "),
    `${tag}: destination order ${unique.join(" ")}`,
  );

  await index.page.locator('[data-chapter-id="ui-ux-design"]').scrollIntoViewIfNeeded();
  await index.page.waitForTimeout(1500);
  await index.page
    .locator('[data-chapter-id="ui-ux-design"] [data-svc-chapter-link]')
    .click();
  await index.page.waitForURL("**/services/ui-ux-design", { timeout: 15000 });
  check(
    new URL(index.page.url()).pathname === "/services/ui-ux-design",
    `${tag}: chapter link landed at ${index.page.url()}`,
  );
  await index.page.goBack({ waitUntil: "networkidle" });
  await index.page.waitForTimeout(700);
  check(
    (await index.page.locator("[data-svc-hero]").count()) === 1,
    `${tag}: hero did not restore after Back`,
  );
  await index.context.close();

  results.destinations = { unique, notFound: missing.status };
}

/* ------------------------------------------------------------------ anchors */

async function runAnchors(browser) {
  const tag = "anchors";
  const ids = [
    "brand-design",
    "ui-ux-design",
    "web-development",
    "mobile-applications",
    "saas-design",
    "digital-marketing",
    "video-motion",
  ];

  for (const id of ids) {
    const view = await openPath(browser, `/services#${id}`, { settle: 1400 });
    const info = await view.page.evaluate((chapterId) => {
      const section = document.getElementById(chapterId);
      const rect = section?.getBoundingClientRect();
      return {
        hash: window.location.hash,
        found: Boolean(section),
        isChapter: section?.hasAttribute("data-svc-chapter") ?? false,
        duplicateIds: document.querySelectorAll(`[id="${chapterId}"]`).length,
        top: rect ? Math.round(rect.top) : null,
        bottom: rect ? Math.round(rect.bottom) : null,
        viewport: window.innerHeight,
        overflow: document.documentElement.scrollWidth - window.innerWidth,
      };
    }, id);

    check(info.hash === `#${id}`, `${tag}:${id} hash ${info.hash}`);
    check(info.found, `${tag}:${id} id missing`);
    check(info.isChapter, `${tag}:${id} id is not a chapter`);
    check(info.duplicateIds === 1, `${tag}:${id} duplicate ids ${info.duplicateIds}`);
    check(
      info.top !== null && info.top >= 56 && info.top <= 220,
      `${tag}:${id} navbar clearance ${info.top}`,
    );
    check(
      info.top !== null && info.top < info.viewport,
      `${tag}:${id} did not enter the viewport (${info.top})`,
    );
    check(info.overflow <= 1, `${tag}:${id} overflow ${info.overflow}`);
    check(
      view.errors.length === 0,
      `${tag}:${id} console ${view.errors.join(" | ")}`,
    );
    await view.context.close();
  }

  results.anchors = ids;
}

/* ---------------------------------------------------------------- geometry */

async function runGeometry(browser) {
  const tag = "geometry";
  const view = await openPath(browser, "/services", { settle: 1000 });
  const { page, errors } = view;

  await revealAll(page);

  const geometry = await page.evaluate(() => {
    const box = (node) => {
      if (!node) return null;
      const rect = node.getBoundingClientRect();
      return {
        x: Math.round(rect.x + window.scrollX),
        y: Math.round(rect.y + window.scrollY),
        width: Math.round(rect.width),
        height: Math.round(rect.height),
        top: Math.round(rect.top + window.scrollY),
        bottom: Math.round(rect.bottom + window.scrollY),
      };
    };

    const chapters = Array.from(
      document.querySelectorAll("[data-svc-chapter]"),
    ).map((node) => {
      const figure = node.querySelector("[data-svc-chapter-figure]");
      const copy = node.querySelector("[data-svc-chapter-copy]");
      const frame = node.querySelector("[data-svc-chapter-frame]");
      const title = node.querySelector("[data-svc-chapter-title]");
      const intro = node.querySelector("[data-svc-chapter-intro]");
      const toggle = node.querySelector("[data-svc-cap-toggle]");
      const style = getComputedStyle(node);
      const self = box(node);
      return {
        id: node.getAttribute("data-chapter-id"),
        compact: node.getAttribute("data-layout") === "compact",
        compactBand: Boolean(node.querySelector("[data-svc-chapter-compact]")),
        height: self.height,
        top: self.top,
        bottom: self.bottom,
        figure: box(figure),
        copy: box(copy),
        frame: box(frame),
        titleSize: Number.parseFloat(getComputedStyle(title).fontSize),
        introSize: Number.parseFloat(getComputedStyle(intro).fontSize),
        rowHeight: toggle
          ? Math.round(toggle.getBoundingClientRect().height)
          : 0,
        paddingTop: Number.parseFloat(style.paddingTop),
        paddingBottom: Number.parseFloat(style.paddingBottom),
        inlineHeight: node.style.height,
        inlineMinHeight: node.style.minHeight,
        minHeight: style.minHeight,
        rows: node.querySelectorAll("[data-svc-cap-item]").length,
      };
    });

    return {
      viewport: { width: window.innerWidth, height: window.innerHeight },
      overflow: document.documentElement.scrollWidth - window.innerWidth,
      pageHeight: document.documentElement.scrollHeight,
      hero: box(document.querySelector("[data-svc-hero]")),
      wrap: box(document.querySelector("[data-svc-chapters]")),
      chapters,
    };
  });

  check(geometry.overflow <= 1, `${tag}: overflow ${geometry.overflow}`);
  check(
    geometry.wrap.width >= 1200 && geometry.wrap.width <= 1280,
    `${tag}: content measure ${geometry.wrap.width}`,
  );
  check(
    geometry.hero.height >= 700 && geometry.hero.height <= 940,
    `${tag}: hero height ${geometry.hero.height}`,
  );

  geometry.chapters.forEach((chapter, index) => {
    const expected = CHAPTERS[index];
    const label = `${tag}:${chapter.id}`;

    check(
      chapter.inlineHeight === "" && chapter.inlineMinHeight === "",
      `${label}: inline height constraint`,
    );
    check(
      chapter.minHeight === "0px" || chapter.minHeight === "auto",
      `${label}: min-height ${chapter.minHeight}`,
    );

    // DEL-SVC-A5: Mobile Applications is a compact typographic subsection until
    // dedicated artwork and an approved capability exist. It must not repeat the
    // Web cover or reserve a full artwork-led chapter.
    if (expected.compact) {
      check(chapter.compact, `${label}: not marked compact`);
      check(chapter.compactBand, `${label}: compact band missing`);
      check(
        chapter.figure === null && chapter.frame === null,
        `${label}: compact band still renders artwork`,
      );
      check(chapter.copy === null, `${label}: compact band still renders the two-column copy`);
      check(chapter.rows === 0, `${label}: compact rows ${chapter.rows}`);
      check(
        chapter.height >= 240 && chapter.height <= 420,
        `${label}: compact height ${chapter.height}`,
      );
      check(
        chapter.paddingTop >= 36 && chapter.paddingTop <= 72,
        `${label}: compact padding ${chapter.paddingTop}`,
      );
      check(
        chapter.titleSize >= 32 && chapter.titleSize <= 48,
        `${label}: compact heading ${chapter.titleSize}px`,
      );
      check(
        chapter.introSize >= 14.5 && chapter.introSize <= 17.5,
        `${label}: compact intro ${chapter.introSize}px`,
      );
      return;
    }

    const ratio = chapter.frame.height / chapter.frame.width;

    check(
      chapter.figure.width >= 520 && chapter.figure.width <= 620,
      `${label}: artwork ${chapter.figure.width}px`,
    );
    check(
      Math.abs(ratio - 1.25) < 0.01,
      `${label}: artwork ratio ${ratio.toFixed(3)}`,
    );
    check(
      chapter.titleSize >= 43 && chapter.titleSize <= 59,
      `${label}: heading ${chapter.titleSize}px`,
    );
    check(
      chapter.introSize >= 14.5 && chapter.introSize <= 17.5,
      `${label}: intro ${chapter.introSize}px`,
    );
    check(
      chapter.rows === 0
        ? chapter.rowHeight === 0
        : chapter.rowHeight >= 48 && chapter.rowHeight <= 60,
      `${label}: row height ${chapter.rowHeight}`,
    );
    check(
      chapter.paddingTop >= 80 && chapter.paddingTop <= 112,
      `${label}: chapter padding ${chapter.paddingTop}`,
    );
    check(
      Math.abs(chapter.figure.top - chapter.copy.top) <= 2,
      `${label}: artwork and copy tops ${chapter.figure.top}/${chapter.copy.top}`,
    );

    if (expected.side === "left") {
      check(
        chapter.figure.x < chapter.copy.x,
        `${label}: artwork should sit left (${chapter.figure.x}/${chapter.copy.x})`,
      );
    } else {
      check(
        chapter.figure.x > chapter.copy.x,
        `${label}: artwork should sit right (${chapter.figure.x}/${chapter.copy.x})`,
      );
    }
  });

  // DEL-SVC-A5 compaction: the Mobile Applications subsection has no published
  // row and no dedicated artwork, so it is no longer artwork-led. It must stay a
  // short band and must not duplicate the Web cover or its full chapter height.
  const web = geometry.chapters.find(
    (chapter) => chapter.id === "web-development",
  );
  const mobile = geometry.chapters.find(
    (chapter) => chapter.id === "mobile-applications",
  );
  check(web.rows === 1, `${tag}: web published rows ${web.rows}`);
  check(mobile.rows === 0, `${tag}: mobile published rows ${mobile.rows}`);
  check(mobile.compact, `${tag}: mobile is not compact`);
  check(
    mobile.height >= 240 && mobile.height <= 420,
    `${tag}: mobile compact height ${mobile.height}`,
  );
  check(
    mobile.height < web.height * 0.5,
    `${tag}: mobile ${mobile.height} is not shorter than web ${web.height}`,
  );
  check(
    mobile.figure === null && mobile.frame === null,
    `${tag}: mobile still repeats an artwork cover`,
  );
  check(
    geometry.chapters.every(
      (chapter) =>
        chapter.inlineHeight === "" && chapter.inlineMinHeight === "",
    ),
    `${tag}: a chapter reserves a fixed height`,
  );

  // Chapters must not overlap and must be separated by the editorial rhythm.
  for (let index = 1; index < geometry.chapters.length; index += 1) {
    const previous = geometry.chapters[index - 1];
    const current = geometry.chapters[index];
    const gap = current.top - previous.bottom;
    check(gap >= -1 && gap <= 2, `${tag}: chapter ${index} overlap ${gap}`);
  }

  results.geometry = geometry;
  check(errors.length === 0, `${tag}: console ${errors.join(" | ")}`);
  await view.context.close();
}

/* ------------------------------------------------------------ capabilities */

async function runCapabilities(browser) {
  const tag = "capabilities";
  const view = await openPath(browser, "/services", { settle: 900 });
  const { page, errors } = view;

  await scrollToChapter(page, "brand-design");
  await page.waitForTimeout(1000);

  const brand = page.locator('[data-chapter-id="brand-design"]');
  const toggles = brand.locator("[data-svc-cap-toggle]");
  const count = await toggles.count();
  check(count === 4, `${tag}: brand rows ${count}`);

  const inspection = await brand.evaluate((node) =>
    Array.from(node.querySelectorAll("[data-svc-cap-item]")).map((item) => {
      const toggle = item.querySelector("[data-svc-cap-toggle]");
      const panel = item.querySelector("[data-svc-cap-panel-wrap]");
      const controls = toggle.getAttribute("aria-controls");
      return {
        expanded: toggle.getAttribute("aria-expanded"),
        controls,
        target: Boolean(document.getElementById(controls)),
        inert: panel.hasAttribute("inert"),
        panelHeight: Math.round(panel.getBoundingClientRect().height),
      };
    }),
  );

  inspection.forEach((row, index) => {
    check(row.expanded === "false", `${tag}: row ${index} starts expanded`);
    check(row.target, `${tag}: row ${index} aria-controls target missing`);
    check(row.inert, `${tag}: row ${index} collapsed panel is not inert`);
    check(row.panelHeight <= 1, `${tag}: row ${index} closed height ${row.panelHeight}`);
  });

  const before = await page.evaluate(() => document.documentElement.scrollHeight);
  await toggles.nth(1).click();
  await page.waitForTimeout(500);

  const opened = await brand.evaluate((node) => {
    const items = Array.from(node.querySelectorAll("[data-svc-cap-item]"));
    const item = items[1];
    const panel = item.querySelector("[data-svc-cap-panel-wrap]");
    return {
      expanded: item
        .querySelector("[data-svc-cap-toggle]")
        .getAttribute("aria-expanded"),
      inert: panel.hasAttribute("inert"),
      height: Math.round(panel.getBoundingClientRect().height),
      opacity: Number(getComputedStyle(panel).opacity),
      title: item.querySelector("[data-svc-cap-title]").textContent.trim(),
      text: panel.textContent.trim(),
      others: items.filter(
        (row) =>
          row !== item &&
          row.querySelector("[data-svc-cap-toggle]").getAttribute("aria-expanded") ===
            "true",
      ).length,
    };
  });

  check(opened.expanded === "true", `${tag}: row did not expand`);
  check(!opened.inert, `${tag}: expanded panel stays inert`);
  check(opened.height > 24, `${tag}: expanded height ${opened.height}`);
  check(opened.opacity > 0.9, `${tag}: expanded opacity ${opened.opacity}`);
  check(opened.text.length > 20, `${tag}: description too short`);
  check(opened.others === 0, `${tag}: ${opened.others} other rows open`);

  const after = await page.evaluate(() => ({
    page: document.documentElement.scrollHeight,
    caps: Math.round(
      document
        .querySelector('[data-chapter-id="brand-design"] [data-svc-chapter-caps]')
        .getBoundingClientRect().height,
    ),
  }));
  // The 4:5 artwork sets the chapter's minimum height, so a short published
  // list can expand inside the existing column without growing the page. The
  // panel itself must grow, and the page must never shrink or jump.
  check(
    after.page >= before,
    `${tag}: page height shrank ${before} -> ${after.page}`,
  );
  check(after.caps > 0, `${tag}: capability column collapsed`);

  // Keyboard: Enter opens, Escape closes and returns focus.
  await toggles.nth(3).focus();
  await page.keyboard.press("Enter");
  await page.waitForTimeout(350);
  const keyboard = await brand.evaluate((node) => {
    const items = Array.from(node.querySelectorAll("[data-svc-cap-item]"));
    return {
      open: items.filter(
        (item) =>
          item.querySelector("[data-svc-cap-toggle]").getAttribute("aria-expanded") ===
          "true",
      ).length,
      fourth: items[3]
        .querySelector("[data-svc-cap-toggle]")
        .getAttribute("aria-expanded"),
    };
  });
  check(keyboard.open === 1, `${tag}: ${keyboard.open} rows open after keyboard`);
  check(keyboard.fourth === "true", `${tag}: keyboard row did not expand`);

  await page.keyboard.press("Escape");
  await page.waitForTimeout(350);
  const escaped = await page.evaluate(() => ({
    open: Array.from(
      document.querySelectorAll('[data-chapter-id="brand-design"] [data-svc-cap-item]'),
    ).filter(
      (item) =>
        item.querySelector("[data-svc-cap-toggle]").getAttribute("aria-expanded") ===
        "true",
    ).length,
    focusIsToggle: document
      .activeElement?.hasAttribute("data-svc-cap-toggle"),
    focusLabel: document.activeElement?.textContent?.trim(),
  }));
  check(escaped.open === 0, `${tag}: Escape left ${escaped.open} rows open`);
  check(escaped.focusIsToggle ?? false, `${tag}: Escape did not restore focus`);
  check(
    escaped.focusLabel?.includes("Graphic design") ?? false,
    `${tag}: focus returned to "${escaped.focusLabel}"`,
  );

  // Rapid input: the last activation wins, exactly one panel stays open.
  for (const index of [0, 2, 3, 1]) {
    await toggles.nth(index).click();
    await page.waitForTimeout(45);
  }
  await page.waitForTimeout(600);
  const rapid = await brand.evaluate((node) => {
    const items = Array.from(node.querySelectorAll("[data-svc-cap-item]"));
    const open = items.filter(
      (item) =>
        item.querySelector("[data-svc-cap-toggle]").getAttribute("aria-expanded") ===
        "true",
    );
    return {
      count: open.length,
      index: items.indexOf(open[0]),
      height: open[0]
        ? Math.round(
            open[0]
              .querySelector("[data-svc-cap-panel-wrap]")
              .getBoundingClientRect().height,
          )
        : 0,
    };
  });
  check(rapid.count === 1, `${tag}: rapid input left ${rapid.count} open`);
  check(rapid.index === 1, `${tag}: rapid input kept row ${rapid.index}`);
  check(rapid.height > 24, `${tag}: rapid panel height ${rapid.height}`);

  // One open capability per chapter, not per page.
  const second = page.locator('[data-chapter-id="ui-ux-design"]');
  await scrollToChapter(page, "ui-ux-design");
  await page.waitForTimeout(900);
  await second.locator("[data-svc-cap-toggle]").nth(0).click();
  await page.waitForTimeout(400);
  const perChapter = await page.evaluate(() => ({
    brand: document.querySelectorAll(
      '[data-chapter-id="brand-design"] [data-svc-cap-item][data-open="true"]',
    ).length,
    uiux: document.querySelectorAll(
      '[data-chapter-id="ui-ux-design"] [data-svc-cap-item][data-open="true"]',
    ).length,
  }));
  check(perChapter.brand === 1, `${tag}: brand open after opening ui/ux`);
  check(perChapter.uiux === 1, `${tag}: ui/ux did not open`);

  await page.screenshot({ path: path.join(OUT, "capability-open.png") });
  await page.locator('[data-chapter-id="brand-design"] [data-svc-cap-toggle]').nth(1).hover();
  await page.waitForTimeout(400);
  await page.screenshot({ path: path.join(OUT, "capability-hover.png") });

  results.capabilities = {
    rows: TOTAL_ROWS,
    expandedHeight: opened.height,
    pageGrowth: after.page - before,
    capsHeight: after.caps,
    rapid,
    perChapter,
  };

  check(errors.length === 0, `${tag}: console ${errors.join(" | ")}`);
  await view.context.close();
}

/* ----------------------------------------------------------------- artwork */

async function runArtwork(browser) {
  const tag = "artwork";
  const view = await openPath(browser, "/services", { settle: 900 });
  const { page, errors } = view;

  await scrollToChapter(page, "brand-design");
  await page.waitForTimeout(1200);

  const readBoxes = () =>
    page.evaluate(() => {
      const node = document.querySelector('[data-chapter-id="brand-design"]');
      const frame = node
        .querySelector("[data-svc-chapter-frame]")
        .getBoundingClientRect();
      const copy = node
        .querySelector("[data-svc-chapter-copy]")
        .getBoundingClientRect();
      return {
        frame: {
          x: Math.round(frame.x + window.scrollX),
          y: Math.round(frame.y + window.scrollY),
        },
        copy: {
          x: Math.round(copy.x + window.scrollX),
          y: Math.round(copy.y + window.scrollY),
        },
      };
    });

  const figure = page.locator('[data-chapter-id="brand-design"] [data-svc-chapter-figure]');
  const before = await readBoxes();

  await figure.hover();
  await page.waitForTimeout(520);
  const hovered = await page.evaluate(() =>
    getComputedStyle(
      document.querySelector('[data-chapter-id="brand-design"] [data-svc-chapter-media]'),
    ).transform,
  );
  check(
    /matrix\(1\.03[0-9]*, 0, 0, 1\.03[0-9]*/.test(hovered),
    `${tag}: hover transform ${hovered}`,
  );

  // Pointer tilt is bounded and only the media layer moves.
  const figureBox = await figure.boundingBox();
  await page.mouse.move(figureBox.x + figureBox.width - 20, figureBox.y + 20);
  await page.waitForTimeout(300);
  const tilt = await page.evaluate(() => {
    const node = document.querySelector(
      '[data-chapter-id="brand-design"] [data-svc-chapter-media]',
    );
    const style = getComputedStyle(node);
    const values = node.style
      .getPropertyValue("--svc-tilt-x")
      .trim();
    return {
      x: values,
      y: node.style.getPropertyValue("--svc-tilt-y").trim(),
      transform: style.transform,
    };
  });
  const tiltX = Number.parseFloat(tilt.x);
  const tiltY = Number.parseFloat(tilt.y);
  check(
    Math.abs(tiltX) <= 3 && Math.abs(tiltY) <= 3,
    `${tag}: tilt ${tilt.x}/${tilt.y} exceeds 3 degrees`,
  );
  check(
    Math.abs(tiltX) > 0.2 || Math.abs(tiltY) > 0.2,
    `${tag}: pointer tilt did not respond (${tilt.x}/${tilt.y})`,
  );

  const after = await readBoxes();
  check(
    Math.abs(after.frame.x - before.frame.x) < 1 &&
      Math.abs(after.frame.y - before.frame.y) < 1,
    `${tag}: frame moved on hover (${before.frame.y} -> ${after.frame.y})`,
  );
  check(
    Math.abs(after.copy.x - before.copy.x) < 1 &&
      Math.abs(after.copy.y - before.copy.y) < 1,
    `${tag}: copy moved on hover (${before.copy.y} -> ${after.copy.y})`,
  );

  // Recovery after leaving.
  await page.mouse.move(5, 5);
  await page.waitForTimeout(700);
  const recovered = await page.evaluate(() => {
    const node = document.querySelector(
      '[data-chapter-id="brand-design"] [data-svc-chapter-media]',
    );
    return {
      transform: getComputedStyle(node).transform,
      x: node.style.getPropertyValue("--svc-tilt-x").trim(),
      y: node.style.getPropertyValue("--svc-tilt-y").trim(),
    };
  });
  check(
    recovered.x === "0deg" && recovered.y === "0deg",
    `${tag}: tilt did not reset (${recovered.x}/${recovered.y})`,
  );
  check(
    recovered.transform === "matrix(1, 0, 0, 1, 0, 0)" ||
      recovered.transform === "none",
    `${tag}: hover scale did not recover (${recovered.transform})`,
  );

  // Approved artwork only: one canonical cover per chapter. Lazy images load
  // once every chapter has been visited.
  await revealAll(page);
  const sources = await page.evaluate(() =>
    Array.from(document.querySelectorAll("[data-svc-chapter]")).map((node) => ({
      id: node.getAttribute("data-chapter-id"),
      src: node.querySelector("[data-svc-chapter-media] img")?.currentSrc || "",
      complete: node.querySelector("[data-svc-chapter-media] img")?.complete,
      natural: node.querySelector("[data-svc-chapter-media] img")?.naturalWidth,
    })),
  );
  sources.forEach((source, index) => {
    const expected = CHAPTERS[index];
    if (expected.compact) {
      check(
        source.src === "" && !source.complete,
        `${tag}:${source.id} compact band still loads artwork`,
      );
      return;
    }
    check(
      source.src.includes(expected.artwork) && source.src.includes("cover"),
      `${tag}:${source.id} artwork ${source.src}`,
    );
    check(source.complete && source.natural > 0, `${tag}:${source.id} image broken`);
  });

  results.artwork = { hovered, tilt, recovered, sources };

  check(errors.length === 0, `${tag}: console ${errors.join(" | ")}`);
  await view.context.close();
}

/* ---------------------------------------------------------------- entrance */

async function runEntrance(browser) {
  const tag = "entrance";
  const view = await openPath(browser, "/services", { settle: 900 });
  const { page, errors } = view;

  const before = await page.evaluate(() => {
    const title = document.querySelector(
      '[data-chapter-id="brand-design"] [data-svc-chapter-title]',
    );
    const frame = document.querySelector(
      '[data-chapter-id="brand-design"] [data-svc-chapter-frame]',
    );
    const image = document.querySelector(
      '[data-chapter-id="brand-design"] [data-svc-chapter-media] img',
    );
    return {
      opacity: Number(getComputedStyle(title).opacity),
      visibility: getComputedStyle(title).visibility,
      clip: getComputedStyle(frame).clipPath,
      image: getComputedStyle(image).transform,
      scrollY: window.scrollY,
    };
  });
  check(
    before.opacity < 0.2,
    `${tag}: below-fold chapter was not staged (opacity ${before.opacity})`,
  );

  await scrollToChapter(page, "brand-design");
  await page.waitForTimeout(1400);
  const after = await page.evaluate(() => {
    const title = document.querySelector(
      '[data-chapter-id="brand-design"] [data-svc-chapter-title]',
    );
    const frame = document.querySelector(
      '[data-chapter-id="brand-design"] [data-svc-chapter-frame]',
    );
    const image = document.querySelector(
      '[data-chapter-id="brand-design"] [data-svc-chapter-media] img',
    );
    const rows = Array.from(
      document.querySelectorAll('[data-chapter-id="brand-design"] [data-svc-cap-item]'),
    );
    return {
      opacity: Number(getComputedStyle(title).opacity),
      visibility: getComputedStyle(title).visibility,
      clip: getComputedStyle(frame).clipPath,
      image: getComputedStyle(image).transform,
      rowsVisible: rows.every(
        (row) =>
          Number(getComputedStyle(row).opacity) > 0.99 &&
          getComputedStyle(row).visibility === "visible",
      ),
    };
  });
  check(after.opacity > 0.99, `${tag}: heading opacity ${after.opacity}`);
  check(after.visibility === "visible", `${tag}: heading ${after.visibility}`);
  check(
    after.clip === "none" || after.clip === "inset(0% 0% 0% 0%)",
    `${tag}: clip did not settle (${after.clip})`,
  );
  check(
    after.image === "none" || after.image === "matrix(1, 0, 0, 1, 0, 0)",
    `${tag}: image scale did not settle (${after.image})`,
  );
  check(after.rowsVisible, `${tag}: capability rows stayed hidden`);

  // Keyboard focus reveals a chapter before its trigger fires.
  const tabbed = await openPath(browser, "/services", { settle: 700 });
  let focusedChapter = "";
  for (let press = 0; press < 24; press += 1) {
    await tabbed.page.keyboard.press("Tab");
    const state = await tabbed.page.evaluate(() => {
      const active = document.activeElement;
      const chapter = active?.closest("[data-svc-chapter]");
      if (!chapter) return null;
      const title = chapter.querySelector("[data-svc-chapter-title]");
      return {
        chapter: chapter.getAttribute("data-chapter-id"),
        opacity: Number(getComputedStyle(title).opacity),
      };
    });
    if (state) {
      focusedChapter = state.chapter;
      check(
        state.opacity > 0.99,
        `${tag}: focused chapter ${state.chapter} hidden (opacity ${state.opacity})`,
      );
      break;
    }
  }
  check(focusedChapter !== "", `${tag}: never reached a chapter by keyboard`);
  await tabbed.context.close();

  results.entrance = { before, after, focusedChapter };
  check(errors.length === 0, `${tag}: console ${errors.join(" | ")}`);
  await view.context.close();
}

/* ------------------------------------------------------------------ themes */

async function runThemes(browser) {
  const tag = "themes";
  const light = await openPath(browser, "/services", {
    colorScheme: "light",
    settle: 900,
  });
  const lightInfo = await light.page.evaluate(() => {
    const main = document.querySelector("[data-services-page]");
    const rule = document.querySelector('[data-chapter-id="brand-design"]');
    const title = document.querySelector("[data-svc-chapter-title]");
    return {
      surface: getComputedStyle(main).backgroundColor,
      ink: getComputedStyle(main).color,
      rule: getComputedStyle(rule).borderTopColor,
      headingFont: getComputedStyle(title).fontFamily,
      themeClass: document.documentElement.className,
    };
  });
  check(
    lightInfo.surface === "rgb(255, 255, 255)",
    `${tag}: light surface ${lightInfo.surface}`,
  );
  check(
    lightInfo.themeClass.includes("light"),
    `${tag}: light class ${lightInfo.themeClass}`,
  );
  check(
    lightInfo.headingFont.toLowerCase().includes("clash"),
    `${tag}: heading font ${lightInfo.headingFont}`,
  );
  await revealAll(light.page);
  await light.page.screenshot({
    path: path.join(OUT, "overview-light.png"),
    fullPage: true,
  });
  check(light.errors.length === 0, `${tag}: light console ${light.errors.join(" | ")}`);
  await light.context.close();

  const dark = await openPath(browser, "/services", {
    colorScheme: "dark",
    settle: 900,
  });
  const darkInfo = await dark.page.evaluate(() => {
    const main = document.querySelector("[data-services-page]");
    const rule = document.querySelector('[data-chapter-id="brand-design"]');
    return {
      surface: getComputedStyle(main).backgroundColor,
      ink: getComputedStyle(main).color,
      rule: getComputedStyle(rule).borderTopColor,
    };
  });
  check(
    darkInfo.surface === "rgb(21, 14, 52)",
    `${tag}: dark surface ${darkInfo.surface}`,
  );
  check(
    darkInfo.surface !== lightInfo.surface && darkInfo.ink !== lightInfo.ink,
    `${tag}: themes are not counterparts`,
  );
  check(darkInfo.rule !== lightInfo.rule, `${tag}: separator did not follow theme`);
  await revealAll(dark.page);
  await dark.page.screenshot({
    path: path.join(OUT, "overview-dark.png"),
    fullPage: true,
  });
  check(dark.errors.length === 0, `${tag}: dark console ${dark.errors.join(" | ")}`);

  results.themes = { light: lightInfo, dark: darkInfo };
  await dark.context.close();
}

/* -------------------------------------------------------------- responsive */

async function runResponsive(browser) {
  const tag = "responsive";
  const sizes = [
    { width: 1920, height: 1080 },
    { width: 1440, height: 900 },
    { width: 1280, height: 800 },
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
      settle: 700,
    });
    const info = await view.page.evaluate(() => {
      const box = (node) => {
        if (!node) return null;
        const rect = node.getBoundingClientRect();
        return {
          x: Math.round(rect.x),
          y: Math.round(rect.y + window.scrollY),
          width: Math.round(rect.width),
        };
      };
      const rows = Array.from(document.querySelectorAll("[data-svc-cap-toggle]"));
      const chapters = Array.from(
        document.querySelectorAll("[data-svc-chapter]"),
      ).map((node) => ({
        id: node.getAttribute("data-chapter-id"),
        compact: node.getAttribute("data-layout") === "compact",
        copy: box(node.querySelector("[data-svc-chapter-copy]")),
        figure: box(node.querySelector("[data-svc-chapter-figure]")),
        band: box(node.querySelector("[data-svc-chapter-compact]")),
        title: box(node.querySelector("[data-svc-chapter-title]")),
      }));
      return {
        overflow: document.documentElement.scrollWidth - window.innerWidth,
        rowHit: Math.round(
          Math.min(...rows.map((node) => node.getBoundingClientRect().height)),
        ),
        chapters,
      };
    });

    const label = `${size.width}x${size.height}`;
    check(info.overflow <= 1, `${tag} ${label}: overflow ${info.overflow}`);
    check(info.rowHit >= 44, `${tag} ${label}: row hit ${info.rowHit}`);
    info.chapters.forEach((chapter) => {
      check(
        chapter.title.width <= size.width,
        `${tag} ${label}:${chapter.id} title ${chapter.title.width} wider than viewport`,
      );
      if (chapter.compact) {
        check(
          chapter.band !== null && chapter.band.width <= size.width,
          `${tag} ${label}:${chapter.id} compact band ${chapter.band?.width}`,
        );
        check(
          chapter.figure === null && chapter.copy === null,
          `${tag} ${label}:${chapter.id} compact band kept the two-column grid`,
        );
        return;
      }
      check(
        chapter.figure.width <= size.width,
        `${tag} ${label}:${chapter.id} artwork ${chapter.figure.width}`,
      );
      if (size.width < 1024) {
        check(
          chapter.figure.y > chapter.copy.y,
          `${tag} ${label}:${chapter.id} should stack copy above artwork`,
        );
      }
    });

    report.push({ ...size, ...info });
    check(
      view.errors.length === 0,
      `${tag} ${label}: console ${view.errors.join(" | ")}`,
    );
    await view.context.close();
  }

  // Tablet and mobile evidence, captured after the chapters have revealed.
  for (const [name, size, chapter] of [
    ["tablet.png", { width: 834, height: 1112 }, "brand-design"],
    ["tablet-chapter.png", { width: 834, height: 1112 }, "ui-ux-design"],
    ["mobile.png", { width: 390, height: 844 }, "brand-design"],
    ["mobile-chapter.png", { width: 390, height: 844 }, "ui-ux-design"],
  ]) {
    const view = await openPath(browser, "/services", {
      viewport: size,
      settle: 800,
    });
    await scrollToChapter(view.page, chapter);
    await view.page.waitForTimeout(1300);
    await view.page.screenshot({ path: path.join(OUT, name) });
    await view.context.close();
  }

  // Enlarged text must grow without clipping or horizontal scroll.
  for (const fontSize of [24, 32]) {
    const view = await openPath(browser, "/services", {
      viewport: { width: 390, height: 844 },
      fontSize,
      settle: 900,
    });
    const info = await view.page.evaluate(() => ({
      overflow: document.documentElement.scrollWidth - window.innerWidth,
      rows: document.querySelectorAll("[data-svc-cap-toggle]").length,
      title: Math.round(
        document
          .querySelector('[data-chapter-id="brand-design"] [data-svc-chapter-title]')
          .getBoundingClientRect().width,
      ),
    }));
    check(info.overflow <= 1, `${tag} ${fontSize}px: overflow ${info.overflow}`);
    check(info.rows === TOTAL_ROWS, `${tag} ${fontSize}px: rows ${info.rows}`);
    check(info.title <= 390, `${tag} ${fontSize}px: title ${info.title}`);
    if (fontSize === 32) {
      await view.page.screenshot({
        path: path.join(OUT, "enlarged-text.png"),
        fullPage: true,
      });
    }
    check(view.errors.length === 0, `${tag} ${fontSize}px: console`);
    await view.context.close();
  }

  // Short landscape stays in natural flow.
  const landscape = await openPath(browser, "/services", {
    viewport: { width: 844, height: 390 },
    settle: 800,
  });
  await scrollToChapter(landscape.page, "brand-design");
  await landscape.page.waitForTimeout(1200);
  const landscapeInfo = await landscape.page.evaluate(() => ({
    overflow: document.documentElement.scrollWidth - window.innerWidth,
    heroTop: Math.round(
      document.querySelector("[data-svc-hero]").getBoundingClientRect().top +
        window.scrollY,
    ),
    titleVisible:
      Number(
        getComputedStyle(
          document.querySelector(
            '[data-chapter-id="brand-design"] [data-svc-chapter-title]',
          ),
        ).opacity,
      ) > 0.99,
  }));
  check(landscapeInfo.overflow <= 1, `${tag}: landscape overflow`);
  check(landscapeInfo.heroTop === 0, `${tag}: hero starts at ${landscapeInfo.heroTop}`);
  check(landscapeInfo.titleVisible, `${tag}: landscape chapter stayed hidden`);
  await landscape.page.screenshot({
    path: path.join(OUT, "short-landscape.png"),
  });
  check(landscape.errors.length === 0, `${tag}: landscape console`);
  await landscape.context.close();

  results.responsive = report;
  results.landscape = landscapeInfo;
}

/* ------------------------------------------------------------------ no-JS */

async function runNoJS(browser) {
  const tag = "nojs";
  const view = await openPath(browser, "/services", {
    javaScriptEnabled: false,
    settle: 1000,
  });
  const { page } = view;

  check(view.status === 200, `${tag}: status ${view.status}`);
  const info = await page.evaluate(() => {
    const chapters = Array.from(document.querySelectorAll("[data-svc-chapter]"));
    const staticItems = Array.from(
      document.querySelectorAll("[data-svc-caps-static-item]"),
    );
    const interactive = document.querySelector("[data-svc-caps]");
    const staticList = document.querySelector("[data-svc-caps-static]");
    return {
      chapters: chapters.length,
      rows: document.querySelectorAll("[data-svc-cap-item]").length,
      staticRows: staticItems.length,
      staticTitles: staticItems.map(
        (node) =>
          node.querySelector("[data-svc-caps-static-title]")?.textContent?.trim() ||
          "",
      ),
      staticDescs: staticItems.map(
        (node) =>
          node.querySelector("[data-svc-caps-static-desc]")?.textContent?.trim() ||
          "",
      ),
      interactiveDisplay: interactive
        ? getComputedStyle(interactive).display
        : "missing",
      staticDisplay: staticList ? getComputedStyle(staticList).display : "missing",
      links: Array.from(
        document.querySelectorAll("[data-svc-chapter-link]"),
      ).map((node) => node.getAttribute("href")),
      headings: chapters.map((node) =>
        node.querySelector("[data-svc-chapter-title]")?.textContent?.trim(),
      ),
      visible: chapters.every((node) => {
        const title = node.querySelector("[data-svc-chapter-title]");
        const frame = node.querySelector("[data-svc-chapter-frame]");
        const titleVisible = Number(getComputedStyle(title).opacity) > 0.99;
        if (!frame) return titleVisible;
        return (
          titleVisible &&
          (getComputedStyle(frame).clipPath === "none" ||
            getComputedStyle(frame).clipPath === "inset(0% 0% 0% 0%)")
        );
      }),
      images: Array.from(
        document.querySelectorAll("[data-svc-chapter-media] img"),
      ).map((img) => img.complete && img.naturalWidth > 0),
      expanded: Array.from(
        document.querySelectorAll("[data-svc-cap-toggle]"),
      ).filter((node) => node.getAttribute("aria-expanded") === "true").length,
      overflow: document.documentElement.scrollWidth - window.innerWidth,
    };
  });

  const expectedTitles = CHAPTERS.flatMap((chapter) => chapter.capabilities);
  const html = await page.content();

  check(info.chapters === 7, `${tag}: chapters ${info.chapters}`);
  check(info.rows === TOTAL_ROWS, `${tag}: interactive rows ${info.rows}`);
  check(
    info.staticRows === TOTAL_ROWS,
    `${tag}: static rows ${info.staticRows}`,
  );
  check(
    info.staticTitles.join(" | ") === expectedTitles.join(" | "),
    `${tag}: static titles ${info.staticTitles.join(" | ")}`,
  );
  check(
    info.staticDescs.every((desc) => desc.length > 20),
    `${tag}: a static description is missing`,
  );
  check(
    info.interactiveDisplay === "none",
    `${tag}: interactive list is ${info.interactiveDisplay}`,
  );
  check(
    info.staticDisplay !== "none" && info.staticDisplay !== "missing",
    `${tag}: static list is ${info.staticDisplay}`,
  );
  CHAPTERS.flatMap((chapter) => chapter.pending).forEach((title) => {
    check(!html.includes(title), `${tag}: pending capability published "${title}"`);
  });
  check(info.links.length === 7, `${tag}: links ${info.links.length}`);
  check(info.visible, `${tag}: a chapter is hidden without JavaScript`);
  check(
    info.headings.every(
      (heading, index) => heading === CHAPTERS[index].heading,
    ),
    `${tag}: headings ${info.headings.join(" | ")}`,
  );
  check(info.images.every(Boolean), `${tag}: an artwork failed to load`);
  check(info.expanded === 0, `${tag}: ${info.expanded} rows expanded without JS`);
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

  // Do not scroll: the point is that below-fold GSAP-hidden chapters still
  // print complete.
  // Lazy covers may not have been requested if the page was never scrolled.
  // Load them before the print simulation so the check covers the GSAP-hidden
  // state, not the browser's lazy-loading policy.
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
    const chapters = Array.from(document.querySelectorAll("[data-svc-chapter]"));
    const panels = Array.from(
      document.querySelectorAll("[data-svc-cap-panel-wrap]"),
    );
    const process = document.querySelector("[data-service-process]");
    const interactive = document.querySelector("[data-proc-interactive]");
    const staticList = document.querySelector("[data-proc-static]");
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
      titleVisible: chapters.every((node) =>
        visible(node.querySelector("[data-svc-chapter-title]")),
      ),
      introVisible: chapters.every((node) =>
        visible(node.querySelector("[data-svc-chapter-intro]")),
      ),
      rowsVisible: chapters.every((node) =>
        Array.from(node.querySelectorAll("[data-svc-cap-item]")).every(visible),
      ),
      panelsOpen: panels.every(
        (panel) => panel.getBoundingClientRect().height > 0,
      ),
      panelText: panels.filter(
        (panel) => (panel.textContent || "").trim().length > 20,
      ).length,
      clipped: chapters.filter((node) => {
        const frame = node.querySelector("[data-svc-chapter-frame]");
        return frame && getComputedStyle(frame).clipPath !== "none";
      }).length,
      imagesLoaded: Array.from(
        document.querySelectorAll("[data-svc-chapter-media] img"),
      ).every((image) => image.complete && image.naturalWidth > 0),
      frames: chapters.map((node) => {
        const frame = node.querySelector("[data-svc-chapter-frame]");
        return frame ? Math.round(frame.getBoundingClientRect().height) : 0;
      }),
      processStatic:
        process !== null &&
        (staticList ? getComputedStyle(staticList).display !== "none" : false),
      processInteractive:
        interactive !== null &&
        getComputedStyle(interactive).display === "none",
      processStages: staticList
        ? staticList.querySelectorAll("[data-proc-static-stage]").length
        : 0,
      overflow: document.documentElement.scrollWidth - window.innerWidth,
    };
  });

  check(info.titleVisible, `${tag}: a chapter title is hidden in print`);
  check(info.introVisible, `${tag}: a chapter intro is hidden in print`);
  check(info.rowsVisible, `${tag}: a capability row is hidden in print`);
  check(info.panelsOpen, `${tag}: a capability panel did not open in print`);
  check(
    info.panelText === TOTAL_ROWS,
    `${tag}: ${info.panelText}/${TOTAL_ROWS} descriptions printed`,
  );
  check(info.clipped === 0, `${tag}: ${info.clipped} frames still clipped`);
  check(info.imagesLoaded, `${tag}: a chapter artwork is missing`);
  check(
    CHAPTERS.filter((chapter) => !chapter.compact).length === info.frames.filter(
      (height) => height > 0,
    ).length &&
      info.frames.filter((height) => height > 0).every((height) => height > 100),
    `${tag}: a chapter frame collapsed (${info.frames.join(", ")})`,
  );
  check(info.processStatic, `${tag}: process static list is hidden in print`);
  check(
    info.processInteractive,
    `${tag}: process interactive layer is visible in print`,
  );
  check(info.processStages === 5, `${tag}: process stages ${info.processStages}`);
  check(info.overflow <= 1, `${tag}: overflow ${info.overflow}`);

  await page.screenshot({
    path: path.join(OUT, "print-chapters.png"),
    fullPage: true,
  });
  results.print = info;
  check(errors.length === 0, `${tag}: console ${errors.join(" | ")}`);
  await view.context.close();
}

/* ---------------------------------------------------------------- reduced */

async function runReduced(browser) {
  const tag = "reduced";
  const view = await openPath(browser, "/services", {
    reduced: true,
    settle: 1000,
  });
  const { page, errors } = view;

  const info = await page.evaluate(() => {
    const chapters = Array.from(document.querySelectorAll("[data-svc-chapter]"));
    const media = document.querySelector("[data-svc-chapter-media]");
    return {
      chapters: chapters.length,
      visible: chapters.every(
        (node) =>
          Number(
            getComputedStyle(node.querySelector("[data-svc-chapter-title]")).opacity,
          ) > 0.99,
      ),
      mediaTransform: getComputedStyle(media).transform,
      mediaTransition: getComputedStyle(media).transitionDuration,
      perspective: getComputedStyle(
        document.querySelector("[data-svc-chapter-frame]"),
      ).perspective,
      rows: document.querySelectorAll("[data-svc-cap-toggle]").length,
      orbitFrames: Number(
        document.querySelector("[data-svc-orbit-pane]")?.dataset.orbitFrames || 0,
      ),
    };
  });

  check(info.chapters === 7, `${tag}: chapters ${info.chapters}`);
  check(info.visible, `${tag}: chapter hidden under reduced motion`);
  check(
    info.mediaTransform === "none" ||
      info.mediaTransform === "matrix(1, 0, 0, 1, 0, 0)",
    `${tag}: artwork transform ${info.mediaTransform}`,
  );
  check(info.mediaTransition === "0s", `${tag}: transition ${info.mediaTransition}`);
  check(info.perspective === "none", `${tag}: perspective ${info.perspective}`);
  check(info.rows === TOTAL_ROWS, `${tag}: rows ${info.rows}`);
  check(info.orbitFrames === 0, `${tag}: sculpture ran with reduced motion`);

  await page.screenshot({
    path: path.join(OUT, "reduced-motion.png"),
    fullPage: true,
  });
  results.reduced = info;
  check(errors.length === 0, `${tag}: console ${errors.join(" | ")}`);
  await view.context.close();
}

/* ------------------------------------------------------------- performance */

async function runPerformance(browser) {
  const tag = "perf";
  const view = await openPath(browser, "/services", {
    viewport: { width: 1440, height: 900 },
    settle: 1200,
  });
  const { page } = view;

  const measure = (frames, distance) =>
    page.evaluate(
      ({ frameCount, maxDistance }) =>
        new Promise((resolve) => {
          const samples = [];
          let last = performance.now();
          let count = 0;
          const limit = Math.min(
            maxDistance || document.documentElement.scrollHeight - window.innerHeight,
            document.documentElement.scrollHeight - window.innerHeight,
          );
          window.scrollTo({ top: 0, behavior: "instant" });
          const tick = (now) => {
            samples.push(now - last);
            last = now;
            const progress = Math.min(1, count / frameCount);
            window.scrollTo({ top: limit * progress, behavior: "instant" });
            count += 1;
            if (count < frameCount) requestAnimationFrame(tick);
            else resolve(samples);
          };
          requestAnimationFrame(tick);
        }),
      { frameCount: frames, maxDistance: distance },
    );

  const summarise = (samples) => {
    const sorted = [...samples].sort((a, b) => a - b);
    return {
      median: sorted[Math.floor(sorted.length * 0.5)],
      p95: sorted[Math.floor(sorted.length * 0.95)],
      dropped: samples.filter((value) => value > 20).length,
      samples: samples.length,
    };
  };

  // A1-comparable window: 1600px in 120 frames, exactly the DEL-SVC-A1 probe.
  await scrollTo(page, 0);
  const heroWindow = summarise(await measure(120, 1600));
  check(heroWindow.median < 20, `${tag}: median frame ${heroWindow.median.toFixed(2)}ms`);
  check(heroWindow.p95 < 40, `${tag}: p95 frame ${heroWindow.p95.toFixed(2)}ms`);

  // Full route at roughly 900px/s, including every reveal and image decode.
  await page.waitForTimeout(600);
  const fullPage = summarise(await measure(600, 0));
  check(
    fullPage.median < 20,
    `${tag}: full-page median frame ${fullPage.median.toFixed(2)}ms`,
  );
  check(
    fullPage.p95 < 50,
    `${tag}: full-page p95 frame ${fullPage.p95.toFixed(2)}ms`,
  );

  const cpu = Number(
    await page.evaluate(
      () => document.querySelector("[data-svc-orbit-pane]")?.dataset.orbitCpu || 0,
    ),
  );

  // The sculpture keeps running while the hero is on screen, then suspends.
  const orbitFramesAtTop = Number(
    await page.evaluate(() => {
      window.scrollTo({ top: 0, behavior: "instant" });
      return document.querySelector("[data-svc-orbit-pane]")?.dataset.orbitFrames || 0;
    }),
  );
  await page.waitForTimeout(800);
  const orbitFramesLater = Number(
    await page.evaluate(
      () => document.querySelector("[data-svc-orbit-pane]")?.dataset.orbitFrames || 0,
    ),
  );
  check(
    orbitFramesLater > orbitFramesAtTop,
    `${tag}: sculpture did not run at the top of the chapter page`,
  );

  results.performance = {
    heroWindow: {
      medianMs: +heroWindow.median.toFixed(2),
      p95Ms: +heroWindow.p95.toFixed(2),
      dropped: heroWindow.dropped,
      samples: heroWindow.samples,
    },
    fullPage: {
      medianMs: +fullPage.median.toFixed(2),
      p95Ms: +fullPage.p95.toFixed(2),
      dropped: fullPage.dropped,
      samples: fullPage.samples,
      distancePx: await page.evaluate(
        () => document.documentElement.scrollHeight - window.innerHeight,
      ),
    },
    orbitCpuMs: cpu,
    orbitFrames: { start: orbitFramesAtTop, end: orbitFramesLater },
    baseline: {
      source: "DEL-SVC-A1 scripted scroll on the hero-only page",
      medianMs: 16.7,
      p95Ms: 33.4,
    },
    note: "JavaScript frame pacing only; not GPU timing.",
  };
  await view.context.close();
}

/* ---------------------------------------------------------------- evidence */

async function runRecordings(browser) {
  if (!FFMPEG || !fs.existsSync(FFMPEG)) {
    console.log("SKIP recording: set FFMPEG_PATH to a full ffmpeg build");
    results.recording = { skipped: true };
    return;
  }

  const framesDir = path.join(OUT, "frames-chapters");
  fs.rmSync(framesDir, { recursive: true, force: true });
  fs.mkdirSync(framesDir, { recursive: true });

  const context = await browser.newContext({
    viewport: { width: 1440, height: 900 },
    deviceScaleFactor: 1,
    colorScheme: "dark",
    reducedMotion: "no-preference",
  });
  const page = await context.newPage();
  await page.goto(new URL("/services", BASE).href, {
    waitUntil: "domcontentloaded",
  });
  await page.waitForTimeout(1400);

  let frame = 0;
  const capture = async (count, gap = 110) => {
    for (let index = 0; index < count; index += 1) {
      await page.screenshot({
        path: path.join(framesDir, `frame-${String(frame).padStart(4, "0")}.png`),
      });
      frame += 1;
      await page.waitForTimeout(gap);
    }
  };

  const brandTop = await page.evaluate(() => {
    const node = document.querySelector('[data-chapter-id="brand-design"]');
    return Math.round(node.getBoundingClientRect().top + window.scrollY - 70);
  });
  const uiuxTop = await page.evaluate(() => {
    const node = document.querySelector('[data-chapter-id="ui-ux-design"]');
    return Math.round(node.getBoundingClientRect().top + window.scrollY - 70);
  });
  const webTop = await page.evaluate(() => {
    const node = document.querySelector('[data-chapter-id="web-development"]');
    return Math.round(node.getBoundingClientRect().top + window.scrollY - 70);
  });

  // Hero, then the transition into Brand Design.
  await capture(18);
  await scrollTo(page, brandTop);
  await capture(22);
  await page.locator('[data-chapter-id="brand-design"] [data-svc-cap-toggle]').nth(1).click();
  await capture(10);
  await page.locator('[data-chapter-id="brand-design"] [data-svc-cap-toggle]').nth(1).click();
  await scrollTo(page, uiuxTop);
  await capture(16);
  await scrollTo(page, webTop);
  await capture(16);

  await context.close();

  const target = path.join(OUT, "services-chapters.mp4");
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
  await runDestinations(browser);
  await runAnchors(browser);
  await runGeometry(browser);
  await runCapabilities(browser);
  await runArtwork(browser);
  await runEntrance(browser);
  await runThemes(browser);
  await runResponsive(browser);
  await runNoJS(browser);
  await runPrint(browser);
  await runReduced(browser);
  await runPerformance(browser);
  await runRecordings(browser);

  await browser.close();

  results.base = BASE;
  results.failures = failures;
  fs.writeFileSync(
    path.join(OUT, "report.json"),
    JSON.stringify({ generated: new Date().toISOString(), results }, null, 1),
  );
  console.log(JSON.stringify({ failures, structure: results.structure, performance: results.performance }, null, 1));
  process.exit(failures.length > 0 ? 1 : 0);
})().catch((error) => {
  console.error(error);
  process.exit(1);
});
