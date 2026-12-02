/*
 * DEL-SVC-A4.2 - "Expertise in Action" / Creative Proof verification.
 *
 * Read-only checks against the running site. Covers section order and copy,
 * canonical project identity and artwork, evidence-based associations, the
 * single semantic link per card, no unsupported claims, measured asymmetric
 * geometry, the scoped entrance and focus reveal, hover and keyboard feedback,
 * route resolution, light/dark, responsive layouts, enlarged text, reduced
 * motion, no JavaScript, print, lifecycle cleanup, representative frame pacing
 * and optional visual evidence.
 *
 * Usage:
 *   HERO_BASE_URL=http://localhost:3100/ node tests/e2e/services-proof.js
 *
 * Recordings (optional):
 *   FFMPEG_PATH=C:/path/to/ffmpeg.exe node tests/e2e/services-proof.js
 *
 * Artefacts are written to `tests/.local/out/services-proof/` by default; set
 * PROOF_OUT to keep a separate run.
 */

const fs = require("node:fs");
const path = require("node:path");
const { execFileSync } = require("node:child_process");
const { chromium, launchOptions } = require("../lib/playwright");
const { out } = require("../lib/paths");

const BASE = process.env.HERO_BASE_URL || "http://localhost:3000/";
const OUT = out(process.env.PROOF_OUT || "services-proof");
const FFMPEG = process.env.FFMPEG_PATH;

const EYEBROW = "EXPERTISE IN ACTION";
const HEADING = "Ideas are only the beginning.";
const SUPPORT =
  "A closer look at how creative thinking becomes visual expression.";
const CTA = "Explore our work";
const REVISION = "20261128";

const PROJECTS = [
  {
    slug: "right-sight",
    name: "Right Sight",
    expertise: "Brand identity & guidelines",
    variant: "dominant",
    href: "/work/right-sight",
    width: 1254,
    height: 1254,
  },
  {
    slug: "dipakkhik",
    name: "Dipakkhik",
    expertise: "Visual identity & typography",
    variant: "support",
    href: "/work/dipakkhik",
    width: 1254,
    height: 1254,
  },
  {
    slug: "project-we",
    name: "Project WE",
    expertise: "Social media campaign design",
    variant: "support",
    href: "/work/project-we",
    width: 1254,
    height: 1254,
  },
];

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
  await page.waitForTimeout(options.settle ?? 1100);

  return { context, page, errors, status: response?.status() ?? 0 };
}

async function scrollTo(page, top) {
  await page.evaluate((value) => {
    const lenis = window.__heroLenis?.instance?.();
    if (lenis) lenis.scrollTo(value, { immediate: true, force: true });
    else window.scrollTo({ top: value, behavior: "instant" });
  }, top);
  await page.waitForTimeout(260);
}

async function sectionTop(page) {
  return page.evaluate(() => {
    const section = document.querySelector("[data-service-proof]");
    if (!section) return null;
    const rect = section.getBoundingClientRect();
    return {
      top: Math.round(rect.top + window.scrollY),
      height: Math.round(rect.height),
      max: document.documentElement.scrollHeight - window.innerHeight,
    };
  });
}

async function readProof(page) {
  return page.evaluate(() => {
    const section = document.querySelector("[data-service-proof]");
    const inner = document.querySelector("[data-proof-inner]");
    const grid = document.querySelector("[data-proof-grid]");
    const lead = document.querySelector('[data-proof-column="lead"]');
    const aside = document.querySelector('[data-proof-column="aside"]');
    const items = Array.from(document.querySelectorAll("[data-proof-item]"));

    const box = (node) => {
      if (!node) return null;
      const rect = node.getBoundingClientRect();
      return {
        x: Math.round(rect.left),
        y: Math.round(rect.top),
        width: Math.round(rect.width),
        height: Math.round(rect.height),
        bottom: Math.round(rect.bottom),
        right: Math.round(rect.right),
      };
    };

    return {
      present: Boolean(section),
      section: box(section),
      inner: box(inner),
      grid: box(grid),
      lead: box(lead),
      aside: box(aside),
      items: items.map((item) => {
        const link = item.querySelector("[data-proof-link]");
        const frame = item.querySelector("[data-proof-frame]");
        const image = item.querySelector("[data-proof-image]");
        const meta = item.querySelector("[data-proof-meta]");
        const caption = item.querySelector("[data-proof-caption]");
        const arrow = item.querySelector("[data-proof-arrow]");
        const name = item.querySelector("[data-proof-name]");
        const src = image?.getAttribute("src") || "";
        let decoded = src;
        try {
          decoded = decodeURIComponent(src);
        } catch {}
        return {
          slug: item.getAttribute("data-proof-slug"),
          variant: item.getAttribute("data-proof-variant"),
          order: item.getAttribute("data-proof-order"),
          direction: item.getAttribute("data-proof-direction"),
          box: box(item),
          frame: box(frame),
          image: box(image),
          meta: box(meta),
          name: name?.textContent?.trim() || "",
          expertise:
            item.querySelector("[data-proof-expertise]")?.textContent?.trim() ||
            "",
          caption: caption?.textContent?.trim() || "",
          href: link?.getAttribute("href") || "",
          ariaLabel: link?.getAttribute("aria-label") || "",
          linkCount: item.querySelectorAll("a").length,
          nestedInteractive: link
            ? link.querySelectorAll(
                "a, button, input, select, textarea, [role='button']",
              ).length
            : -1,
          src,
          decodedSrc: decoded,
          imageLoaded: Boolean(
            image instanceof HTMLImageElement &&
              image.complete &&
              image.naturalWidth > 0,
          ),
          attrWidth: image?.getAttribute("width") || "",
          attrHeight: image?.getAttribute("height") || "",
          naturalWidth: image instanceof HTMLImageElement ? image.naturalWidth : 0,
          naturalHeight:
            image instanceof HTMLImageElement ? image.naturalHeight : 0,
          clipPath: frame ? getComputedStyle(frame).clipPath : "",
          metaOpacity: meta ? getComputedStyle(meta).opacity : "",
          captionHeight: caption ? caption.getBoundingClientRect().height : 0,
          captionClipped: caption
            ? caption.scrollHeight > caption.clientHeight + 1
            : true,
          nameColor: name ? getComputedStyle(name).color : "",
          arrowTransform: arrow ? getComputedStyle(arrow).transform : "",
          imageTransform: image ? getComputedStyle(image).transform : "",
          focusOutline: link
            ? `${getComputedStyle(link).outlineStyle}/${getComputedStyle(link).outlineWidth}`
            : "",
        };
      }),
      ctaHref:
        document.querySelector("[data-proof-cta]")?.getAttribute("href") || "",
      ctaText:
        document
          .querySelector("[data-proof-cta]")
          ?.textContent?.trim() || "",
      eyebrow:
        document.querySelector("[data-proof-eyebrow]")?.textContent?.trim() ||
        "",
      heading:
        document.querySelector("[data-proof-title]")?.textContent?.trim() || "",
      support:
        document.querySelector("[data-proof-support]")?.textContent?.trim() ||
        "",
      h2: section?.querySelectorAll("h2").length ?? 0,
      h3: section?.querySelectorAll("h3").length ?? 0,
      linkTotal: section?.querySelectorAll("a").length ?? 0,
      proofText: section?.innerText?.trim() || "",
      background: section ? getComputedStyle(section).backgroundColor : "",
      expertiseColor: (() => {
        const node = document.querySelector("[data-proof-expertise]");
        return node ? getComputedStyle(node).color : "";
      })(),
      headingColor: (() => {
        const node = document.querySelector("[data-proof-name]");
        return node ? getComputedStyle(node).color : "";
      })(),
      overflow: document.documentElement.scrollWidth - window.innerWidth,
      scrollY: Math.round(window.scrollY),
      triggerCount: window.__serviceProof?.triggers?.() ?? null,
      triggerTotal: window.__serviceProof?.total?.() ?? null,
      proofTriggers: (() => {
        if (!window.__serviceProof) return null;
        return window.__serviceProof.triggers();
      })(),
    };
  });
}

