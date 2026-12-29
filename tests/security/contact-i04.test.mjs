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
  buildContactMailMessage,
  buildSmtpTransportOptions,
  classifySmtpError,
  escapeHtml,
  resolveSmtpConfig,
} = await import("../../lib/contact-mail.ts");
const { emitSecurityEvent, resetTelemetryBucketsForTests } = await import(
  "../../lib/contact-telemetry.ts"
);
const { hmacIdentifier, normalizeIp } = await import("../../lib/contact-identity.ts");
const { SecurityStoreCapacityError, createBoundedMemoryStore } = await import(
  "../../lib/contact-rate-limit.ts"
);
const { processContactRequest } = await import("../../lib/contact-handler.ts");

const SECRET = "test-hmac-secret-at-least-32-characters-long!!";

const BASE_ENV = {
  siteUrl: "https://portfolio.creativecat.digital",
  allowedOrigins: "https://portfolio.creativecat.digital",
  gmailUser: "studio@example.com",
  gmailAppPassword: "secret-app-password-value",
  contactToEmail: "inbox@example.com",
  turnstileSecretKey: "real-shaped-secret-for-unit-tests-only",
  turnstileExpectedHostnames: "portfolio.creativecat.digital",
  turnstileExpectedAction: "contact_submit",
  trustedProxyMode: "cloudflare",
  securityHmacSecret: SECRET,
  isProduction: true,
};

