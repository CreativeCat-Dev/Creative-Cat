import assert from "node:assert/strict";
import { describe, it } from "node:test";

import {
  CONTACT_MAX,
  CONTACT_MAX_BODY_BYTES,
  hasUnsupportedContentEncoding,
  isJsonContentType,
  parseAllowedOrigins,
  readBoundedJsonBody,
  validateContactPayload,
  validateRequestOrigin,
} from "../../lib/contact-validation.ts";

function makeJsonRequest(
  body,
  headers = {},
  { includeContentLength = false, overrideContentLength } = {},
) {
  const bytes =
    typeof body === "string"
      ? new TextEncoder().encode(body)
      : body instanceof Uint8Array
        ? body
        : new TextEncoder().encode(JSON.stringify(body));

  const hdrs = new Headers({
    "content-type": "application/json",
    ...headers,
  });
  if (overrideContentLength !== undefined) {
    hdrs.set("content-length", String(overrideContentLength));
  } else if (includeContentLength) {
    hdrs.set("content-length", String(bytes.byteLength));
  }

  let cancelled = false;
  let offset = 0;
  const chunkSize = 8192;
  const stream = new ReadableStream({
    pull(controller) {
      if (offset >= bytes.byteLength) {
        controller.close();
        return;
      }
      const end = Math.min(offset + chunkSize, bytes.byteLength);
      controller.enqueue(bytes.subarray(offset, end));
      offset = end;
    },
    cancel() {
      cancelled = true;
    },
  });

  const request = new Request("https://portfolio.creativecat.digital/api/contact", {
    method: "POST",
    headers: hdrs,
    body: stream,
    duplex: "half",
  });

  return { request, wasCancelled: () => cancelled };
}

describe("I01-A: Content-Type & Content-Encoding", () => {
  it("accepts application/json with no charset or utf-8 charset", () => {
    assert.equal(isJsonContentType("application/json"), true);
    assert.equal(isJsonContentType("APPLICATION/JSON"), true);
    assert.equal(isJsonContentType("application/json; charset=utf-8"), true);
    assert.equal(isJsonContentType('application/json; charset="UTF-8"'), true);
    assert.equal(isJsonContentType("application/json; charset=utf8"), true);
  });

  it("rejects missing, non-JSON, non-UTF-8, and unexpected parameter Content-Types", () => {
    assert.equal(isJsonContentType(null), false);
    assert.equal(isJsonContentType(""), false);
    assert.equal(isJsonContentType("text/plain"), false);
    assert.equal(isJsonContentType("multipart/form-data; boundary=abc"), false);
    assert.equal(isJsonContentType("application/x-www-form-urlencoded"), false);
    assert.equal(isJsonContentType("application/json; charset=iso-8859-1"), false);
    assert.equal(isJsonContentType("application/json; foo=bar"), false);
  });

  it("rejects unsupported content encodings and allows identity/absent", () => {
    assert.equal(hasUnsupportedContentEncoding(null), false);
    assert.equal(hasUnsupportedContentEncoding(""), false);
    assert.equal(hasUnsupportedContentEncoding("identity"), false);
    assert.equal(hasUnsupportedContentEncoding("gzip"), true);
    assert.equal(hasUnsupportedContentEncoding("br"), true);
    assert.equal(hasUnsupportedContentEncoding("deflate"), true);
    assert.equal(hasUnsupportedContentEncoding("identity, gzip"), true);
  });
});