function matrixScale(transform) {
  if (!transform || transform === "none") return 1;
  const match = transform.match(/matrix\(([^)]+)\)/);
  if (!match) return 1;
  const values = match[1].split(",").map(Number);
  return Math.hypot(values[0], values[1]);
}

/* --------------------------------------------------------------- structure */

async function runStructure(browser) {
  const tag = "structure";
  const view = await openPath(browser, "/services", { settle: 1200 });
  const { page, errors } = view;

  check(view.status === 200, `${tag}: status ${view.status}`);
  const state = await readProof(page);

  check(state.present, `${tag}: section missing`);
  check(state.h2 === 1, `${tag}: section h2 ${state.h2}`);
  check(state.h3 === 3, `${tag}: project h3 ${state.h3}`);
  check(state.eyebrow === EYEBROW, `${tag}: eyebrow "${state.eyebrow}"`);
  check(state.heading === HEADING, `${tag}: heading "${state.heading}"`);
  check(state.support === SUPPORT, `${tag}: support "${state.support}"`);
  check(state.ctaText === CTA, `${tag}: cta "${state.ctaText}"`);
  check(state.ctaHref === "/work", `${tag}: cta href ${state.ctaHref}`);
  check(state.items.length === 3, `${tag}: items ${state.items.length}`);
  check(state.linkTotal === 4, `${tag}: section links ${state.linkTotal}`);

  const order = await page.evaluate(() => {
    const proof = document.querySelector("[data-service-proof]");
    const process = document.querySelector("[data-service-process]");
    const footer = document.querySelector("[data-footer]");
    const hero = document.querySelector("[data-svc-hero]");
    const chapters = document.querySelector("[data-svc-chapters]");
    if (!proof || !process || !footer || !hero || !chapters) return null;
    const p = proof.getBoundingClientRect();
    const pr = process.getBoundingClientRect();
    const f = footer.getBoundingClientRect();
    const h = hero.getBoundingClientRect();
    const c = chapters.getBoundingClientRect();
    return {
      heroFirst: h.top < c.top,
      chaptersBeforeProcess: c.bottom <= pr.top + 1,
      processBeforeProof: pr.bottom <= p.top + 1,
      proofBeforeFooter: p.bottom <= f.top + 1,
      headerSurface: proof.getAttribute("data-header-surface"),
      chapterCapabilities: document.querySelectorAll("[data-svc-cap-item]").length,
      processStages: document.querySelectorAll("[data-proc-static-stage]").length,
      processTrigger: window.__serviceProcess?.triggers?.() ?? null,
    };
  });

  check(Boolean(order), `${tag}: section order could not be measured`);
  if (order) {
    check(order.heroFirst, `${tag}: hero no longer first`);
    check(order.chaptersBeforeProcess, `${tag}: chapters/process order`);
    check(order.processBeforeProof, `${tag}: proof not after process`);
    check(order.proofBeforeFooter, `${tag}: proof not before footer`);
    check(
      order.headerSurface === "inherit",
      `${tag}: header surface ${order.headerSurface}`,
    );
    check(
      order.chapterCapabilities === 16,
      `${tag}: published capabilities ${order.chapterCapabilities}`,
    );
    check(
      order.processStages === 5,
      `${tag}: process stages ${order.processStages}`,
    );
  }

  results.structure = {
    eyebrow: state.eyebrow,
    heading: state.heading,
    support: state.support,
    cta: state.ctaText,
    items: state.items.length,
    links: state.linkTotal,
    h2: state.h2,
    h3: state.h3,
    order,
  };
  check(errors.length === 0, `${tag}: console errors ${errors.join(" | ")}`);
  await view.context.close();
}

/* ---------------------------------------------------------- identity/claims */

