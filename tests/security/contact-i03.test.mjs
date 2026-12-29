import assert from "node:assert/strict";
import { registerHooks } from "node:module";
import path from "node:path";
import { describe, it } from "node:test";

// Resolve extensionless TypeScript relative imports used by Next.js/tsc modules.
registerHooks({
  resolve(specifier, context, nextResolve) {
    if (
      (specifier.startsWith("./") || specifier.startsWith("../")) &&
      !path.extname(specifier)
    ) {
      try {
        return nextResolve(`${specifier}.ts`, context);
      } catch {
        // Fall back to default resolution.
      }
    }
    return nextResolve(specifier, context);
  },
});

const {
  computeDuplicateFingerprint,
  hmacIdentifier,
  normalizeEmailForQuota,
  normalizeIp,
  resolveTrustedClientIp,
} = await import("../../lib/contact-identity.ts");
const {
  SecurityStoreCapacityError,
  createBoundedMemoryStore,
  resolveRateLimitConfig,
} = await import("../../lib/contact-rate-limit.ts");
const { processContactRequest } = await import("../../lib/contact-handler.ts");

const SECRET = "test-hmac-secret-at-least-32-characters-long!!";

const BASE_ENV = {
  siteUrl: "https://portfolio.creativecat.digital",
  allowedOrigins: "https://portfolio.creativecat.digital",
  gmailUser: "studio@example.com",
  gmailAppPassword: "app-password-placeholder",
  contactToEmail: "inbox@example.com",
  turnstileSecretKey: "real-shaped-secret-for-unit-tests-only",
  turnstileExpectedHostnames: "portfolio.creativecat.digital",
  turnstileExpectedAction: "contact_submit",
  trustedProxyMode: "cloudflare",
  securityHmacSecret: SECRET,
  isProduction: true,
};

const VALID_BODY = {
  name: "Grace Hopper",
  email: "Grace@Example.com",
  message: "Let us build a fast, accessible website.",
  topics: ["Digital Experience"],
  turnstileToken: "valid-token",
};

function makePost(body, headers = {}) {
  return new Request("https://portfolio.creativecat.digital/api/contact", {
    method: "POST",
    headers: {
      "content-type": "application/json",
      origin: "https://portfolio.creativecat.digital",
      "cf-connecting-ip": "198.51.100.7",
      ...headers,
    },
    body: JSON.stringify(body),
  });
}

describe("I03-A: Trusted client identity", () => {
  it("normalizes IPv4, IPv6, and IPv4-mapped IPv6 and rejects malformed values", () => {
    assert.equal(normalizeIp("203.0.113.5"), "203.0.113.5");
    assert.equal(normalizeIp("2001:DB8::1"), "2001:0db8:0000:0000:0000:0000:0000:0001");
    assert.equal(normalizeIp("::ffff:192.0.2.1"), "192.0.2.1");
    assert.equal(normalizeIp("0:0:0:0:0:ffff:192.0.2.1"), "192.0.2.1");
    assert.equal(normalizeIp("[::1]"), null);
    assert.equal(normalizeIp("fe80::1%eth0"), null);
    assert.equal(normalizeIp("1.2.3.4, 5.6.7.8"), null);
    assert.equal(normalizeIp("not-an-ip"), null);
    assert.equal(normalizeIp(""), null);
  });

  it("refuses untrusted forwarded headers when proxy mode is none or unsupported", () => {
    const headers = new Headers({
      "x-forwarded-for": "1.2.3.4",
      "x-real-ip": "1.2.3.4",
      "cf-connecting-ip": "1.2.3.4",
    });
    assert.deepEqual(resolveTrustedClientIp(headers, "none"), {
      ok: false,
      reason: "proxy_unconfigured",
    });
    assert.deepEqual(resolveTrustedClientIp(headers, undefined), {
      ok: false,
      reason: "proxy_unconfigured",
    });
    assert.deepEqual(resolveTrustedClientIp(headers, "unknown-proxy"), {
      ok: false,
      reason: "unsupported_proxy_mode",
    });
  });

  it("uses rightmost XFF entry in single-hop-xff mode (ignores spoofed leftmost)", () => {
    const headers = new Headers({
      "x-forwarded-for": "9.9.9.9, 198.51.100.42",
    });
    assert.deepEqual(resolveTrustedClientIp(headers, "single-hop-xff"), {
      ok: true,
      ip: "198.51.100.42",
      source: "single-hop-xff",
    });
  });

  it("reads CF-Connecting-IP only in cloudflare mode and x-real-ip only in vercel mode", () => {
    const cfHeaders = new Headers({
      "x-forwarded-for": "9.9.9.9",
      "cf-connecting-ip": "203.0.113.99",
    });
    assert.deepEqual(resolveTrustedClientIp(cfHeaders, "cloudflare"), {
      ok: true,
      ip: "203.0.113.99",
      source: "cloudflare",
    });
    assert.equal(resolveTrustedClientIp(cfHeaders, "vercel").ok, false);

    const vercelHeaders = new Headers({ "x-real-ip": "203.0.113.88" });
    assert.deepEqual(resolveTrustedClientIp(vercelHeaders, "vercel"), {
      ok: true,
      ip: "203.0.113.88",
      source: "vercel",
    });
  });

  it("produces deterministic keyed HMAC identifiers without leaking raw input", () => {
    const email = normalizeEmailForQuota("  Alice@Example.COM ");
    assert.equal(email, "alice@example.com");
    const id1 = hmacIdentifier("email", email, SECRET);
    const id2 = hmacIdentifier("email", email, SECRET);
    assert.equal(id1, id2);
    assert.equal(id1.includes("alice"), false);

    const fp1 = computeDuplicateFingerprint(
      { name: "Ada", email: "ada@example.com", message: "Hi", topics: ["Other", "Brand Identity"] },
      SECRET,
    );
    const fp2 = computeDuplicateFingerprint(
      { name: "Ada", email: "ADA@example.com", message: "Hi", topics: ["Brand Identity", "Other"] },
      SECRET,
    );
    assert.equal(fp1, fp2);
  });
});