describe("I01-A: Bounded JSON Body Reader", () => {
  it("parses valid JSON within limit", async () => {
    const { request } = makeJsonRequest({ name: "Ada" }, {}, { includeContentLength: true });
    const res = await readBoundedJsonBody(request, CONTACT_MAX_BODY_BYTES);
    assert.equal(res.ok, true);
    assert.deepEqual(res.data, { name: "Ada" });
  });

  it("rejects oversized Content-Length before parsing and cancels stream", async () => {
    const { request, wasCancelled } = makeJsonRequest(
      { name: "Ada" },
      {},
      { overrideContentLength: CONTACT_MAX_BODY_BYTES + 1 },
    );
    const res = await readBoundedJsonBody(request, CONTACT_MAX_BODY_BYTES);
    assert.equal(res.ok, false);
    assert.equal(res.status, 413);
    assert.equal(wasCancelled(), true);
  });

  it("rejects streamed oversized body when Content-Length is missing", async () => {
    const big = "x".repeat(CONTACT_MAX_BODY_BYTES + 100);
    const { request, wasCancelled } = makeJsonRequest(JSON.stringify({ message: big }));
    const res = await readBoundedJsonBody(request, CONTACT_MAX_BODY_BYTES);
    assert.equal(res.ok, false);
    assert.equal(res.status, 413);
    assert.equal(wasCancelled(), true);
  });

  it("rejects streamed oversized body even with misleading small Content-Length", async () => {
    const big = "x".repeat(CONTACT_MAX_BODY_BYTES + 50);
    const { request, wasCancelled } = makeJsonRequest(
      JSON.stringify({ message: big }),
      {},
      { overrideContentLength: 20 },
    );
    const res = await readBoundedJsonBody(request, CONTACT_MAX_BODY_BYTES);
    assert.equal(res.ok, false);
    assert.equal(res.status, 413);
    assert.equal(wasCancelled(), true);
  });

  it("rejects negative or non-numeric Content-Length with 400", async () => {
    const { request: r1 } = makeJsonRequest({ a: 1 }, {}, { overrideContentLength: "-5" });
    assert.equal((await readBoundedJsonBody(r1, CONTACT_MAX_BODY_BYTES)).status, 400);

    const { request: r2 } = makeJsonRequest({ a: 1 }, {}, { overrideContentLength: "abc" });
    assert.equal((await readBoundedJsonBody(r2, CONTACT_MAX_BODY_BYTES)).status, 400);
  });

  it("rejects empty body, malformed JSON, and invalid UTF-8 with 400", async () => {
    const { request: empty } = makeJsonRequest("");
    assert.equal((await readBoundedJsonBody(empty, CONTACT_MAX_BODY_BYTES)).status, 400);

    const { request: badJson } = makeJsonRequest("{not valid json");
    assert.equal((await readBoundedJsonBody(badJson, CONTACT_MAX_BODY_BYTES)).status, 400);

    const invalidUtf8 = new Uint8Array([0xff, 0xfe, 0xfd]);
    const { request: badUtf8 } = makeJsonRequest(invalidUtf8);
    assert.equal((await readBoundedJsonBody(badUtf8, CONTACT_MAX_BODY_BYTES)).status, 400);
  });
});

describe("I01-B: Origin Protection", () => {
  it("normalizes exact origins and discards wildcards and invalid entries", () => {
    const allowed = parseAllowedOrigins(
      "https://portfolio.creativecat.digital/, *, https://*.evil.test, not-a-url, http://localhost:3000/contact",
    );
    assert.deepEqual([...allowed].sort(), [
      "http://localhost:3000",
      "https://portfolio.creativecat.digital",
    ]);
  });

  it("accepts matching exact Origin and rejects unauthorized/null/malformed Origins", () => {
    const allowed = parseAllowedOrigins("https://portfolio.creativecat.digital");

    const ok = new Request("https://portfolio.creativecat.digital/api/contact", {
      method: "POST",
      headers: { origin: "https://portfolio.creativecat.digital" },
    });
    assert.equal(validateRequestOrigin(ok, allowed).ok, true);

    for (const origin of ["https://evil.example", "null", "not-a-url", "https://portfolio.creativecat.digital.evil.com"]) {
      const bad = new Request("https://portfolio.creativecat.digital/api/contact", {
        method: "POST",
        headers: { origin },
      });
      const res = validateRequestOrigin(bad, allowed);
      assert.equal(res.ok, false);
      assert.equal(res.status, 403);
    }
  });

  it("handles missing Origin explicitly via Sec-Fetch-Site and Referer", () => {
    const allowed = parseAllowedOrigins("https://portfolio.creativecat.digital");

    const crossSite = new Request("https://portfolio.creativecat.digital/api/contact", {
      method: "POST",
      headers: { "sec-fetch-site": "cross-site" },
    });
    assert.equal(validateRequestOrigin(crossSite, allowed).status, 403);

    const badRef = new Request("https://portfolio.creativecat.digital/api/contact", {
      method: "POST",
      headers: { referer: "https://evil.example/page" },
    });
    assert.equal(validateRequestOrigin(badRef, allowed).status, 403);

    const goodRef = new Request("https://portfolio.creativecat.digital/api/contact", {
      method: "POST",
      headers: { referer: "https://portfolio.creativecat.digital/contact" },
    });
    assert.equal(validateRequestOrigin(goodRef, allowed).ok, true);

    const apiClient = new Request("https://portfolio.creativecat.digital/api/contact", {
      method: "POST",
    });
    assert.equal(validateRequestOrigin(apiClient, allowed).ok, true);
  });
});