async function runIdentity(browser) {
  const tag = "identity";
  const view = await openPath(browser, "/services", { settle: 1200 });
  const { page } = view;

  // Bring the lazy covers into view so natural dimensions are measurable.
  const top = await sectionTop(page);
  await scrollTo(page, Math.max(0, top.top - 60));
  await page.waitForTimeout(1400);
  const state = await readProof(page);

  PROJECTS.forEach((expected, index) => {
    const item = state.items[index];
    if (!item) {
      check(false, `${tag}: missing project ${expected.slug}`);
      return;
    }
    check(item.slug === expected.slug, `${tag}: slug ${item.slug}`);
    check(item.order === String(index + 1), `${tag}: order ${item.order}`);
    check(item.variant === expected.variant, `${tag}: variant ${item.variant}`);
    check(
      item.direction === ["left", "right", "bottom"][index],
      `${tag}: entrance direction ${item.direction}`,
    );
    check(item.name === expected.name, `${tag}: name ${item.name}`);
    check(
      item.expertise === expected.expertise,
      `${tag}: expertise "${item.expertise}"`,
    );
    check(item.href === expected.href, `${tag}: href ${item.href}`);
    check(
      item.ariaLabel === `View ${expected.name} project`,
      `${tag}: aria-label ${item.ariaLabel}`,
    );
    check(item.linkCount === 1, `${tag}: links in ${item.slug} ${item.linkCount}`);
    check(
      item.nestedInteractive === 0,
      `${tag}: nested interactive in ${item.slug} ${item.nestedInteractive}`,
    );
    check(item.caption.length > 40, `${tag}: caption too short ${item.slug}`);
    check(item.imageLoaded, `${tag}: artwork not loaded ${item.slug}`);
    check(
      Number(item.attrWidth) === expected.width &&
        Number(item.attrHeight) === expected.height,
      `${tag}: artwork size ${item.attrWidth}x${item.attrHeight}`,
    );
    check(
      item.naturalWidth > 0 && item.naturalHeight > 0,
      `${tag}: optimized artwork missing ${item.slug}`,
    );
    check(
      item.decodedSrc.includes(`/work/${expected.slug}/cover.png`) &&
        item.decodedSrc.includes(REVISION),
      `${tag}: artwork source ${item.decodedSrc}`,
    );
  });

  // Native ratio: every canonical cover is square, so the rendered frame must
  // be square too (no crop into a shared cinematic frame).
  state.items.forEach((item) => {
    const ratio = item.frame.height / item.frame.width;
    check(
      Math.abs(ratio - 1) < 0.02,
      `${tag}: ${item.slug} frame ratio ${ratio.toFixed(3)}`,
    );
  });

  // No unsupported claim reaches the visible section.
  check(
    !/\d/.test(state.proofText),
    `${tag}: numeric claim in the section copy`,
  );
  check(
    !/\b(roi|metrics?|conversions?|engagement|followers|revenue|awards?|clients?|years?|cases?)\b/i.test(
      state.proofText,
    ),
    `${tag}: unsupported marketing claim in the section copy`,
  );

  // The pending capability boundary is untouched.
  const published = await page.evaluate(
    () => document.querySelectorAll("[data-svc-cap-item]").length,
  );
  check(published === 16, `${tag}: published capability rows ${published}`);

  results.identity = state.items.map((item) => ({
    slug: item.slug,
    name: item.name,
    expertise: item.expertise,
    href: item.href,
    variant: item.variant,
    asset: item.decodedSrc,
    natural: `${item.naturalWidth}x${item.naturalHeight}`,
    frame: `${item.frame.width}x${item.frame.height}`,
  }));
  await view.context.close();
}

/* ---------------------------------------------------------------- geometry */

async function runGeometry(browser) {
  const tag = "geometry";
  const view = await openPath(browser, "/services", { settle: 1300 });
  const { page } = view;

  const top = await sectionTop(page);
  await scrollTo(page, Math.max(0, top.top - 60));
  await page.waitForTimeout(1200);
  const state = await readProof(page);
  const pageHeight = await page.evaluate(
    () => document.documentElement.scrollHeight,
  );

  const lead = state.items.find((item) => item.variant === "dominant");
  const supports = state.items.filter((item) => item.variant === "support");

  check(state.overflow === 0, `${tag}: overflow ${state.overflow}`);
  check(
    state.inner.width >= 1180 && state.inner.width <= 1210,
    `${tag}: measure ${state.inner.width}`,
  );
  check(
    state.section.height >= 700 && state.section.height <= 1000,
    `${tag}: section height ${state.section.height}`,
  );
  check(Boolean(lead), `${tag}: dominant panel missing`);
  check(supports.length === 2, `${tag}: support panels ${supports.length}`);

  if (lead && supports.length === 2) {
    const leadShare = lead.frame.width / state.inner.width;
    check(
      leadShare >= 0.37 && leadShare <= 0.44,
      `${tag}: dominant share ${leadShare.toFixed(3)}`,
    );
    supports.forEach((item) => {
      const share = item.frame.width / state.inner.width;
      check(
        share >= 0.24 && share <= 0.31,
        `${tag}: ${item.slug} share ${share.toFixed(3)}`,
      );
      check(
        item.frame.height >= 270 && item.frame.height <= 400,
        `${tag}: ${item.slug} artwork height ${item.frame.height}`,
      );
    });
    check(
      lead.frame.height >= 400 && lead.frame.height <= 520,
      `${tag}: dominant artwork height ${lead.frame.height}`,
    );
    check(
      lead.frame.y === Math.min(...state.items.map((item) => item.frame.y)),
      `${tag}: dominant does not lead the composition`,
    );
    check(
      supports[1].frame.y > supports[0].frame.y + 24,
      `${tag}: supporting panels are not staggered (${supports[0].frame.y}/${supports[1].frame.y})`,
    );
    check(
      lead.box.right < supports[0].box.x,
      `${tag}: lead and aside columns overlap`,
    );
  }

  check(
    pageHeight > 10000,
    `${tag}: page height ${pageHeight} does not include the new section`,
  );

  results.geometry = {
    pageHeight,
    section: {
      top: top.top,
      height: top.height,
      measure: state.inner.width,
    },
    lead: lead
      ? {
          width: lead.frame.width,
          height: lead.frame.height,
          share: +(lead.frame.width / state.inner.width).toFixed(3),
        }
      : null,
    supports: supports.map((item) => ({
      slug: item.slug,
      width: item.frame.width,
      height: item.frame.height,
      share: +(item.frame.width / state.inner.width).toFixed(3),
      offset: item.frame.y - (lead ? lead.frame.y : item.frame.y),
    })),
    overflow: state.overflow,
  };
  await view.context.close();
}

/* ---------------------------------------------------------------- entrance */

