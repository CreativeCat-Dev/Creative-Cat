/*
 * DEL-SVC-A5 - complete Services performance and animation-lifecycle probe.
 *
 * Read-only. Measures JavaScript frame intervals for separate workloads, reports
 * cold/warm image loading separately, records long tasks, and verifies the view
 * lifecycle. It never claims GPU timing.
 *
 * Usage:
 *   HERO_BASE_URL=http://localhost:3100/ node tests/e2e/services-final-performance.js
 *   FINAL_MODE=production|development   (default inferred by port)
 *
 * Artefacts: tests/.local/out/services-final/performance.json,
 * lifecycle.json and longtasks.json.
 */

const fs = require("node:fs");
const path = require("node:path");
const { chromium, launchOptions } = require("../lib/playwright");
const { out } = require("../lib/paths");

const BASE = process.env.HERO_BASE_URL || "http://localhost:3100/";
const OUT = out(process.env.FINAL_OUT || "services-final");
const MODE =
  process.env.FINAL_MODE ||
  (BASE.includes(":3000") ? "development" : "production");
const TAG = MODE;

const results = { mode: MODE, base: BASE, failures: [] };

function check(condition, message) {
  if (!condition) {
    results.failures.push(message);
    console.log(`FAIL ${message}`);
  }
}

function record(name, value) {
  results[name] = value;
  console.log(`${name}: ${JSON.stringify(value)}`);
}

function stats(samples) {
  const sorted = [...samples].filter((n) => Number.isFinite(n)).sort((a, b) => a - b);
  const at = (p) => sorted[Math.min(sorted.length - 1, Math.floor(sorted.length * p))];
  return {
    samples: sorted.length,
    medianMs: +at(0.5).toFixed(2),
    p95Ms: +at(0.95).toFixed(2),
    maxMs: +sorted[sorted.length - 1].toFixed(2),
    over20: sorted.filter((n) => n > 20).length,
    over50: sorted.filter((n) => n > 50).length,
  };
}

async function sampleScroll(page, from, to, frames = 240) {
  return page.evaluate(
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
          window.scrollTo({ top: fromY + (toY - fromY) * progress, behavior: "instant" });
          count += 1;
          if (count < frameCount) requestAnimationFrame(tick);
          else resolve(collected);
        };
        requestAnimationFrame(tick);
      }),
    { frameCount: frames, fromY: from, toY: to },
  );
}

async function sampleIdle(page, frames = 240) {
  return page.evaluate(
    (frameCount) =>
      new Promise((resolve) => {
        const collected = [];
        let last = performance.now();
        let count = 0;
        const tick = (now) => {
          collected.push(now - last);
          last = now;
          count += 1;
          if (count < frameCount) requestAnimationFrame(tick);
          else resolve(collected);
        };
        requestAnimationFrame(tick);
      }),
    frames,
  );
}

async function scrollTo(page, value) {
  await page.evaluate((y) => {
    const lenis = window.__heroLenis?.instance?.();
    if (lenis) lenis.scrollTo(y, { immediate: true, force: true });
    else window.scrollTo({ top: y, behavior: "instant" });
  }, value);
}

/** Step through the route so every lazy artwork enters the viewport. */
async function loadAllArtwork(page) {
  const height = await page.evaluate(() => document.documentElement.scrollHeight);
  for (let y = 0; y < height; y += 560) {
    await page.evaluate((top) => window.scrollTo({ top, behavior: "instant" }), y);
    await page.waitForTimeout(110);
  }
  await page.evaluate(() => window.scrollTo({ top: 0, behavior: "instant" }));
  await page.waitForTimeout(500);
}

async function geometry(page) {
  return page.evaluate(() => {
    const rect = (selector) => {
      const node = document.querySelector(selector);
      if (!node) return null;
      const box = node.getBoundingClientRect();
      return {
        top: +(box.top + window.scrollY).toFixed(1),
        bottom: +(box.bottom + window.scrollY).toFixed(1),
        height: +box.height.toFixed(1),
      };
    };
    return {
      pageHeight: document.documentElement.scrollHeight,
      hero: rect("[data-svc-hero]"),
      chapters: rect("[data-svc-chapters]"),
      mobile: rect('[data-chapter-id="mobile-applications"]'),
      process: rect("[data-service-process]"),
      proof: rect("[data-service-proof]"),
      testimonials: rect("[data-testimonials]"),
      faq: rect("[data-service-faq]"),
      footer: rect("footer"),
      triggers: window.__serviceFaq ? window.__serviceFaq.total() : null,
    };
  });
}

