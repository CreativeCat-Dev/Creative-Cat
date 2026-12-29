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
  name: "Ada Lovelace",
  email: "ada@example.com",
  message: "Testing I06 final acceptance checks.",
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

describe("I06-C: Sustained near-capacity store behavior", () => {
  it("never exceeds maxKeys under sustained churn and prunes expired keys cleanly", async () => {
    let now = 1_000_000;
    const maxKeys = 10_000;
    const store = createBoundedMemoryStore({ maxKeys, now: () => now });

    const start = performance.now();
    for (let i = 0; i < maxKeys; i++) {
      await store.consumeRateLimit(`k:${i}`, 5, 10);
    }
    assert.equal(store.size(), maxKeys);

    // Must fail closed instead of exceeding capacity or evicting live entries.
    await assert.rejects(
      () => store.consumeRateLimit("k:over", 5, 10),
      SecurityStoreCapacityError,
    );
    assert.equal(store.size(), maxKeys);

    // Advance past TTL and sustain 2,000 more operations across fresh keys.
    now += 11_000;
    for (let i = 0; i < 2_000; i++) {
      const r = await store.consumeRateLimit(`k2:${i}`, 5, 10);
      assert.equal(r.allowed, true);
    }
    const elapsedMs = performance.now() - start;
    assert.equal(store.size(), 2_000);
    assert.ok(elapsedMs < 5_000, `Unexpectedly slow near-capacity store churn: ${elapsedMs}ms`);
  });
});

describe("I06-D: Heartbeat cleanup & unhandled-rejection safety", () => {
  it("handles renewal exceptions safely without crashing or duplicating SMTP", async () => {
    const inner = createBoundedMemoryStore();
    const flakyStore = {
      ...inner,
      renewDuplicate: async () => {
        throw new Error("renewal outage");
      },
    };
    const logs = [];
    let smtpCalls = 0;

    const res = await processContactRequest(makePost(VALID_BODY), {
      env: BASE_ENV,
      store: flakyStore,
      verifyTurnstile: async () => ({ ok: true }),
      sendMail: async () => {
        smtpCalls++;
      },
      telemetrySink: (line) => logs.push(line),
    });

    assert.equal(res.status, 200);
    assert.equal(smtpCalls, 1);
    assert.equal(JSON.parse(logs[logs.length - 1]).event, "submission_accepted");
  });
});

describe("I06-I/J: Secret exposure & environment documentation audit", () => {
  it("excludes all server-only secret names from client-side contact files", () => {
    const clientFiles = [
      "components/contact/contact-form.tsx",
      "components/contact/contact-turnstile.tsx",
      "lib/contact-client.ts",
    ];
    const forbidden = [
      "TURNSTILE_SECRET_KEY",
      "GMAIL_USER",
      "GMAIL_APP_PASSWORD",
      "CONTACT_TO_EMAIL",
      "CONTACT_SECURITY_HMAC_SECRET",
      "UPSTASH_REDIS_REST_TOKEN",
      "UPSTASH_REDIS_REST_URL",
    ];
    for (const rel of clientFiles) {
      const src = fs.readFileSync(path.join(ROOT, rel), "utf8");
      for (const secretName of forbidden) {
        assert.equal(src.includes(secretName), false, `${rel} references ${secretName}`);
      }
    }
  });

  it("documents .env.example safely and permits it in .gitignore", () => {
    const envExample = fs.readFileSync(path.join(ROOT, ".env.example"), "utf8");
    const gitignore = fs.readFileSync(path.join(ROOT, ".gitignore"), "utf8");

    assert.match(gitignore, /^\.env\*$/m);
    assert.match(gitignore, /^!\.env\.example$/m);
    assert.match(envExample, /^SITE_ALLOW_INDEXING=false$/m);
    assert.match(envExample, /^CONTACT_TRUSTED_PROXY_MODE=none$/m);
    assert.match(envExample, /^GMAIL_APP_PASSWORD=$/m);
    assert.match(envExample, /^TURNSTILE_SECRET_KEY=$/m);
    assert.match(envExample, /^CONTACT_SECURITY_HMAC_SECRET=$/m);
    assert.match(envExample, /RESERVED FUTURE CONFIGURATION/i);
  });
});