async function runEntrance(browser) {
  const tag = "entrance";
  const view = await openPath(browser, "/services", { settle: 1500 });
  const { page } = view;

  const upfront = await page.evaluate(() => ({
    trigger: window.__serviceProof?.triggers?.() ?? null,
    total: window.__serviceProof?.total?.() ?? null,
    scrollY: Math.round(window.scrollY),
    frames: Array.from(
      document.querySelectorAll("[data-proof-frame]"),
    ).map((node) => getComputedStyle(node).clipPath),
    metas: Array.from(document.querySelectorAll("[data-proof-meta]")).map(
      (node) => getComputedStyle(node).opacity,
    ),
  }));

  const top = await sectionTop(page);
  await scrollTo(page, Math.max(0, top.top - 620));
  await page.waitForTimeout(400);
  await scrollTo(page, Math.max(0, top.top - 60));
  await page.waitForTimeout(1600);
  const state = await readProof(page);

  check(state.overflow === 0, `${tag}: overflow ${state.overflow}`);
  state.items.forEach((item) => {
    check(
      item.clipPath === "none" || item.clipPath === "inset(0px)",
      `${tag}: ${item.slug} still clipped (${item.clipPath})`,
    );
    check(
      item.metaOpacity === "1",
      `${tag}: ${item.slug} caption opacity ${item.metaOpacity}`,
    );
  });

  // Before the trigger, the entrance is staged (the section is below the fold).
  check(
    upfront.frames.every((clip) => clip !== "none"),
    `${tag}: entrance did not stage the below-fold artwork (${upfront.frames.join(" / ")})`,
  );
  check(
    upfront.metas.every((opacity) => Number(opacity) < 0.5),
    `${tag}: entrance did not stage the below-fold captions`,
  );

  if (upfront.trigger !== null) {
    check(upfront.trigger === 1, `${tag}: section triggers ${upfront.trigger}`);
    check(
      upfront.total === 11,
      `${tag}: total triggers ${upfront.total} (expected 10 existing + 1)`,
    );
  }

  results.entrance = {
    upfront,
    afterScroll: state.items.map((item) => ({
      slug: item.slug,
      clip: item.clipPath,
      opacity: item.metaOpacity,
    })),
  };
  await view.context.close();

  // A separate fresh page proves focus completes the entrance instead of
  // landing on hidden copy. Focusing scrolls the browser to the section; the
  // contract is that the card is complete by the time focus arrives.
  const focusView = await openPath(browser, "/services", { settle: 1500 });
  const focusPage = focusView.page;
  await focusPage.evaluate(() => {
    document
      .querySelector('[data-proof-slug="right-sight"] [data-proof-link]')
      ?.focus();
  });
  await focusPage.waitForTimeout(1100);
  const afterFocus = await focusPage.evaluate(() => {
    const meta = document.querySelector(
      '[data-proof-slug="right-sight"] [data-proof-meta]',
    );
    const frame = document.querySelector(
      '[data-proof-slug="right-sight"] [data-proof-frame]',
    );
    const link = document.querySelector(
      '[data-proof-slug="right-sight"] [data-proof-link]',
    );
    const style = link ? getComputedStyle(link) : null;
    return {
      opacity: meta ? getComputedStyle(meta).opacity : "",
      clip: frame ? getComputedStyle(frame).clipPath : "",
      focused: document.activeElement?.getAttribute("aria-label") || "",
      outline: style ? `${style.outlineStyle}/${style.outlineWidth}` : "",
      focusVisible: link ? link.matches(":focus-visible") : false,
    };
  });

  check(
    afterFocus.opacity === "1",
    `${tag}: focus left the caption hidden (${afterFocus.opacity})`,
  );
  check(
    afterFocus.clip === "none" || afterFocus.clip === "inset(0px)",
    `${tag}: focus left the artwork clipped (${afterFocus.clip})`,
  );
  check(
    afterFocus.focused === "View Right Sight project",
    `${tag}: focus target ${afterFocus.focused}`,
  );

  results.entrance.focusReveal = afterFocus;
  await focusView.context.close();
}

/* ------------------------------------------------------------------- hover */

async function runHover(browser) {
  const tag = "hover";
  const view = await openPath(browser, "/services", { settle: 1200 });
  const { page } = view;

  const top = await sectionTop(page);
  await scrollTo(page, Math.max(0, top.top - 60));
  await page.waitForTimeout(1400);

  const before = await page.evaluate(() => {
    const frame = document.querySelector(
      '[data-proof-slug="right-sight"] [data-proof-frame]',
    );
    const rect = frame.getBoundingClientRect();
    return {
      frame: {
        x: rect.x,
        y: rect.y,
        absX: rect.x + window.scrollX,
        absY: rect.y + window.scrollY,
        width: rect.width,
        height: rect.height,
      },
      scrollY: Math.round(window.scrollY),
    };
  });

  await page.hover('[data-proof-slug="right-sight"] [data-proof-link]');
  await page.waitForTimeout(800);

  const hovered = await page.evaluate(() => {
    const frame = document.querySelector(
      '[data-proof-slug="right-sight"] [data-proof-frame]',
    );
    const image = document.querySelector(
      '[data-proof-slug="right-sight"] [data-proof-image]',
    );
    const name = document.querySelector(
      '[data-proof-slug="right-sight"] [data-proof-name]',
    );
    const arrow = document.querySelector(
      '[data-proof-slug="right-sight"] [data-proof-arrow]',
    );
    const rect = frame.getBoundingClientRect();
    return {
      frame: {
        x: rect.x,
        y: rect.y,
        absX: rect.x + window.scrollX,
        absY: rect.y + window.scrollY,
        width: rect.width,
        height: rect.height,
      },
      scrollY: Math.round(window.scrollY),
      transform: image ? getComputedStyle(image).transform : "",
      nameColor: name ? getComputedStyle(name).color : "",
      arrowTransform: arrow ? getComputedStyle(arrow).transform : "",
    };
  });

  const hoverScale = matrixScale(hovered.transform);
  check(hoverScale > 1.03, `${tag}: image scale ${hoverScale.toFixed(3)}`);
  check(hoverScale < 1.06, `${tag}: image scale too strong ${hoverScale.toFixed(3)}`);
  check(
    Math.abs(hovered.frame.absX - before.frame.absX) < 1 &&
      Math.abs(hovered.frame.absY - before.frame.absY) < 1 &&
      Math.abs(hovered.frame.width - before.frame.width) < 1,
    `${tag}: frame moved on hover (${before.frame.absX},${before.frame.absY} -> ${hovered.frame.absX},${hovered.frame.absY})`,
  );
  check(
    hovered.arrowTransform !== "none",
    `${tag}: arrow did not move (${hovered.arrowTransform})`,
  );
  check(
    hovered.nameColor === "rgb(217, 20, 56)" ||
      hovered.nameColor === "rgb(255, 28, 67)",
    `${tag}: coral accent missing (${hovered.nameColor})`,
  );

  await page.mouse.move(4, 4);
  await page.waitForTimeout(950);
  const recovered = await page.evaluate(() => {
    const image = document.querySelector(
      '[data-proof-slug="right-sight"] [data-proof-image]',
    );
    return image ? getComputedStyle(image).transform : "";
  });
  const recoveredScale = matrixScale(recovered);
  check(
    Math.abs(recoveredScale - 1) < 0.001,
    `${tag}: hover did not recover (${recoveredScale.toFixed(3)})`,
  );

  results.hover = {
    frame: hovered.frame,
    hoverScale: +hoverScale.toFixed(3),
    recoveredScale: +recoveredScale.toFixed(3),
    arrowTransform: hovered.arrowTransform,
    nameColor: hovered.nameColor,
  };
  await view.context.close();
}