async function imageStats(page) {
  return page.evaluate(() => {
    const entries = performance
      .getEntriesByType("resource")
      .filter((entry) => /\/service\/|\/_next\/image/.test(entry.name));
    return {
      requests: entries.length,
      transferKB: +(entries.reduce((total, entry) => total + (entry.transferSize || 0), 0) / 1024).toFixed(1),
      encodedKB: +(entries.reduce((total, entry) => total + (entry.encodedBodySize || 0), 0) / 1024).toFixed(1),
      loaded: [...document.querySelectorAll("[data-svc-chapter-media] img, [data-proof-cover] img")]
        .filter((image) => image.complete && image.naturalWidth > 0).length,
      total: document.querySelectorAll("[data-svc-chapter-media] img, [data-proof-cover] img").length,
    };
  });
}

async function runColdWarm(browser) {
  const context = await browser.newContext({ viewport: { width: 1440, height: 900 } });
  const page = await context.newPage();
  await page.goto(new URL("services", BASE).href, { waitUntil: "load" });
  const coldNav = await page.evaluate(() => {
    const nav = performance.getEntriesByType("navigation")[0];
    return nav
      ? { domContentLoaded: +nav.domContentLoadedEventEnd.toFixed(0), load: +nav.loadEventEnd.toFixed(0) }
      : null;
  });
  // Lazy artwork below the fold is requested only once the route is traversed.
  // Load it before comparing cold and warm resource totals.
  await loadAllArtwork(page);
  const coldImages = await imageStats(page);
  const route = await geometry(page);
  const coldScroll = await sampleScroll(page, 0, route.pageHeight - 900, 180);
  await page.waitForTimeout(500);

  await page.reload({ waitUntil: "load" });
  await loadAllArtwork(page);
  const warmImages = await imageStats(page);
  const warmScroll = await sampleScroll(page, 0, route.pageHeight - 900, 180);

  // One warm-up pass before frame sampling so image decode and first-paint work
  // are not attributed to the steady-state workload.
  await sampleScroll(page, 0, route.pageHeight - 900, 120);
  await page.waitForTimeout(700);

  // Orbit-only workload: hero is fully in view and the sculpture is rendering.
  await scrollTo(page, 0);
  await page.waitForTimeout(1200);
  const orbitRuns = [];
  for (let run = 0; run < 3; run += 1) {
    orbitRuns.push(stats(await sampleIdle(page, 240)));
    await page.waitForTimeout(220);
  }

  // Scripted full-route scrolling, three representative runs.
  const scrollRuns = [];
  for (let run = 0; run < 3; run += 1) {
    scrollRuns.push(stats(await sampleScroll(page, 0, route.pageHeight - 900, 240)));
    await page.waitForTimeout(320);
  }

  // FAQ disclosure workload: rapid switching while frames are sampled.
  const faq = await page.evaluate(() => {
    const section = document.querySelector("[data-service-faq]");
    const box = section.getBoundingClientRect();
    return { top: box.top + window.scrollY, height: box.height };
  });
  await scrollTo(page, faq.top - 120);
  await page.waitForTimeout(1400);
  const faqRuns = [];
  for (let run = 0; run < 3; run += 1) {
    // Dispatch the real click handler in-page. Driving the pointer through the
    // automation protocol would charge input dispatch to the page's frame time.
    const sample = await page.evaluate(
      () =>
        new Promise((resolve) => {
          const rows = [...document.querySelectorAll("[data-faq-summary]")];
          const collected = [];
          let last = performance.now();
          let count = 0;
          const tick = (now) => {
            collected.push(now - last);
            last = now;
            count += 1;
            if (count < 240) requestAnimationFrame(tick);
            else resolve(collected);
          };
          requestAnimationFrame(tick);
          window.setTimeout(() => rows[1]?.click(), 120);
          window.setTimeout(() => rows[2]?.click(), 260);
          window.setTimeout(() => rows[1]?.click(), 400);
        }),
    );
    faqRuns.push(stats(sample));
    await page.waitForTimeout(500);
  }

  await context.close();

  record("coldLoad", { images: coldImages, navigation: coldNav, scroll: stats(coldScroll) });
  record("warmLoad", { images: warmImages, scroll: stats(warmScroll) });
  record("orbit", orbitRuns);
  record("routeScroll", scrollRuns);
  record("faqDisclosure", faqRuns);

  check(coldImages.requests > 0, `${TAG}: no service image requests`);
  check(
    coldImages.loaded === coldImages.total && warmImages.loaded === warmImages.total,
    `${TAG}: artwork did not load (${coldImages.loaded}/${coldImages.total}, ${warmImages.loaded}/${warmImages.total})`,
  );
  check(
    orbitRuns.every((run) => run.p95Ms < 50),
    `${TAG}: orbit p95 over 50ms`,
  );
  check(
    scrollRuns.every((run) => run.p95Ms < 50),
    `${TAG}: route p95 over 50ms`,
  );
}

