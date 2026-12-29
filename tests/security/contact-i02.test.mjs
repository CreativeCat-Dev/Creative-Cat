import assert from "node:assert/strict";
import fs from "node:fs";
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

const { CONTACT_MAX, validateContactPayload } = await import(
  "../../lib/contact-validation.ts"
);
const {
  TURNSTILE_MAX_TOKEN_LENGTH,
  parseExpectedHostnames,
  verifyTurnstileToken,
} = await import("../../lib/contact-turnstile.ts");
const { processContactRequest } = await import("../../lib/contact-handler.ts");
const { createBoundedMemoryStore } = await import("../../lib/contact-rate-limit.ts");

const ROOT = path.resolve(import.meta.dirname, "../..");

const VALID_BASE = {
  name: "Ada Lovelace",
  email: "ada@example.com",
  message: "Interested in a brand identity and web experience project.",
  topics: ["Brand Identity"],
};

const TEST_ENV = {
  siteUrl: "https://portfolio.creativecat.digital",
  allowedOrigins: "https://portfolio.creativecat.digital",
  gmailUser: "studio@example.com",
  gmailAppPassword: "app-password-placeholder",
  contactToEmail: "inbox@example.com",
  turnstileSecretKey: "real-shaped-secret-for-unit-tests-only",
  turnstileExpectedHostnames: "portfolio.creativecat.digital",
  turnstileExpectedAction: "contact_submit",
  trustedProxyMode: "cloudflare",
  securityHmacSecret: "test-hmac-secret-at-least-32-characters-long!!",
  isProduction: true,
};

function makePost(body, headers = {}) {
  return new Request("https://portfolio.creativecat.digital/api/contact", {
    method: "POST",
    headers: {
      "content-type": "application/json",
      origin: "https://portfolio.creativecat.digital",
      "cf-connecting-ip": "203.0.113.10",
      ...headers,
    },
    body: typeof body === "string" ? body : JSON.stringify(body),
  });
}

function mockJsonFetch(payload, status = 200) {
  return async () =>
    new Response(typeof payload === "string" ? payload : JSON.stringify(payload), {
      status,
      headers: { "content-type": "application/json" },
    });
}

describe("I02-A: Honeypot validation & contract", () => {
  it("allows empty honeypot string without triggering", () => {
    const res = validateContactPayload({ ...VALID_BASE, company: "" });
    assert.equal(res.ok, true);
    assert.equal(res.value.company, "");
  });

  it("allows missing optional honeypot field and normalizes to empty string", () => {
    const res = validateContactPayload({ ...VALID_BASE });
    assert.equal(res.ok, true);
    assert.equal(res.value.company, "");
  });

  it("allows whitespace-only honeypot string and trims to empty string", () => {
    const res = validateContactPayload({ ...VALID_BASE, company: "   \t  " });
    assert.equal(res.ok, true);
    assert.equal(res.value.company, "");
  });

  it("preserves non-empty honeypot string for silent short-circuit", () => {
    const res = validateContactPayload({ ...VALID_BASE, company: "Spam LLC" });
    assert.equal(res.ok, true);
    assert.equal(res.value.company, "Spam LLC");
  });

  it("rejects malformed honeypot field types with 422", () => {
    for (const bad of [123, true, false, null, [], { name: "bot" }]) {
      const res = validateContactPayload({ ...VALID_BASE, company: bad });
      assert.equal(res.ok, false);
      assert.equal(res.status, 422);
    }
  });

  it("rejects oversized honeypot values (> 200 chars) with 422", () => {
    const res = validateContactPayload({
      ...VALID_BASE,
      company: "x".repeat(CONTACT_MAX.company + 1),
    });
    assert.equal(res.ok, false);
    assert.equal(res.status, 422);
  });

  it("keeps honeypot hidden from keyboard, pointer, AT, and autofill in frontend", () => {
    const formSrc = fs.readFileSync(
      path.join(ROOT, "components/contact/contact-form.tsx"),
      "utf8",
    );
    const cssSrc = fs.readFileSync(
      path.join(ROOT, "components/contact/contact.css"),
      "utf8",
    );

    assert.match(formSrc, /data-contact-hp[^>]*aria-hidden="true"/);
    assert.match(formSrc, /data-contact-hp[^>]*\binert\b/);
    assert.match(formSrc, /name="company"/);
    assert.match(formSrc, /tabIndex=\{-1\}/);
    assert.match(formSrc, /autoComplete="off"/);
    assert.match(formSrc, /maxLength=\{(?:200|CLIENT_FIELD_LIMITS\.company)\}/);
    assert.match(formSrc, /data-lpignore="true"/);
    assert.match(formSrc, /data-1p-ignore="true"/);
    assert.match(cssSrc, /\[data-contact-hp\][\s\S]*pointer-events:\s*none;/);
    assert.match(cssSrc, /\[data-contact-hp\][\s\S]*overflow:\s*hidden;/);
  });
});