/* ---------------------------------------------------------------- keyboard */

async function runKeyboard(browser) {
  const tag = "keyboard";
  const view = await openPath(browser, "/services", { settle: 1200 });
  const { page } = view;

  const top = await sectionTop(page);
  await scrollTo(page, Math.max(0, top.top - 40));
  await page.waitForTimeout(1300);

  // The proof CTA is the last link in the section; Shift+Tab reaches the last
  // project link with a genuine keyboard interaction.
  await page.focus("[data-proof-cta]");
  const ctaOutline = await page.evaluate(() => {
    const cta = document.querySelector("[data-proof-cta]");
    const style = cta ? getComputedStyle(cta) : null;
    return style ? `${style.outlineStyle}/${style.outlineWidth}` : "";
  });
  check(
    ctaOutline.startsWith("solid") && !ctaOutline.endsWith("/0px"),
    `${tag}: cta has no visible focus (${ctaOutline})`,
  );

  await page.keyboard.press("Shift+Tab");
  await page.waitForTimeout(300);
  const state = await page.evaluate(() => {
    const active = document.activeElement;
    const link = active?.closest("[data-proof-link]");
    const style = active ? getComputedStyle(active) : null;
    return {
      isProofLink: Boolean(link),
      slug: link?.closest("[data-proof-item]")?.getAttribute("data-proof-slug"),
      outline: style ? `${style.outlineStyle}/${style.outlineWidth}` : "",
      focusVisible: active ? active.matches(":focus-visible") : false,
      href: active?.getAttribute("href") || "",
    };
  });

  check(state.isProofLink, `${tag}: Shift+Tab did not reach a project link`);
  check(state.focusVisible, `${tag}: project link not focus-visible`);
  check(
    state.outline.startsWith("solid") && !state.outline.endsWith("/0px"),
    `${tag}: project link has no visible focus (${state.outline})`,
  );
  check(state.href.startsWith("/work/"), `${tag}: focused href ${state.href}`);

  // Every essential interactive target is reachable.
  const reachable = await page.evaluate(() => {
    const nodes = Array.from(
      document.querySelectorAll("[data-service-proof] a"),
    );
    return nodes.map((node) => ({
      href: node.getAttribute("href"),
      tabIndex: node.tabIndex,
      visible:
        node.getBoundingClientRect().width > 0 &&
        getComputedStyle(node).visibility !== "hidden" &&
        getComputedStyle(node).display !== "none",
    }));
  });
  check(reachable.length === 4, `${tag}: reachable links ${reachable.length}`);
  check(
    reachable.every((item) => item.tabIndex >= 0 && item.visible),
    `${tag}: a section link is not reachable`,
  );

  results.keyboard = { ctaOutline, focused: state, reachable };
  await view.context.close();
}

/* -------------------------------------------------------------------- links */

async function runLinks(browser) {
  const tag = "links";
  const view = await openPath(browser, "/services", { settle: 900 });
  const { page } = view;

  for (const project of PROJECTS) {
    const response = await page.goto(new URL(project.href, BASE).href, {
      waitUntil: "domcontentloaded",
    });
    check(
      response?.status() === 200,
      `${tag}: ${project.href} status ${response?.status()}`,
    );
    await page.waitForTimeout(200);
    const heading = await page.evaluate(
      () => document.querySelector("h1")?.textContent?.trim() || "",
    );
    check(
      heading.toLowerCase().includes(project.name.toLowerCase()),
      `${tag}: ${project.href} heading "${heading}"`,
    );
  }

  const cta = await page.goto(new URL("/work", BASE).href, {
    waitUntil: "domcontentloaded",
  });
  check(cta?.status() === 200, `${tag}: /work status ${cta?.status()}`);

  results.links = PROJECTS.map((project) => project.href).concat("/work");
  await view.context.close();
}

/* ------------------------------------------------------------------- themes */

async function runThemes(browser) {
  const tag = "themes";
  const read = async (scheme) => {
    const view = await openPath(browser, "/services", {
      settle: 1200,
      colorScheme: scheme,
    });
    const top = await sectionTop(view.page);
    await scrollTo(view.page, Math.max(0, top.top - 40));
    await view.page.waitForTimeout(1200);
    const state = await readProof(view.page);
    const theme = await view.page.evaluate(() => ({
      dark: document.documentElement.classList.contains("dark"),
      theme: document.documentElement.style.colorScheme,
    }));
    await view.context.close();
    return { ...state, theme };
  };

  const light = await read("light");
  const dark = await read("dark");

  check(!light.theme.dark, `${tag}: light mode is dark`);
  check(dark.theme.dark, `${tag}: dark mode is not dark`);
  check(
    light.background === "rgb(255, 255, 255)",
    `${tag}: light surface ${light.background}`,
  );
  check(
    dark.background === "rgb(21, 14, 52)",
    `${tag}: dark surface ${dark.background}`,
  );
  check(
    light.headingColor === "rgb(21, 14, 52)",
    `${tag}: light heading ${light.headingColor}`,
  );
  check(
    dark.headingColor === "rgb(255, 255, 255)",
    `${tag}: dark heading ${dark.headingColor}`,
  );
  check(
    light.expertiseColor === "rgb(217, 20, 56)",
    `${tag}: light coral text ${light.expertiseColor}`,
  );
  check(
    dark.expertiseColor === "rgb(255, 28, 67)",
    `${tag}: dark coral text ${dark.expertiseColor}`,
  );

  results.themes = {
    light: {
      surface: light.background,
      heading: light.headingColor,
      accent: light.expertiseColor,
      darkClass: light.theme.dark,
    },
    dark: {
      surface: dark.background,
      heading: dark.headingColor,
      accent: dark.expertiseColor,
      darkClass: dark.theme.dark,
    },
  };
}