const VALID_BODY = {
  name: "Alice O'Connor — বাংলা",
  email: "alice@example.com",
  message: "Hello <script>alert('xss')</script> & line 1\nLine 2!",
  topics: ["Brand Identity"],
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

describe("I04-A/B/C: Secure SMTP config & message generation", () => {
  it("validates credentials, sender, recipient, and timeout bounds", () => {
    assert.deepEqual(resolveSmtpConfig({}), { ok: false, reason: "missing_credentials" });
    assert.deepEqual(
      resolveSmtpConfig({ gmailUser: "bad\r\n@x.com", gmailAppPassword: "pw" }),
      { ok: false, reason: "invalid_sender" },
    );
    assert.deepEqual(
      resolveSmtpConfig({
        gmailUser: "studio@example.com",
        gmailAppPassword: "pw",
        contactToEmail: "invalid-recipient",
      }),
      { ok: false, reason: "invalid_recipient" },
    );
    assert.deepEqual(
      resolveSmtpConfig({
        gmailUser: "studio@example.com",
        gmailAppPassword: "pw",
        socketTimeoutMs: "500",
      }),
      { ok: false, reason: "invalid_timeout" },
    );

    const valid = resolveSmtpConfig({
      gmailUser: "studio@example.com",
      gmailAppPassword: "pw",
      contactToEmail: "inbox@example.com",
    });
    assert.equal(valid.ok, true);
    assert.equal(valid.config.connectionTimeoutMs, 10_000);
    assert.equal(valid.config.greetingTimeoutMs, 10_000);
    assert.equal(valid.config.socketTimeoutMs, 30_000);
  });

  it("enforces TLS verification, explicit timeouts, and disabled file/URL access", () => {
    const valid = resolveSmtpConfig({
      gmailUser: "studio@example.com",
      gmailAppPassword: "pw",
    });
    assert.equal(valid.ok, true);
    const opts = buildSmtpTransportOptions(valid.config);
    assert.equal(opts.port, 465);
    assert.equal(opts.secure, true);
    assert.equal(opts.tls.rejectUnauthorized, true);
    assert.equal(opts.disableFileAccess, true);
    assert.equal(opts.disableUrlAccess, true);
    assert.equal(opts.logger, false);
    assert.equal(opts.debug, false);
  });

  it("uses structured addresses, escapes HTML including single quotes, and omits cc/bcc/attachments", () => {
    const valid = resolveSmtpConfig({
      gmailUser: "studio@example.com",
      gmailAppPassword: "pw",
      contactToEmail: "inbox@example.com",
    });
    assert.equal(valid.ok, true);
    const msg = buildContactMailMessage(
      {
        name: "Alice O'Connor\r\nBcc: evil@x.com",
        email: "alice@example.com",
        message: "<b>Hi</b> & 'test'\nNext line",
        topics: ["Brand Identity"],
      },
      valid.config,
    );

    assert.deepEqual(msg.from, { name: "Creative Cat website", address: "studio@example.com" });
    assert.deepEqual(msg.to, { name: "Creative Cat", address: "inbox@example.com" });
    assert.equal(msg.replyTo.address, "alice@example.com");
    assert.equal(msg.replyTo.name.includes("\r"), false);
    assert.equal(msg.replyTo.name.includes("\n"), false);
    assert.equal("cc" in msg, false);
    assert.equal("bcc" in msg, false);
    assert.equal("attachments" in msg, false);
    assert.equal(escapeHtml(`&<>"'`), "&amp;&lt;&gt;&quot;&#39;");
    assert.equal(msg.html.includes("<script>"), false);
    assert.equal(msg.html.includes("&lt;b&gt;Hi&lt;/b&gt; &amp; &#39;test&#39;"), true);
    assert.equal(msg.text.includes("\nNext line"), true);
  });

  it("classifies SMTP failures conservatively", () => {
    assert.equal(classifySmtpError({ code: "EAUTH" }), "safe_pre_send");
    assert.equal(classifySmtpError({ code: "ECONNREFUSED" }), "safe_pre_send");
    assert.equal(classifySmtpError({ code: "ENOTFOUND" }), "safe_pre_send");
    assert.equal(classifySmtpError({ code: "ETIMEDOUT" }), "timeout");
    assert.equal(classifySmtpError({ code: "ESOCKETTIMEDOUT" }), "timeout");
    assert.equal(classifySmtpError(new Error("Connection timed out")), "timeout");
    assert.equal(classifySmtpError({ code: "ECONNRESET" }), "ambiguous");
    assert.equal(classifySmtpError(new Error("Unknown SMTP failure")), "ambiguous");
  });
});

describe("I04-F: IPv6 canonicalization & bounded storage near 10k capacity", () => {
  it("canonicalizes equivalent IPv6 and IPv4-mapped IPv6 representations identically", () => {
    const a = normalizeIp("2001:db8::1");
    const b = normalizeIp("2001:0DB8:0000:0000:0000:0000:0000:0001");
    const c = normalizeIp("2001:db8:0:0:0:0:0:1");
    assert.equal(a, b);
    assert.equal(b, c);
    assert.equal(hmacIdentifier("ip", a, SECRET), hmacIdentifier("ip", b, SECRET));

    assert.equal(normalizeIp("::ffff:192.0.2.1"), "192.0.2.1");
    assert.equal(normalizeIp("0:0:0:0:0:ffff:192.0.2.1"), "192.0.2.1");
    assert.equal(normalizeIp("::ffff:c000:0201"), "192.0.2.1");
    assert.equal(normalizeIp("2001:db8:::1"), null);
  });

  it("prunes expired entries cleanly at 10,000-key capacity and fails closed if still full", async () => {
    let now = 1_000_000;
    const store = createBoundedMemoryStore({ maxKeys: 10_000, now: () => now });
    for (let i = 0; i < 10_000; i++) {
      await store.consumeRateLimit(`k:${i}`, 5, 10);
    }
    await assert.rejects(() => store.consumeRateLimit("k:overflow", 5, 10), SecurityStoreCapacityError);

    now += 11_000;
    const res = await store.consumeRateLimit("k:after-expire", 5, 10);
    assert.equal(res.allowed, true);
    assert.equal(store.size(), 1);
  });
});

describe("I04-H: Privacy-preserving structured telemetry", () => {
  it("emits safe structured JSON, sanitizes injection tokens, and throttles event floods", () => {
    resetTelemetryBucketsForTests();
    const lines = [];
    const sink = (line) => lines.push(line);

    emitSecurityEvent(
      {
        event: "validation_failed",
        correlationId: "corr-123",
        status: 422,
        layer: "validation",
        reason: "bad\n{\"injected\":true}",
        durationMs: 12.7,
      },
      sink,
      1_000_000,
    );
    assert.equal(lines.length, 1);
    const parsed = JSON.parse(lines[0]);
    assert.equal(parsed.event, "validation_failed");
    assert.equal(parsed.correlationId, "corr-123");
    assert.equal(parsed.status, 422);
    assert.equal(parsed.reason, "sanitized");
    assert.equal(parsed.durationMs, 13);

    // Flood test: cap is 60 per event per 60s window for non-500 rejection events.
    let emitted = 1;
    for (let i = 0; i < 80; i++) {
      if (
        emitSecurityEvent(
          {
            event: "validation_failed",
            correlationId: `c-${i}`,
            status: 422,
            layer: "validation",
          },
          sink,
          1_000_100,
        )
      ) {
        emitted++;
      }
    }
    assert.equal(emitted, 60);
  });
});

describe("I04-I/K: Full route-handler integration & telemetry privacy", () => {
  it("never logs PII/secrets and records 1 SMTP call on valid submission", async () => {
    resetTelemetryBucketsForTests();
    const logs = [];
    let smtpCalls = 0;
    const store = createBoundedMemoryStore();

    const res = await processContactRequest(makePost(VALID_BODY), {
      env: BASE_ENV,
      store,
      verifyTurnstile: async () => ({ ok: true }),
      sendMail: async () => {
        smtpCalls++;
      },
      telemetrySink: (line) => logs.push(line),
    });

    assert.equal(res.status, 200);
    assert.equal(smtpCalls, 1);
    assert.equal(logs.length, 1);
    const combined = logs.join("\n");
    assert.equal(combined.includes("Alice"), false);
    assert.equal(combined.includes("alice@example.com"), false);
    assert.equal(combined.includes("xss"), false);
    assert.equal(combined.includes("198.51.100.7"), false);
    assert.equal(combined.includes("valid-token"), false);
    assert.equal(combined.includes("secret-app-password-value"), false);
    assert.equal(JSON.parse(logs[0]).event, "submission_accepted");
  });

  it("allows safe retry after confirmed pre-send failure and locks after ambiguous/timeout failure", async () => {
    resetTelemetryBucketsForTests();
    const logs = [];
    const store = createBoundedMemoryStore();
    let mode = "safe";
    let smtpCalls = 0;

    const sendMail = async () => {
      smtpCalls++;
      if (mode === "safe") {
        throw Object.assign(new Error("auth failed"), { code: "EAUTH" });
      }
      if (mode === "timeout") {
        throw Object.assign(new Error("socket timeout"), { code: "ETIMEDOUT" });
      }
    };

    const deps = {
      env: { ...BASE_ENV, rateLimitMax: "20", emailRateLimitMax: "20" },
      store,
      verifyTurnstile: async () => ({ ok: true }),
      sendMail,
      telemetrySink: (line) => logs.push(line),
    };

    // 1. Confirmed pre-send failure -> 502, releases duplicate reservation.
    const r1 = await processContactRequest(makePost(VALID_BODY), deps);
    assert.equal(r1.status, 502);

    // 2. Retry is allowed -> now simulate timeout (ambiguous) -> 502, locks reservation.
    mode = "timeout";
    const r2 = await processContactRequest(makePost(VALID_BODY), deps);
    assert.equal(r2.status, 502);

    // 3. Subsequent retry is suppressed as 409 (no 3rd SMTP call!).
    mode = "ok";
    const r3 = await processContactRequest(makePost(VALID_BODY), deps);
    assert.equal(r3.status, 409);
    assert.equal(smtpCalls, 2);
  });

  it("returns 200 and logs reservation_update_failed if post-SMTP reservation update fails", async () => {
    resetTelemetryBucketsForTests();
    const logs = [];
    const inner = createBoundedMemoryStore();
    const flakyStore = {
      ...inner,
      completeDuplicate: async () => {
        throw new Error("store blip");
      },
    };

    const res = await processContactRequest(makePost(VALID_BODY), {
      env: BASE_ENV,
      store: flakyStore,
      verifyTurnstile: async () => ({ ok: true }),
      sendMail: async () => {},
      telemetrySink: (line) => logs.push(line),
    });

    assert.equal(res.status, 200);
    const events = logs.map((l) => JSON.parse(l).event);
    assert.ok(events.includes("reservation_update_failed"));
    assert.ok(events.includes("submission_accepted"));
  });

  it("rejects invalid SMTP config with 503 and 0 SMTP invocations", async () => {
    resetTelemetryBucketsForTests();
    const logs = [];
    let smtpCalls = 0;

    const res = await processContactRequest(makePost(VALID_BODY), {
      env: { ...BASE_ENV, gmailAppPassword: "" },
      store: createBoundedMemoryStore(),
      verifyTurnstile: async () => ({ ok: true }),
      sendMail: async () => {
        smtpCalls++;
      },
      telemetrySink: (line) => logs.push(line),
    });

    assert.equal(res.status, 503);
    assert.equal(smtpCalls, 0);
    assert.equal(JSON.parse(logs[0]).event, "smtp_configuration_error");
  });
});
