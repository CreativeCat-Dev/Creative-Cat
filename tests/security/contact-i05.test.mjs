import assert from "node:assert/strict";
import fs from "node:fs";
import { registerHooks } from "node:module";
import path from "node:path";
import { describe, it } from "node:test";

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

const ROOT = path.resolve(import.meta.dirname, "../..");

const {
  CLIENT_FIELD_LIMITS,
  CLIENT_REQUEST_TIMEOUT_MS,
  formatCooldownLabel,
  mapHttpStatusMessage,
  parseRetryAfterSeconds,
  validateContactClientFields,
} = await import("../../lib/contact-client.ts");
const { CONTACT_MAX } = await import("../../lib/contact-validation.ts");
const { classifySmtpError } = await import("../../lib/contact-mail.ts");
const { createBoundedMemoryStore } = await import("../../lib/contact-rate-limit.ts");
const { emitSecurityEvent, resetTelemetryBucketsForTests } = await import(
  "../../lib/contact-telemetry.ts"
);

describe("I05-B/C/D/E: Client validation, Retry-After & safe HTTP mapping", () => {
  it("matches authoritative server field limits exactly", () => {
    assert.equal(CLIENT_FIELD_LIMITS.name, CONTACT_MAX.name);
    assert.equal(CLIENT_FIELD_LIMITS.email, CONTACT_MAX.email);
    assert.equal(CLIENT_FIELD_LIMITS.message, CONTACT_MAX.message);
    assert.equal(CLIENT_FIELD_LIMITS.company, CONTACT_MAX.company);
    assert.ok(CLIENT_REQUEST_TIMEOUT_MS >= 60_000);
  });

  it("validates whitespace-only, email format, oversized fields, and preserves Unicode/newlines", () => {
    const valid = validateContactClientFields({
      name: "René Müller — বাংলা",
      email: "rene@example.com",
      message: "Line 1\nLine 2 — excited to collaborate!",
    });
    assert.deepEqual(valid, {});

    const empty = validateContactClientFields({
      name: "   ",
      email: "bad..email@example.com",
      message: "\n\t  ",
    });
    assert.ok(empty.name);
    assert.ok(empty.email);
    assert.ok(empty.message);

    const tooLong = validateContactClientFields({
      name: "a".repeat(CONTACT_MAX.name + 1),
      email: `${"a".repeat(50)}@${"b".repeat(160)}.com`,
      message: "m".repeat(CONTACT_MAX.message + 1),
    });
    assert.ok(tooLong.name);
    assert.ok(tooLong.email);
    assert.ok(tooLong.message);
  });

  it("parses Retry-After safely (seconds, HTTP-date, clamping, invalid values)", () => {
    const now = Date.parse("2026-12-29T10:00:00.000Z");
    assert.equal(parseRetryAfterSeconds("45", now), 45);
    assert.equal(parseRetryAfterSeconds("99999", now), 3600);
    assert.equal(
      parseRetryAfterSeconds("Tue, 29 Dec 2026 10:02:00 GMT", now),
      120,
    );
    assert.equal(parseRetryAfterSeconds(null, now), null);
    assert.equal(parseRetryAfterSeconds("", now), null);
    assert.equal(parseRetryAfterSeconds("0", now), null);
    assert.equal(parseRetryAfterSeconds("-10", now), null);
    assert.equal(parseRetryAfterSeconds("not-a-number", now), null);
    assert.equal(parseRetryAfterSeconds("Tue, 29 Dec 2026 09:59:00 GMT", now), null);
  });

  it("maps every documented HTTP status to safe allow-listed copy", () => {
    const statuses = [200, 400, 403, 409, 413, 415, 422, 429, 502, 503, 500];
    for (const status of statuses) {
      const msg = mapHttpStatusMessage(status, 45);
      assert.equal(typeof msg, "string");
      assert.ok(msg.length > 10);
      assert.equal(msg.toLowerCase().includes("honeypot"), false);
      assert.equal(msg.toLowerCase().includes("smtp"), false);
      assert.equal(msg.toLowerCase().includes("inbox"), false);
    }
    assert.equal(formatCooldownLabel(1), "1 second");
    assert.equal(formatCooldownLabel(45), "45 seconds");
    assert.equal(formatCooldownLabel(90), "2 minutes");
  });
});