/* --------------------------------------------------------------- responsive */

async function runResponsive(browser) {
  const tag = "responsive";
  const widths = [1440, 1280, 1024, 834, 768, 640, 430, 390, 320];
  const matrix = [];

  for (const width of widths) {
    const view = await openPath(browser, "/services", {
      viewport: { width, height: 900 },
      settle: 1100,
      hasTouch: width < 768,
    });
    const { page } = view;
    const top = await sectionTop(page);
    await scrollTo(page, Math.max(0, top.top - 40));
    await page.waitForTimeout(1100);
    const state = await readProof(page);

    const lead = state.items.find((item) => item.variant === "dominant");
    const supports = state.items.filter((item) => item.variant === "support");
    const sameColumn =
      lead && supports[0] ? lead.box.right <= supports[0].box.x + 1 : false;
    const stacked =
      lead && supports[0] ? lead.box.bottom <= supports[0].box.y + 1 : false;

    if (width >= 1024) {
      check(sameColumn, `${tag} ${width}: lead/aside are not side by side`);
    } else if (width >= 640) {
      check(sameColumn, `${tag} ${width}: tablet columns collapsed`);
    } else {
      check(stacked, `${tag} ${width}: mobile is not one column`);
    }

    check(state.overflow === 0, `${tag} ${width}: overflow ${state.overflow}`);
    check(state.items.length === 3, `${tag} ${width}: items ${state.items.length}`);
    state.items.forEach((item) => {
      check(
        item.frame.width > 100,
        `${tag} ${width}: ${item.slug} frame ${item.frame.width}`,
      );
      check(
        Math.abs(item.frame.height / item.frame.width - 1) < 0.02,
        `${tag} ${width}: ${item.slug} artwork distorted`,
      );
      check(
        item.captionHeight > 0 && !item.captionClipped,
        `${tag} ${width}: ${item.slug} caption clipped`,
      );
    });

    matrix.push({
      width,
      section: state.section.height,
      leadWidth: lead?.frame.width ?? 0,
      supportWidth: supports[0]?.frame.width ?? 0,
      sameColumn,
      stacked,
      overflow: state.overflow,
    });

    if (width === 390) {
      // One tap on a touch device reaches the canonical project.
      await page.tap('[data-proof-slug="dipakkhik"] [data-proof-link]');
      await page.waitForURL("**/work/dipakkhik", { timeout: 45000 });
      await page.waitForTimeout(900);
      const heading = await page.evaluate(
        () => document.querySelector("h1")?.textContent?.trim() || "",
      );
      check(
        heading.toLowerCase().includes("dipakkhik"),
        `${tag} 390: tap destination heading "${heading}"`,
      );
      matrix[matrix.length - 1].tapDestination = "/work/dipakkhik";
    }

    await view.context.close();
  }

  results.responsive = matrix;
}

/* -------------------------------------------------------------- a11y modes */

async function runReduced(browser) {
  const tag = "reduced";
  const view = await openPath(browser, "/services", {
    reduced: true,
    settle: 1100,
  });
  const { page } = view;
  const top = await sectionTop(page);
  await scrollTo(page, Math.max(0, top.top - 40));
  await page.waitForTimeout(600);
  const state = await readProof(page);

  check(state.overflow === 0, `${tag}: overflow ${state.overflow}`);
  check(state.items.length === 3, `${tag}: items ${state.items.length}`);
  state.items.forEach((item) => {
    check(
      item.clipPath === "none",
      `${tag}: ${item.slug} clipped (${item.clipPath})`,
    );
    check(
      item.metaOpacity === "1",
      `${tag}: ${item.slug} hidden (${item.metaOpacity})`,
    );
    check(item.captionHeight > 0, `${tag}: ${item.slug} caption missing`);
  });
  if (state.proofTriggers !== null) {
    check(
      state.proofTriggers === 0,
      `${tag}: reduced motion created ${state.proofTriggers} trigger(s)`,
    );
  }

  results.reduced = {
    triggers: state.proofTriggers,
    items: state.items.map((item) => ({
      slug: item.slug,
      clip: item.clipPath,
      opacity: item.metaOpacity,
    })),
  };
  await view.context.close();
}

async function runNoJS(browser) {
  const tag = "no-js";
  const view = await openPath(browser, "/services", {
    javaScriptEnabled: false,
    settle: 900,
  });
  const { page } = view;

  const top = await page.evaluate(() => {
    const node = document.querySelector("[data-service-proof]");
    if (!node) return null;
    const rect = node.getBoundingClientRect();
    return Math.round(rect.top + window.scrollY);
  });
  check(top !== null, `${tag}: section missing`);
  if (top !== null) {
    await page.evaluate((value) => window.scrollTo(0, value - 40), top);
    await page.waitForTimeout(500);
  }

  const state = await readProof(page);
  check(state.items.length === 3, `${tag}: items ${state.items.length}`);
  state.items.forEach((item) => {
    check(
      item.name.length > 0 && item.caption.length > 40,
      `${tag}: ${item.slug} copy missing`,
    );
    check(
      item.href.startsWith("/work/"),
      `${tag}: ${item.slug} link missing`,
    );
    check(
      item.clipPath === "none" || item.clipPath === "",
      `${tag}: ${item.slug} clipped without JS (${item.clipPath})`,
    );
    check(item.frame.width > 100, `${tag}: ${item.slug} artwork missing`);
  });
  check(state.overflow === 0, `${tag}: overflow ${state.overflow}`);
  check(state.ctaHref === "/work", `${tag}: cta missing`);

  results.nojs = {
    items: state.items.map((item) => ({
      slug: item.slug,
      href: item.href,
      frame: item.frame.width,
    })),
    cta: state.ctaHref,
  };
  await view.context.close();
}