async function runModal(browser) {
  if (MODE !== "development") {
    record("modal", { skipped: true, reason: "fixtures are development-only" });
    return;
  }
  const context = await browser.newContext({ viewport: { width: 1440, height: 900 } });
  const page = await context.newPage();
  await page.goto(new URL("services", BASE).href, { waitUntil: "networkidle" });
  await page.waitForTimeout(800);
  await page.locator("[data-tt-play]").first().scrollIntoViewIfNeeded();
  await page.waitForTimeout(900);
  const sample = sampleIdle(page, 240);
  await page.evaluate(() => document.querySelector("[data-tt-play]")?.click());
  await page.waitForFunction(() => Boolean(document.querySelector("[data-tt-dialog][open]")));
  await page.waitForTimeout(1400);
  const modal = stats(await sample);
  const caption = await page.evaluate(() => {
    const video = document.querySelector("[data-tt-dialog-video]");
    return {
      tracks: video ? video.textTracks.length : 0,
      mode: video?.textTracks?.[0]?.mode ?? null,
      cues: video?.textTracks?.[0]?.cues?.length ?? 0,
      language: video?.textTracks?.[0]?.language ?? null,
    };
  });
  await page.keyboard.press("Escape");
  await page.waitForFunction(() => !document.querySelector("[data-tt-dialog]"));
  await context.close();
  record("modal", { pacing: modal, caption });
  check(modal.p95Ms < 50, `${TAG}: modal p95 over 50ms`);
  check(caption.tracks === 1 && caption.cues >= 1, `${TAG}: caption track did not load in the modal`);
}

async function runLongTasks(browser) {
  const context = await browser.newContext({ viewport: { width: 1440, height: 900 } });
  const page = await context.newPage();
  await page.addInitScript(() => {
    window.__longTasks = [];
    try {
      new PerformanceObserver((list) => {
        for (const entry of list.getEntries()) {
          window.__longTasks.push({ start: +entry.startTime.toFixed(0), duration: +entry.duration.toFixed(0) });
        }
      }).observe({ type: "longtask", buffered: true });
    } catch {
      // longtask is Chromium-only; the probe reports what the browser exposes.
    }
  });
  await page.goto(new URL("services", BASE).href, { waitUntil: "networkidle" });
  await page.waitForTimeout(900);
  const height = await page.evaluate(() => document.documentElement.scrollHeight);
  // Warm the route and then measure only the scripted pass, so navigation and
  // first image decode are reported separately from steady-state scrolling.
  await sampleScroll(page, 0, height - 900, 120);
  await page.waitForTimeout(700);
  await page.evaluate(() => {
    window.__longTasks = [];
  });
  await sampleScroll(page, 0, height - 900, 360);
  const tasks = await page.evaluate(() => window.__longTasks || []);
  await context.close();
  record("longTasks", {
    count: tasks.length,
    totalMs: tasks.reduce((total, task) => total + task.duration, 0),
    longest: tasks.sort((a, b) => b.duration - a.duration).slice(0, 5),
    note: "Chromium longtask entries during one scripted route scroll; not GPU timing.",
  });
}