describe("I03-B/E: Configuration validation & bounded memory store", () => {
  it("validates numeric config and rejects invalid values or short production HMAC secret", () => {
    const ok = resolveRateLimitConfig({ hmacSecret: SECRET, isProduction: true });
    assert.equal(ok.ok, true);
    assert.equal(ok.config.attemptMax, 5);
    assert.equal(ok.config.globalDailyLimit, 50);

    for (const bad of ["0", "-1", "3.5", "abc", "99999999"]) {
      assert.equal(
        resolveRateLimitConfig({ rateLimitMax: bad, hmacSecret: SECRET, isProduction: true }).ok,
        false,
      );
    }
    assert.equal(
      resolveRateLimitConfig({ hmacSecret: "too-short", isProduction: true }).ok,
      false,
    );
  });

  it("enforces limits, Retry-After, expiration, and independent keys with injectable clock", async () => {
    let now = 1_000_000;
    const store = createBoundedMemoryStore({ maxKeys: 10, now: () => now });

    assert.equal((await store.consumeRateLimit("ip:a", 2, 60)).allowed, true);
    assert.equal((await store.consumeRateLimit("ip:a", 2, 60)).allowed, true);
    const blocked = await store.consumeRateLimit("ip:a", 2, 60);
    assert.equal(blocked.allowed, false);
    assert.equal(blocked.retryAfterSeconds, 60);

    // Independent key is unaffected.
    assert.equal((await store.consumeRateLimit("ip:b", 2, 60)).allowed, true);

    // Advance past window -> resets cleanly.
    now += 61_000;
    assert.equal((await store.consumeRateLimit("ip:a", 2, 60)).allowed, true);
  });

  it("enforces bounded capacity and prunes expired keys before failing closed", async () => {
    let now = 1_000_000;
    const store = createBoundedMemoryStore({ maxKeys: 2, now: () => now });

    await store.consumeRateLimit("k1", 5, 10);
    await store.consumeRateLimit("k2", 5, 10);

    await assert.rejects(
      () => store.consumeRateLimit("k3", 5, 10),
      SecurityStoreCapacityError,
    );

    // After expiration, pruning frees capacity.
    now += 11_000;
    const afterPrune = await store.consumeRateLimit("k3", 5, 10);
    assert.equal(afterPrune.allowed, true);
    assert.equal(store.size(), 1);
  });

  it("handles duplicate reservation lifecycle with ownership tokens", async () => {
    let now = 1_000_000;
    const store = createBoundedMemoryStore({ maxKeys: 10, now: () => now });

    assert.deepEqual(await store.reserveDuplicate("fp1", "owner-1", 90), { reserved: true });
    const conflict = await store.reserveDuplicate("fp1", "owner-2", 90);
    assert.equal(conflict.reserved, false);
    assert.equal(conflict.state, "in_flight");

    // Wrong owner cannot release or alter reservation.
    assert.equal(await store.completeDuplicate("fp1", "owner-2", "failed_safe", 60), false);

    // Confirmed safe failure releases reservation for retry.
    assert.equal(await store.completeDuplicate("fp1", "owner-1", "failed_safe", 60), true);
    assert.deepEqual(await store.reserveDuplicate("fp1", "owner-3", 90), { reserved: true });

    // Ambiguous failure keeps reservation locked for the TTL.
    assert.equal(await store.completeDuplicate("fp1", "owner-3", "ambiguous", 60), true);
    const locked = await store.reserveDuplicate("fp1", "owner-4", 90);
    assert.equal(locked.reserved, false);
    assert.equal(locked.state, "ambiguous");

    // Expires after 60s.
    now += 61_000;
    assert.deepEqual(await store.reserveDuplicate("fp1", "owner-4", 90), { reserved: true });
  });
});