async function runEnlarged(browser) {
  const tag = "enlarged";
  const matrix = [];

  for (const config of [
    { width: 1440, height: 900, fontSize: 24 },
    { width: 1440, height: 900, fontSize: 32 },
    { width: 390, height: 844, fontSize: 24 },
    { width: 390, height: 844, fontSize: 32 },
  ]) {
    const view = await openPath(browser, "/services", {
      viewport: { width: config.width, height: config.height },
      fontSize: config.fontSize,
      settle: 1100,
    });
    const { page } = view;
    const top = await sectionTop(page);
    await scrollTo(page, Math.max(0, top.top - 40));
    await page.waitForTimeout(1100);
    const state = await readProof(page);

    check(
      state.overflow === 0,
      `${tag} ${config.width}/${config.fontSize}: overflow ${state.overflow}`,
    );
    state.items.forEach((item) => {
      check(
        !item.captionClipped,
        `${tag} ${config.width}/${config.fontSize}: ${item.slug} caption clipped`,
      );
      check(
        item.frame.width > 80,
        `${tag} ${config.width}/${config.fontSize}: ${item.slug} artwork`,
      );
    });
    matrix.push({
      width: config.width,
      fontSize: config.fontSize,
      section: state.section.height,
      overflow: state.overflow,
    });
    await view.context.close();
  }

  results.enlarged = matrix;
}

async function runPrint(browser) {
  const tag = "print";
  const view = await openPath(browser, "/services", { settle: 1200 });
  const { page } = view;

  const top = await sectionTop(page);
  await scrollTo(page, Math.max(0, top.top - 40));
  await page.waitForTimeout(1200);
  await page.emulateMedia({ media: "print" });
  await page.waitForTimeout(400);

  const state = await page.evaluate(() => {
    const section = document.querySelector("[data-service-proof]");
    const items = Array.from(document.querySelectorAll("[data-proof-item]"));
    return {
      background: section ? getComputedStyle(section).backgroundColor : "",
      ink: section ? getComputedStyle(section).color : "",
      items: items.map((item) => {
        const name = item.querySelector("[data-proof-name]");
        const caption = item.querySelector("[data-proof-caption]");
        const image = item.querySelector("[data-proof-image]");
        const frame = item.querySelector("[data-proof-frame]");
        return {
          slug: item.getAttribute("data-proof-slug"),
          name: name?.textContent?.trim() || "",
          caption: caption?.textContent?.trim() || "",
          clip: frame ? getComputedStyle(frame).clipPath : "",
          loaded: Boolean(
            image instanceof HTMLImageElement &&
              image.complete &&
              image.naturalWidth > 0,
          ),
          width: frame?.getBoundingClientRect().width ?? 0,
        };
      }),
      overflow: document.documentElement.scrollWidth - window.innerWidth,
    };
  });

  check(state.background === "rgb(255, 255, 255)", `${tag}: surface ${state.background}`);
  check(state.ink === "rgb(21, 14, 52)", `${tag}: ink ${state.ink}`);
  state.items.forEach((item) => {
    check(item.name.length > 0, `${tag}: ${item.slug} title missing`);
    check(item.caption.length > 40, `${tag}: ${item.slug} caption missing`);
    check(item.clip === "none", `${tag}: ${item.slug} clipped in print`);
    check(item.loaded, `${tag}: ${item.slug} artwork not loaded for print`);
    check(item.width > 100, `${tag}: ${item.slug} frame ${item.width}`);
  });
  check(state.overflow === 0, `${tag}: overflow ${state.overflow}`);

  results.print = state;
  await view.context.close();
}

/* --------------------------------------------------------------- lifecycle */

async function runLifecycle(browser) {
  const tag = "lifecycle";
  const view = await openPath(browser, "/services", { settle: 1200 });
  const { page, errors } = view;

  const initial = await page.evaluate(() => ({
    available: Boolean(window.__serviceProof),
    triggers: window.__serviceProof?.triggers?.() ?? null,
    total: window.__serviceProof?.total?.() ?? null,
  }));

  if (!initial.available) {
    console.log(`${tag}: development hook absent; lifecycle skipped`);
    results.lifecycle = { available: false };
    await view.context.close();
    return;
  }

  check(initial.triggers === 1, `${tag}: initial triggers ${initial.triggers}`);
  check(initial.total === 11, `${tag}: initial total ${initial.total}`);

  // A real client-side route change unmounts the section and its trigger. The
  // home destination is used so Back restores the top of /services, where the
  // chapter triggers legitimately mount again.
  await page.locator('header a[href="/"]').first().click();
  await page.waitForURL((url) => new URL(url).pathname === "/", {
    timeout: 120000,
  });
  // Next 16 keeps the previous route tree mounted but hidden (`display:none`)
  // for instant Back. The cleanup contract is therefore "no visible section and
  // no live section hook", not "no node anywhere in the document".
  await page.waitForFunction(
    () =>
      !Array.from(document.querySelectorAll("[data-service-proof]")).some(
        (node) => node.getClientRects().length > 0,
      ),
    null,
    { timeout: 120000 },
  );
  await page.waitForTimeout(800);
  const left = await page.evaluate(() => {
    const nodes = Array.from(
      document.querySelectorAll("[data-service-proof]"),
    );
    return {
      available: typeof window.__serviceProof !== "undefined",
      proof: nodes.length,
      visible: nodes.filter((node) => node.getClientRects().length > 0).length,
      cachedHidden: nodes.every((node) => node.getClientRects().length === 0),
    };
  });
  check(!left.available, `${tag}: hook survived navigation`);
  check(left.visible === 0, `${tag}: visible section survived navigation`);
  check(
    left.proof === 0 || left.cachedHidden,
    `${tag}: cached section is not hidden`,
  );

  await page.goBack({ waitUntil: "networkidle" });
  await page.waitForFunction(
    () =>
      Array.from(document.querySelectorAll("[data-service-proof]")).filter(
        (node) => node.getClientRects().length > 0,
      ).length === 1,
    null,
    { timeout: 120000 },
  );
  await page.waitForTimeout(1600);
  const back = await page.evaluate(() => {
    const nodes = Array.from(
      document.querySelectorAll("[data-service-proof]"),
    );
    const visible = nodes.filter((node) => node.getClientRects().length > 0);
    return {
      available: Boolean(window.__serviceProof),
      sections: nodes.length,
      visibleSections: visible.length,
      items: visible[0]?.querySelectorAll("[data-proof-item]").length ?? 0,
      triggers: window.__serviceProof?.triggers?.() ?? null,
      total: window.__serviceProof?.total?.() ?? null,
    };
  });
  check(back.available, `${tag}: hook missing after Back`);
  check(back.visibleSections === 1, `${tag}: visible sections ${back.visibleSections}`);
  check(back.items === 3, `${tag}: items ${back.items}`);
  check(back.triggers === 1, `${tag}: triggers after Back ${back.triggers}`);
  check(back.total === 11, `${tag}: total after Back ${back.total}`);
  check(errors.length === 0, `${tag}: console errors ${errors.join(" | ")}`);

  results.lifecycle = { initial, left, back };
  await view.context.close();
}