describe("I01-C: Strict Input Validation", () => {
  const valid = {
    name: "René Müller — বাংলা",
    email: "rene@example.com",
    message: "Line 1: Hello!\nLine 2: We'd love to discuss a brand redesign & motion system.",
    topics: ["Brand Identity", "Motion & Video"],
    company: "",
  };

  it("accepts valid international names, multilingual messages, punctuation, and line breaks", () => {
    const res = validateContactPayload(valid);
    assert.equal(res.ok, true);
    assert.equal(res.value.name, valid.name);
    assert.equal(res.value.message, valid.message);
    assert.deepEqual(res.value.topics, valid.topics);
  });

  it("rejects null, array, and primitive root payloads", () => {
    for (const payload of [null, [], "str", 123, true]) {
      const res = validateContactPayload(payload);
      assert.equal(res.ok, false);
      assert.equal(res.status, 422);
    }
  });

  it("rejects missing, invalid-type, and whitespace-only required fields", () => {
    for (const patch of [
      { name: undefined },
      { name: 123 },
      { name: "   " },
      { email: undefined },
      { email: "not-an-email" },
      { email: "a..b@example.com" },
      { email: "a@b" },
      { message: undefined },
      { message: [] },
      { message: "\n  \t  " },
    ]) {
      const res = validateContactPayload({ ...valid, ...patch });
      assert.equal(res.ok, false);
      assert.equal(res.status, 422);
    }
  });

  it("rejects oversized fields instead of silently truncating", () => {
    assert.equal(validateContactPayload({ ...valid, name: "a".repeat(CONTACT_MAX.name + 1) }).status, 422);
    assert.equal(
      validateContactPayload({
        ...valid,
        email: `${"a".repeat(60)}@${"b".repeat(150)}.com`,
      }).status,
      422,
    );
    assert.equal(validateContactPayload({ ...valid, message: "m".repeat(CONTACT_MAX.message + 1) }).status, 422);
    assert.equal(validateContactPayload({ ...valid, company: "c".repeat(CONTACT_MAX.company + 1) }).status, 422);
  });

  it("rejects unknown topics, non-array topics, and oversized topic lists", () => {
    assert.equal(validateContactPayload({ ...valid, topics: ["Unknown Topic"] }).status, 422);
    assert.equal(validateContactPayload({ ...valid, topics: "Brand Identity" }).status, 422);
    assert.equal(validateContactPayload({ ...valid, topics: new Array(8).fill("Other") }).status, 422);
  });

  it("rejects unexpected and prototype-related properties", () => {
    assert.equal(validateContactPayload({ ...valid, to: "attacker@evil.com" }).status, 422);
    assert.equal(validateContactPayload({ ...valid, from: "spoof@evil.com" }).status, 422);
    assert.equal(validateContactPayload({ ...valid, subject: "override" }).status, 422);

    const withProto = JSON.parse(
      JSON.stringify(valid).slice(0, -1) + ',"__proto__":{"polluted":true}}',
    );
    assert.equal(validateContactPayload(withProto).status, 422);
    assert.equal(validateContactPayload({ ...valid, constructor: "x" }).status, 422);
  });

  it("rejects header-bound control chars (CRLF/NUL) and message NUL bytes", () => {
    assert.equal(validateContactPayload({ ...valid, name: "Alice\r\nBcc: evil@example.com" }).status, 422);
    assert.equal(validateContactPayload({ ...valid, email: "alice@example.com\n" }).status, 422);
    assert.equal(validateContactPayload({ ...valid, name: "Alice\0Bob" }).status, 422);
    assert.equal(validateContactPayload({ ...valid, message: "Hello\0World" }).status, 422);
  });

  it("rejects invalid honeypot types and preserves valid filled honeypot string", () => {
    assert.equal(validateContactPayload({ ...valid, company: 42 }).status, 422);
    const hp = validateContactPayload({ ...valid, company: "Acme Bot Corp" });
    assert.equal(hp.ok, true);
    assert.equal(hp.value.company, "Acme Bot Corp");
  });
});