describe("I03-G/H: Route-handler layered enforcement & concurrency", () => {
  it("enforces per-email limit, global budget, and duplicate suppression with 0 extra SMTP calls", async () => {
    const store = createBoundedMemoryStore({ maxKeys: 100 });
    let smtpCalls = 0;
    let turnstileCalls = 0;
    const deps = {
      env: { ...BASE_ENV, rateLimitMax: "20", emailRateLimitMax: "2", globalDailyLimit: "3" },
      store,
      verifyTurnstile: async () => {
        turnstileCalls++;
        return { ok: true };
      },
      sendMail: async () => {
        smtpCalls++;
      },
    };

    // 1st valid submission -> 200 (1 SMTP)
    const r1 = await processContactRequest(makePost(VALID_BODY), deps);
    assert.equal(r1.status, 200);
    assert.equal(smtpCalls, 1);

    // Duplicate within 60s -> 409 (no extra SMTP)
    const rDup = await processContactRequest(makePost(VALID_BODY), deps);
    assert.equal(rDup.status, 409);
    assert.ok(rDup.headers.get("retry-after"));
    assert.equal(smtpCalls, 1);

    // 2nd distinct message from same email -> 200 (2 SMTP)
    const r2 = await processContactRequest(
      makePost({ ...VALID_BODY, message: "Second distinct project inquiry." }),
      deps,
    );
    assert.equal(r2.status, 200);
    assert.equal(smtpCalls, 2);

    // 3rd from same email -> 429 per-email limit (no extra SMTP)
    const r3 = await processContactRequest(
      makePost({ ...VALID_BODY, message: "Third message should hit per-email limit." }),
      deps,
    );
    assert.equal(r3.status, 429);
    assert.equal(smtpCalls, 2);

    // Different email -> 200 (3 SMTP, hits global daily limit)
    const r4 = await processContactRequest(
      makePost({ ...VALID_BODY, email: "other@example.com", message: "Unique inquiry 4." }),
      deps,
    );
    assert.equal(r4.status, 200);
    assert.equal(smtpCalls, 3);

    // Next distinct email -> 429 global daily budget (no extra SMTP)
    const r5 = await processContactRequest(
      makePost({ ...VALID_BODY, email: "third@example.com", message: "Unique inquiry 5." }),
      deps,
    );
    assert.equal(r5.status, 429);
    assert.equal(smtpCalls, 3);
    assert.ok(turnstileCalls >= 5);
  });

  it("handles concurrent identical submissions atomically (exactly 1 SMTP call)", async () => {
    const store = createBoundedMemoryStore({ maxKeys: 100 });
    let smtpCalls = 0;

    const results = await Promise.all(
      Array.from({ length: 8 }, () =>
        processContactRequest(makePost(VALID_BODY), {
          env: { ...BASE_ENV, rateLimitMax: "20", emailRateLimitMax: "20" },
          store,
          verifyTurnstile: async () => ({ ok: true }),
          sendMail: async () => {
            await new Promise((r) => setTimeout(r, 15));
            smtpCalls++;
          },
        }),
      ),
    );

    const statuses = results.map((r) => r.status);
    assert.equal(statuses.filter((s) => s === 200).length, 1);
    assert.equal(statuses.filter((s) => s === 409).length, 7);
    assert.equal(smtpCalls, 1);
  });

  it("fails closed with 503 and 0 SMTP on missing proxy config or storage failure", async () => {
    let smtpCalls = 0;
    const noProxy = await processContactRequest(makePost(VALID_BODY), {
      env: { ...BASE_ENV, trustedProxyMode: "none" },
      store: createBoundedMemoryStore(),
      verifyTurnstile: async () => ({ ok: true }),
      sendMail: async () => {
        smtpCalls++;
      },
    });
    assert.equal(noProxy.status, 503);

    const brokenStore = {
      consumeRateLimit: async () => {
        throw new Error("redis down");
      },
      reserveDuplicate: async () => {
        throw new Error("redis down");
      },
      completeDuplicate: async () => false,
    };
    const storeDown = await processContactRequest(makePost(VALID_BODY), {
      env: BASE_ENV,
      store: brokenStore,
      verifyTurnstile: async () => ({ ok: true }),
      sendMail: async () => {
        smtpCalls++;
      },
    });
    assert.equal(storeDown.status, 503);
    assert.equal(smtpCalls, 0);
  });

  it("invalid Turnstile does not consume per-email quota", async () => {
    const store = createBoundedMemoryStore({ maxKeys: 100 });
    let smtpCalls = 0;
    const env = { ...BASE_ENV, rateLimitMax: "10", emailRateLimitMax: "1" };

    const bad = await processContactRequest(makePost(VALID_BODY), {
      env,
      store,
      verifyTurnstile: async () => ({
        ok: false,
        status: 403,
        code: "token_rejected",
        error: "Verification failed. Please try again.",
      }),
      sendMail: async () => {
        smtpCalls++;
      },
    });
    assert.equal(bad.status, 403);

    const good = await processContactRequest(makePost(VALID_BODY), {
      env,
      store,
      verifyTurnstile: async () => ({ ok: true }),
      sendMail: async () => {
        smtpCalls++;
      },
    });
    assert.equal(good.status, 200);
    assert.equal(smtpCalls, 1);
  });
});