/* ------------------------------------------------------------- performance */

async function runPerformance(browser) {
  const tag = "perf";
  const view = await openPath(browser, "/services", { settle: 1200 });
  const { page } = view;

  const top = await sectionTop(page);
  const from = Math.max(0, top.top - 300);
  const to = Math.min(top.max, top.top + top.height + 200);

  // Warm the lazy covers before sampling so the measurement reflects the
  // interaction, not the one-time image fetch and decode.
  await scrollTo(page, Math.max(0, top.top - 60));
  await page.waitForTimeout(1600);
  await scrollTo(page, from);
  await page.waitForTimeout(600);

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

  results.performance = {
    pageHeight: top.max + 900,
    sectionHeight: top.height,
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
  await view.context.close();
}

/* ------------------------------------------------------------------ evidence */

async function runEvidence(browser) {
  const context = await browser.newContext({
    viewport: { width: 1440, height: 1050 },
    deviceScaleFactor: 1,
    colorScheme: "dark",
    reducedMotion: "no-preference",
  });
  const page = await context.newPage();
  await page.goto(new URL("/services", BASE).href, {
    waitUntil: "networkidle",
  });
  await page.waitForTimeout(1400);

  const top = await sectionTop(page);
  await scrollTo(page, Math.max(0, top.top - 70));
  await page.waitForTimeout(1600);
  await page.screenshot({ path: path.join(OUT, "desktop-dark.png") });

  await page.emulateMedia({ colorScheme: "light" });
  await page.waitForTimeout(600);
  await page.screenshot({ path: path.join(OUT, "desktop-light.png") });
  await page.emulateMedia({ colorScheme: "dark" });
  await page.waitForTimeout(300);

  await page.hover('[data-proof-slug="right-sight"] [data-proof-link]');
  await page.waitForTimeout(800);
  await page.screenshot({ path: path.join(OUT, "hover.png") });

  await page.mouse.move(4, 4);
  await page.waitForTimeout(900);
  await page.focus("[data-proof-cta]");
  await page.keyboard.press("Shift+Tab");
  await page.waitForTimeout(500);
  await page.screenshot({ path: path.join(OUT, "keyboard-focus.png") });

  await page.evaluate(() => {
    const target = document.querySelector("[data-proof-cta]");
    if (target) target.blur();
  });
  await context.close();

  // Tablet and mobile evidence.
  for (const [name, config] of [
    ["tablet", { width: 834, height: 1112 }],
    ["mobile", { width: 390, height: 844 }],
  ]) {
    const view = await openPath(browser, "/services", {
      viewport: config,
      settle: 1200,
      hasTouch: true,
    });
    const section = await sectionTop(view.page);
    await scrollTo(view.page, Math.max(0, section.top - 30));
    await view.page.waitForTimeout(1400);
    await view.page.screenshot({ path: path.join(OUT, `${name}.png`) });
    await view.context.close();
  }

  // Reduced motion and no-JS evidence.
  for (const [name, options] of [
    ["reduced-motion", { reduced: true }],
    ["no-javascript", { javaScriptEnabled: false }],
  ]) {
    const view = await openPath(browser, "/services", {
      viewport: { width: 1440, height: 1050 },
      settle: 1000,
      ...options,
    });
    const section = await view.page.evaluate(() => {
      const node = document.querySelector("[data-service-proof]");
      if (!node) return null;
      return Math.round(node.getBoundingClientRect().top + window.scrollY);
    });
    if (section !== null) {
      await view.page.evaluate(
        (value) => window.scrollTo(0, value - 70),
        section,
      );
    }
    await view.page.waitForTimeout(700);
    await view.page.screenshot({ path: path.join(OUT, `${name}.png`) });
    await view.context.close();
  }

  if (!FFMPEG || !fs.existsSync(FFMPEG)) {
    console.log("SKIP recording: set FFMPEG_PATH to a full ffmpeg build");
    results.recording = { skipped: true };
    return;
  }

  const framesDir = path.join(OUT, "frames-proof");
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
  await rec.waitForTimeout(1400);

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

  const processTop = await rec.evaluate(() => {
    const node = document.querySelector("[data-service-process]");
    return Math.round(node.getBoundingClientRect().top + window.scrollY);
  });
  const proofTop = await rec.evaluate(() => {
    const node = document.querySelector("[data-service-proof]");
    return Math.round(node.getBoundingClientRect().top + window.scrollY);
  });

  // Creative Thread, then the transition into Expertise in Action.
  await scrollTo(rec, Math.max(0, processTop - 120));
  await capture(10);
  for (let step = 0; step <= 14; step += 1) {
    const target = processTop - 120 + ((proofTop - processTop) * step) / 14;
    await scrollTo(rec, target);
    await rec.waitForTimeout(60);
    await capture(1, 40);
  }

  // Settle on the proof section, then hover the dominant panel.
  await scrollTo(rec, Math.max(0, proofTop - 70));
  await rec.waitForTimeout(1000);
  await capture(8);
  await rec.hover('[data-proof-slug="right-sight"] [data-proof-link]');
  await capture(10);
  await rec.mouse.move(4, 4);
  await capture(6);

  // Natural footer transition.
  const pageHeight = await rec.evaluate(
    () => document.documentElement.scrollHeight,
  );
  await scrollTo(rec, pageHeight);
  await capture(10);

  await recContext.close();

  const target = path.join(OUT, "services-proof.mp4");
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

/* --------------------------------------------------------------------- main */

(async () => {
  fs.mkdirSync(OUT, { recursive: true });
  const browser = await chromium.launch(launchOptions());

  await runStructure(browser);
  await runIdentity(browser);
  await runGeometry(browser);
  await runEntrance(browser);
  await runHover(browser);
  await runKeyboard(browser);
  await runLinks(browser);
  await runThemes(browser);
  await runResponsive(browser);
  await runReduced(browser);
  await runNoJS(browser);
  await runEnlarged(browser);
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
        geometry: results.geometry,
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