describe("I05-A/F/G: ContactForm & Turnstile frontend security contracts", () => {
  it("enforces synchronous ref lock, abort timeout, stale-response guard, and allow-listed errors", () => {
    const src = fs.readFileSync(
      path.join(ROOT, "components/contact/contact-form.tsx"),
      "utf8",
    );
    assert.match(src, /const inFlightRef = useRef\(false\);/);
    assert.match(src, /if \(inFlightRef\.current \|\| cooldownSeconds > 0\) return;/);
    assert.match(src, /inFlightRef\.current = true;/);
    assert.match(src, /inFlightRef\.current = false;/);
    assert.match(src, /new AbortController\(\)/);
    assert.match(src, /CLIENT_REQUEST_TIMEOUT_MS/);
    assert.match(src, /requestIdRef\.current !== currentRequestId/);
    assert.match(src, /mapHttpStatusMessage\(res\.status, retryAfter\)/);
    assert.match(src, /parseRetryAfterSeconds\(res\.headers\.get\("retry-after"\)\)/);
    assert.match(src, /aria-busy=\{status === "sending"\}/);
    assert.match(src, /maxLength=\{CLIENT_FIELD_LIMITS\.name\}/);
    assert.match(src, /maxLength=\{CLIENT_FIELD_LIMITS\.email\}/);
    assert.match(src, /maxLength=\{CLIENT_FIELD_LIMITS\.message\}/);
    assert.match(src, /maxLength=\{CLIENT_FIELD_LIMITS\.company\}/);
    assert.equal(src.includes("TURNSTILE_SECRET_KEY"), false);
  });

  it("ensures Turnstile singleton script, cleanup, reset, and no secret exposure", () => {
    const src = fs.readFileSync(
      path.join(ROOT, "components/contact/contact-turnstile.tsx"),
      "utf8",
    );
    assert.match(src, /let scriptPromise: Promise<void> \| null = null;/);
    assert.match(src, /window\.turnstile\.remove\(widgetIdRef\.current\)/);
    assert.match(src, /window\.turnstile\.reset\(widgetIdRef\.current\)/);
    assert.match(src, /onTokenChangeRef\.current\(""\)/);
    assert.match(src, /"expired-callback"/);
    assert.match(src, /"error-callback"/);
    assert.match(src, /"timeout-callback"/);
    assert.match(src, /\[siteKey, widgetTheme\]/);
    assert.equal(src.includes("TURNSTILE_SECRET_KEY"), false);
  });
});

describe("I05-I: Outstanding I04 safety corrections", () => {
  it("renews active in-flight duplicate reservations with ownership checks", async () => {
    let now = 1_000_000;
    const store = createBoundedMemoryStore({ maxKeys: 10, now: () => now });

    assert.deepEqual(await store.reserveDuplicate("fp", "owner-a", 60), { reserved: true });

    now += 40_000;
    // Wrong owner cannot renew.
    assert.equal(await store.renewDuplicate("fp", "owner-b", 60), false);
    // Correct owner extends lifetime past the original 60s expiry.
    assert.equal(await store.renewDuplicate("fp", "owner-a", 60), true);

    now += 40_000; // 80s since initial reserve, 40s since renewal -> still locked!
    const conflict = await store.reserveDuplicate("fp", "owner-c", 60);
    assert.equal(conflict.reserved, false);
    assert.equal(conflict.state, "in_flight");

    // Complete as sent; renewing a sent entry must return false.
    assert.equal(await store.completeDuplicate("fp", "owner-a", "sent", 60), true);
    assert.equal(await store.renewDuplicate("fp", "owner-a", 60), false);
  });

  it("treats SMTP errors in MAIL FROM / RCPT TO / DATA stage as ambiguous even with pre-send codes", () => {
    assert.equal(classifySmtpError({ code: "EAUTH" }), "safe_pre_send");
    assert.equal(classifySmtpError({ code: "ECONNREFUSED", command: "CONNECT" }), "safe_pre_send");
    assert.equal(classifySmtpError({ code: "ECONNREFUSED", command: "DATA" }), "ambiguous");
    assert.equal(classifySmtpError({ code: "EAUTH", command: "MAIL FROM" }), "ambiguous");
    assert.equal(classifySmtpError({ code: "ENOTFOUND", command: "RCPT TO" }), "ambiguous");
  });

  it("aggregates repetitive 5xx telemetry events and preserves suppressedCount in next window", () => {
    resetTelemetryBucketsForTests();
    const records = [];
    const sink = (_line, rec) => records.push(rec);

    for (let i = 0; i < 75; i++) {
      emitSecurityEvent(
        {
          event: "smtp_transport_error",
          correlationId: `c-${i}`,
          status: 502,
          layer: "smtp",
          reason: "ambiguous",
        },
        sink,
        1_000_000,
      );
    }
    assert.equal(records.length, 60);

    // Next minute window emits summary with suppressedCount = 15.
    emitSecurityEvent(
      {
        event: "smtp_transport_error",
        correlationId: "c-next",
        status: 502,
        layer: "smtp",
        reason: "ambiguous",
      },
      sink,
      1_061_000,
    );
    assert.equal(records.length, 61);
    assert.equal(records[60].suppressedCount, 15);
  });
});