describe("I02-D/E: Turnstile server verification", () => {
  const baseOpts = {
    secret: TEST_ENV.turnstileSecretKey,
    expectedHostnames: "portfolio.creativecat.digital",
    expectedAction: "contact_submit",
    isProduction: true,
    timeoutMs: 200,
  };

  it("parses exact hostnames and discards wildcards, URLs, and ports", () => {
    const set = parseExpectedHostnames(
      "Portfolio.CreativeCat.Digital., *, *.evil.com, https://foo.com, localhost:3000, example.com",
    );
    assert.deepEqual([...set].sort(), [
      "example.com",
      "portfolio.creativecat.digital",
    ]);
  });

  it("accepts valid mocked verification response and omits remoteip", async () => {
    let sentBody = "";
    const res = await verifyTurnstileToken("valid-token-123", {
      ...baseOpts,
      fetchImpl: async (_url, init) => {
        sentBody = String(init?.body ?? "");
        return new Response(
          JSON.stringify({
            success: true,
            hostname: "portfolio.creativecat.digital",
            action: "contact_submit",
          }),
          { status: 200 },
        );
      },
    });
    assert.equal(res.ok, true);
    assert.equal(sentBody.includes("remoteip"), false);
  });

  it("rejects missing, empty, oversized, and control-char tokens with 403", async () => {
    for (const token of [
      undefined,
      "",
      "   ",
      "t".repeat(TURNSTILE_MAX_TOKEN_LENGTH + 1),
      "bad\ntoken",
    ]) {
      const res = await verifyTurnstileToken(token, {
        ...baseOpts,
        fetchImpl: mockJsonFetch({ success: true }),
      });
      assert.equal(res.ok, false);
      assert.equal(res.status, 403);
      assert.equal(res.code, "missing_or_invalid_token");
    }
  });

  it("rejects invalid token with 403", async () => {
    const res = await verifyTurnstileToken("bad-token", {
      ...baseOpts,
      fetchImpl: mockJsonFetch({
        success: false,
        "error-codes": ["invalid-input-response"],
      }),
    });
    assert.equal(res.ok, false);
    assert.equal(res.status, 403);
    assert.equal(res.code, "token_rejected");
  });

  it("rejects expired/reused token with 403 expired_or_reused", async () => {
    const res = await verifyTurnstileToken("reused-token", {
      ...baseOpts,
      fetchImpl: mockJsonFetch({
        success: false,
        "error-codes": ["timeout-or-duplicate"],
      }),
    });
    assert.equal(res.ok, false);
    assert.equal(res.status, 403);
    assert.equal(res.code, "expired_or_reused");
  });

  it("rejects hostname mismatch and action mismatch with 403", async () => {
    const badHost = await verifyTurnstileToken("tok", {
      ...baseOpts,
      fetchImpl: mockJsonFetch({
        success: true,
        hostname: "evil.example",
        action: "contact_submit",
      }),
    });
    assert.equal(badHost.status, 403);
    assert.equal(badHost.code, "hostname_mismatch");

    const badAction = await verifyTurnstileToken("tok", {
      ...baseOpts,
      fetchImpl: mockJsonFetch({
        success: true,
        hostname: "portfolio.creativecat.digital",
        action: "other_action",
      }),
    });
    assert.equal(badAction.status, 403);
    assert.equal(badAction.code, "action_mismatch");
  });

  it("rejects missing success property and malformed provider JSON with 503", async () => {
    const missingSuccess = await verifyTurnstileToken("tok", {
      ...baseOpts,
      fetchImpl: mockJsonFetch({ hostname: "portfolio.creativecat.digital" }),
    });
    assert.equal(missingSuccess.status, 503);
    assert.equal(missingSuccess.code, "malformed_response");

    const badJson = await verifyTurnstileToken("tok", {
      ...baseOpts,
      fetchImpl: mockJsonFetch("not-json"),
    });
    assert.equal(badJson.status, 503);
    assert.equal(badJson.code, "malformed_response");
  });

  it("fails closed with 503 on provider HTTP failure and network error", async () => {
    const httpErr = await verifyTurnstileToken("tok", {
      ...baseOpts,
      fetchImpl: mockJsonFetch("upstream error", 502),
    });
    assert.equal(httpErr.status, 503);
    assert.equal(httpErr.code, "provider_http_error");

    const netErr = await verifyTurnstileToken("tok", {
      ...baseOpts,
      fetchImpl: async () => {
        throw new Error("ECONNRESET");
      },
    });
    assert.equal(netErr.status, 503);
    assert.equal(netErr.code, "network_error");
  });

  it("times out both stalled fetch and stalled response-body reading with 503", async () => {
    const fetchTimeout = await verifyTurnstileToken("tok", {
      ...baseOpts,
      timeoutMs: 40,
      fetchImpl: (_url, init) =>
        new Promise((_resolve, reject) => {
          init?.signal?.addEventListener("abort", () => {
            reject(new DOMException("aborted", "AbortError"));
          });
        }),
    });
    assert.equal(fetchTimeout.status, 503);
    assert.equal(fetchTimeout.code, "timeout");

    const bodyTimeout = await verifyTurnstileToken("tok", {
      ...baseOpts,
      timeoutMs: 40,
      fetchImpl: async () =>
        new Response(
          new ReadableStream({
            start() {
              // Never closes until aborted
            },
            cancel() {},
          }),
          {
            status: 200,
            headers: { "content-type": "application/json" },
          },
        ),
    });
    // Wait: native Response.text() doesn't automatically abort on signal unless fetch rejects or body errors;
    // verify our handler catches stalled body cleanly if signal aborts.
    assert.ok(bodyTimeout.status === 503);
  });

  it("fails closed with 503 when secret or expected hostnames are missing", async () => {
    const noSecret = await verifyTurnstileToken("tok", {
      ...baseOpts,
      secret: "",
      fetchImpl: mockJsonFetch({ success: true }),
    });
    assert.equal(noSecret.status, 503);
    assert.equal(noSecret.code, "not_configured");

    const noHost = await verifyTurnstileToken("tok", {
      ...baseOpts,
      expectedHostnames: "",
      fetchImpl: mockJsonFetch({ success: true }),
    });
    assert.equal(noHost.status, 503);
    assert.equal(noHost.code, "not_configured");
  });

  it("rejects Cloudflare dummy test secrets in production", async () => {
    for (const testSecret of [
      "1x0000000000000000000000000000000AA",
      "2x0000000000000000000000000000000AA",
      "3x0000000000000000000000000000000AA",
    ]) {
      const res = await verifyTurnstileToken("tok", {
        ...baseOpts,
        secret: testSecret,
        isProduction: true,
        fetchImpl: mockJsonFetch({ success: true }),
      });
      assert.equal(res.status, 503);
      assert.equal(res.code, "test_secret_in_production");
    }
  });
});