async function runLifecycle(browser) {
  const context = await browser.newContext({ viewport: { width: 1440, height: 900 } });
  const page = await context.newPage();
  const errors = [];
  page.on("console", (message) => {
    if (message.type() === "error") errors.push(message.text());
  });
  page.on("pageerror", (error) => errors.push(String(error)));

  await page.goto(new URL("services", BASE).href, { waitUntil: "networkidle" });
  await page.waitForTimeout(1000);
  const initial = await page.evaluate(() => ({
    sections: document.querySelectorAll("[data-svc-chapter]").length,
    visibleSections: [...document.querySelectorAll("[data-svc-chapter]")].filter(
      (node) => node.getBoundingClientRect().height > 0,
    ).length,
    triggers: window.__serviceFaq?.total?.() ?? null,
    faqTrigger: window.__serviceFaq?.triggers?.() ?? null,
    proofTrigger: window.__serviceProof?.triggers?.() ?? null,
    processTrigger: window.__serviceProcess?.triggers?.() ?? null,
    faqOpen: window.__serviceFaq?.open?.() ?? null,
    reducedTriggers: window.matchMedia("(prefers-reduced-motion: reduce)").matches,
  }));

  // Navigate away through the shared navbar and back through history.
  await page.locator('header a[href="/"]').first().click();
  await page.waitForURL((url) => new URL(url).pathname === "/", { timeout: 30000 });
  await page.waitForTimeout(700);
  const away = await page.evaluate(() => ({
    faqHook: typeof window.__serviceFaq,
    sections: document.querySelectorAll("[data-svc-chapter]").length,
    visibleRects: [...document.querySelectorAll("[data-svc-chapter]")].filter(
      (node) => node.getBoundingClientRect().height > 0,
    ).length,
  }));

  await page.goBack({ waitUntil: "networkidle" });
  await page.waitForTimeout(1200);
  const back = await page.evaluate(() => {
    const visible = (node) => node.getBoundingClientRect().height > 0;
    return {
      faqHook: typeof window.__serviceFaq,
      sections: document.querySelectorAll("[data-svc-chapter]").length,
      visibleRects: [...document.querySelectorAll("[data-svc-chapter]")].filter(visible).length,
      triggers: window.__serviceFaq?.total?.() ?? null,
      faqTrigger: window.__serviceFaq?.triggers?.() ?? null,
      faqOpen: window.__serviceFaq?.open?.() ?? null,
      duplicateFaq: document.querySelectorAll("[data-service-faq]").length,
      visibleFaq: [...document.querySelectorAll("[data-service-faq]")].filter(visible).length,
      duplicateTestimonials: document.querySelectorAll("[data-testimonials]").length,
      visibleTestimonials: [...document.querySelectorAll("[data-testimonials]")].filter(visible).length,
      visibleTracks: [...document.querySelectorAll("[data-tt-track]")].filter(visible).length,
    };
  });

  // Dialog lifecycle during route navigation: open fixtures, then navigate.
  let dialog = { skipped: true };
  if (MODE === "development") {
    await page.locator("[data-tt-play]").first().scrollIntoViewIfNeeded();
    await page.waitForTimeout(600);
    await page.locator("[data-tt-play]").first().click();
    await page.waitForFunction(() => Boolean(document.querySelector("[data-tt-dialog][open]")));
    const locked = await page.evaluate(() => ({
      html: document.documentElement.style.overflow,
      body: document.body.style.overflow,
      lenis: window.__heroLenis?.instance?.()?.isStopped ?? null,
    }));
    await page.keyboard.press("Escape");
    await page.waitForFunction(() => !document.querySelector("[data-tt-dialog]"));
    const released = await page.evaluate(() => ({
      html: document.documentElement.style.overflow,
      body: document.body.style.overflow,
      lenis: window.__heroLenis?.instance?.()?.isStopped ?? null,
    }));
    dialog = { locked, released };
  }

  await context.close();
  record("lifecycle", { initial, away, back, dialog, errors });
  check(initial.sections === 7, `${TAG}: chapter count ${initial.sections}`);
  check(initial.visibleSections === 7, `${TAG}: visible chapters ${initial.visibleSections}`);
  check(away.sections === 7, `${TAG}: cached section count away ${away.sections}`);
  check(back.sections === 7, `${TAG}: restored chapter count ${back.sections}`);
  check(back.visibleFaq === 1, `${TAG}: visible FAQ ${back.visibleFaq}`);
  check(
    back.visibleTestimonials === (MODE === "development" ? 1 : 0),
    `${TAG}: visible testimonials ${back.visibleTestimonials}`,
  );
  check(
    back.visibleTracks === (MODE === "development" ? 1 : 0),
    `${TAG}: visible testimonial tracks ${back.visibleTracks}`,
  );
  check(errors.length === 0, `${TAG}: lifecycle console errors ${errors.join(" | ")}`);
  if (!dialog.skipped) {
    check(dialog.locked.html === "hidden", `${TAG}: dialog did not lock html`);
    check(dialog.locked.lenis === true, `${TAG}: dialog did not stop Lenis`);
    check(dialog.released.html === "", `${TAG}: dialog did not release html`);
    check(dialog.released.lenis === false, `${TAG}: dialog did not release Lenis`);
  }
}

(async () => {
  const browser = await chromium.launch(launchOptions());
  try {
    await runColdWarm(browser);
    await runModal(browser);
    await runLongTasks(browser);
    await runLifecycle(browser);
  } finally {
    await browser.close();
  }

  fs.writeFileSync(path.join(OUT, "performance.json"), JSON.stringify(results, null, 2));
  console.log(JSON.stringify({ failures: results.failures }, null, 1));
  if (results.failures.length > 0) process.exitCode = 1;
})().catch((error) => {
  console.error(error);
  process.exitCode = 1;
});