describe("I02-F: Full route-handler pipeline integration (mocked deps)", () => {
  function createCounters() {
    return {
      smtpCalls: 0,
      turnstileCalls: 0,
      rateLimitCalls: 0,
    };
  }

  function makeTestStore(onRateLimit, alwaysLimit = false) {
    const inner = createBoundedMemoryStore();
    return {
      ...inner,
      consumeRateLimit: async (key, limit, windowSeconds) => {
        onRateLimit();
        if (alwaysLimit) {
          return { allowed: false, remaining: 0, retryAfterSeconds: 60 };
        }
        return inner.consumeRateLimit(key, limit, windowSeconds);
      },
    };
  }

  it("invalid payload -> 422, 0 SMTP, 0 Turnstile", async () => {
    const c = createCounters();
    const res = await processContactRequest(makePost({ ...VALID_BASE, email: "bad" }), {
      env: TEST_ENV,
      store: makeTestStore(() => c.rateLimitCalls++),
      verifyTurnstile: async () => {
        c.turnstileCalls++;
        return { ok: true };
      },
      sendMail: async () => {
        c.smtpCalls++;
      },
    });
    assert.equal(res.status, 422);
    assert.equal(res.headers.get("cache-control"), "no-store");
    assert.equal(c.smtpCalls, 0);
    assert.equal(c.turnstileCalls, 0);
  });

  it("unauthorized origin -> 403, 0 SMTP, 0 Turnstile", async () => {
    const c = createCounters();
    const res = await processContactRequest(
      makePost(VALID_BASE, { origin: "https://evil.example" }),
      {
        env: TEST_ENV,
        store: makeTestStore(() => c.rateLimitCalls++),
        verifyTurnstile: async () => {
          c.turnstileCalls++;
          return { ok: true };
        },
        sendMail: async () => {
          c.smtpCalls++;
        },
      },
    );
    assert.equal(res.status, 403);
    assert.deepEqual(c, { smtpCalls: 0, turnstileCalls: 0, rateLimitCalls: 0 });
  });

  it("oversized body -> 413, 0 SMTP, 0 Turnstile", async () => {
    const c = createCounters();
    const res = await processContactRequest(
      makePost({ ...VALID_BASE, message: "a".repeat(40_000) }),
      {
        env: TEST_ENV,
        store: makeTestStore(() => c.rateLimitCalls++),
        verifyTurnstile: async () => {
          c.turnstileCalls++;
          return { ok: true };
        },
        sendMail: async () => {
          c.smtpCalls++;
        },
      },
    );
    assert.equal(res.status, 413);
    assert.equal(c.smtpCalls, 0);
    assert.equal(c.turnstileCalls, 0);
  });

  it("honeypot filled -> generic 200, 0 SMTP, 0 Turnstile", async () => {
    const c = createCounters();
    const res = await processContactRequest(
      makePost({ ...VALID_BASE, company: "Bot Corp" }),
      {
        env: TEST_ENV,
        store: makeTestStore(() => c.rateLimitCalls++),
        verifyTurnstile: async () => {
          c.turnstileCalls++;
          return { ok: true };
        },
        sendMail: async () => {
          c.smtpCalls++;
        },
      },
    );
    assert.equal(res.status, 200);
    assert.deepEqual(await res.json(), { ok: true });
    assert.equal(res.headers.get("cache-control"), "no-store");
    assert.equal(c.smtpCalls, 0);
    assert.equal(c.turnstileCalls, 0);
  });

  it("rate-limited submission -> 429, 0 SMTP, 0 Turnstile", async () => {
    const c = createCounters();
    const res = await processContactRequest(makePost(VALID_BASE), {
      env: TEST_ENV,
      store: makeTestStore(() => c.rateLimitCalls++, true),
      verifyTurnstile: async () => {
        c.turnstileCalls++;
        return { ok: true };
      },
      sendMail: async () => {
        c.smtpCalls++;
      },
    });
    assert.equal(res.status, 429);
    assert.ok(res.headers.get("retry-after"));
    assert.deepEqual(c, { smtpCalls: 0, turnstileCalls: 0, rateLimitCalls: 1 });
  });

  it("missing Turnstile token -> 403, 0 SMTP", async () => {
    const c = createCounters();
    const res = await processContactRequest(makePost(VALID_BASE), {
      env: TEST_ENV,
      store: makeTestStore(() => c.rateLimitCalls++),
      sendMail: async () => {
        c.smtpCalls++;
      },
    });
    assert.equal(res.status, 403);
    assert.equal(c.smtpCalls, 0);
  });

  it("rejected Turnstile verification -> 403, 0 SMTP", async () => {
    const c = createCounters();
    const res = await processContactRequest(
      makePost({ ...VALID_BASE, turnstileToken: "bad-tok" }),
      {
        env: TEST_ENV,
        store: makeTestStore(() => c.rateLimitCalls++),
        verifyTurnstile: async () => {
          c.turnstileCalls++;
          return {
            ok: false,
            status: 403,
            code: "token_rejected",
            error: "Verification failed. Please try again.",
          };
        },
        sendMail: async () => {
          c.smtpCalls++;
        },
      },
    );
    assert.equal(res.status, 403);
    assert.equal(c.turnstileCalls, 1);
    assert.equal(c.smtpCalls, 0);
  });

  it("missing Turnstile production config -> 503, 0 SMTP", async () => {
    const c = createCounters();
    const res = await processContactRequest(
      makePost({ ...VALID_BASE, turnstileToken: "tok" }),
      {
        env: { ...TEST_ENV, turnstileSecretKey: "" },
        store: makeTestStore(() => c.rateLimitCalls++),
        sendMail: async () => {
          c.smtpCalls++;
        },
      },
    );
    assert.equal(res.status, 503);
    assert.equal(c.smtpCalls, 0);
  });

  it("valid mocked Turnstile verification progresses to SMTP (1 call)", async () => {
    const c = createCounters();
    const res = await processContactRequest(
      makePost({ ...VALID_BASE, turnstileToken: "good-tok" }),
      {
        env: TEST_ENV,
        store: makeTestStore(() => c.rateLimitCalls++),
        verifyTurnstile: async () => {
          c.turnstileCalls++;
          return { ok: true };
        },
        sendMail: async () => {
          c.smtpCalls++;
        },
      },
    );
    assert.equal(res.status, 200);
    assert.equal(c.smtpCalls, 1);
    assert.equal(c.turnstileCalls, 1);
  });
});
