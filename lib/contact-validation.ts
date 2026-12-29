/**
 * Shared request boundary, origin validation, and strict payload validation
 * helpers for `POST /api/contact` (CC-SEC-001 I01).
 *
 * Pure TypeScript with zero external dependencies so it can be reused by both
 * the Next.js Route Handler and Node.js built-in test runner regression tests.
 */

export const CONTACT_MAX_BODY_BYTES = 32 * 1024; // 32 KiB

export const CONTACT_MAX = {
  name: 120,
  email: 200,
  message: 5000,
  company: 200,
  turnstileToken: 2048,
} as const;

export const CONTACT_TOPICS = new Set<string>([
  "Brand Identity",
  "Digital Experience",
  "Campaign & Content",
  "Print & Collateral",
  "Motion & Video",
  "Social Media",
  "Other",
]);

export const CONTACT_ALLOWED_KEYS = new Set<string>([
  "name",
  "email",
  "message",
  "topics",
  "company",
  "turnstileToken",
]);

const FORBIDDEN_PROTO_KEYS = new Set(["__proto__", "constructor", "prototype"]);

// ASCII control characters (C0 + DEL), used to reject header-bound injection.
const HEADER_CONTROL_RE = /[\x00-\x1f\x7f]/;

// Disallowed control chars inside message body (preserves \t, \n, \r).
const MESSAGE_CONTROL_RE = /[\x00-\x08\x0b\x0c\x0e-\x1f\x7f]/;

// Strict practical email regex: single @, non-empty local/domain parts, no spaces.
const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

export type RequestBoundaryError = {
  ok: false;
  status: 400 | 403 | 413 | 415 | 422;
  error: string;
};

export type ValidatedContactPayload = {
  name: string;
  email: string;
  message: string;
  topics: string[];
  company: string;
  turnstileToken?: string;
};

export function resolveMaxBodyBytes(envValue?: string): number {
  if (!envValue) return CONTACT_MAX_BODY_BYTES;
  const trimmed = envValue.trim();
  if (!/^\d+$/.test(trimmed)) return CONTACT_MAX_BODY_BYTES;
  const parsed = Number.parseInt(trimmed, 10);
  if (!Number.isSafeInteger(parsed) || parsed < 1024 || parsed > 1024 * 1024) {
    return CONTACT_MAX_BODY_BYTES;
  }
  return parsed;
}

/**
 * Accepts `application/json` with no charset or `charset=utf-8` (case-insensitive).
 * Rejects all other media types and unsupported charsets.
 */
export function isJsonContentType(header: string | null): boolean {
  if (!header) return false;
  const parts = header.split(";").map((part) => part.trim().toLowerCase());
  const mime = parts[0];
  if (mime !== "application/json") return false;

  for (let i = 1; i < parts.length; i++) {
    const param = parts[i];
    if (!param) continue;
    const eq = param.indexOf("=");
    if (eq === -1) return false;
    const key = param.slice(0, eq).trim();
    const rawVal = param.slice(eq + 1).trim();
    const val = rawVal.replace(/^"|"$/g, "");
    if (key === "charset") {
      if (val !== "utf-8" && val !== "utf8") return false;
    } else {
      return false;
    }
  }
  return true;
}

/**
 * Rejects explicit content encodings other than `identity`.
 */
export function hasUnsupportedContentEncoding(header: string | null): boolean {
  if (!header) return false;
  const tokens = header
    .split(",")
    .map((t) => t.trim().toLowerCase())
    .filter(Boolean);
  if (tokens.length === 0) return false;
  return tokens.some((token) => token !== "identity");
}

/**
 * Parses a comma-separated list of allowed origins into exact normalized origins.
 * Wildcards (`*`) and invalid URLs are silently discarded so they can never match.
 */
export function parseAllowedOrigins(
  raw: string | undefined,
  fallbackOrigin?: string,
): Set<string> {
  const result = new Set<string>();
  const addNormalized = (candidate: string | undefined) => {
    if (!candidate) return;
    const trimmed = candidate.trim();
    if (!trimmed || trimmed === "*" || trimmed.includes("*")) return;
    try {
      const parsed = new URL(trimmed);
      if (parsed.protocol !== "http:" && parsed.protocol !== "https:") return;
      if (parsed.origin && parsed.origin !== "null") {
        result.add(parsed.origin);
      }
    } catch {
      // Ignore malformed origin entries.
    }
  };

  if (raw && raw.trim().length > 0) {
    for (const part of raw.split(",")) {
      addNormalized(part);
    }
  } else {
    addNormalized(fallbackOrigin);
  }

  return result;
}

/**
 * Defense-in-depth origin check for browser-originated requests.
 *
 * Policy:
 * - If `Origin` is present: must parse to an exact HTTP(S) origin in `allowedOrigins`.
 *   (`Origin: null` and malformed origins are rejected with 403.)
 * - If `Origin` is absent:
 *   - `Sec-Fetch-Site: cross-site` is rejected with 403.
 *   - If `Referer` is present, its normalized origin must be in `allowedOrigins`.
 *   - If neither `Origin` nor `Referer` is present (e.g. non-browser API client),
 *     the request is allowed to proceed to validation, bot defense, and rate limiting.
 */
export function validateRequestOrigin(
  request: Request,
  allowedOrigins: Set<string>,
): { ok: true } | RequestBoundaryError {
  const originHeader = request.headers.get("origin");
  if (originHeader !== null) {
    const trimmed = originHeader.trim();
    if (!trimmed || trimmed === "null") {
      return { ok: false, status: 403, error: "Request origin is not allowed." };
    }
    try {
      const parsed = new URL(trimmed);
      if (
        (parsed.protocol !== "http:" && parsed.protocol !== "https:") ||
        !allowedOrigins.has(parsed.origin)
      ) {
        return { ok: false, status: 403, error: "Request origin is not allowed." };
      }
      return { ok: true };
    } catch {
      return { ok: false, status: 403, error: "Request origin is not allowed." };
    }
  }

  const secFetchSite = request.headers.get("sec-fetch-site")?.trim().toLowerCase();
  if (secFetchSite === "cross-site") {
    return { ok: false, status: 403, error: "Request origin is not allowed." };
  }

  const refererHeader = request.headers.get("referer");
  if (refererHeader !== null && refererHeader.trim() !== "") {
    try {
      const parsed = new URL(refererHeader.trim());
      if (
        (parsed.protocol !== "http:" && parsed.protocol !== "https:") ||
        !allowedOrigins.has(parsed.origin)
      ) {
        return { ok: false, status: 403, error: "Request origin is not allowed." };
      }
    } catch {
      return { ok: false, status: 403, error: "Request origin is not allowed." };
    }
  }

  return { ok: true };
}

/**
 * Reads a JSON request body with strict pre-parse byte limits:
 * 1. Rejects invalid or oversized `Content-Length` immediately (cancelling stream).
 * 2. Streams body bytes via `ReadableStream.getReader()`, cancelling on overflow
 *    regardless of missing or misleading `Content-Length`.
 * 3. Rejects empty bodies, invalid UTF-8, and malformed JSON with 400.
 */
export async function readBoundedJsonBody(
  request: Request,
  maxBytes: number,
): Promise<{ ok: true; data: unknown } | RequestBoundaryError> {
  const contentLengthHeader = request.headers.get("content-length");
  if (contentLengthHeader !== null) {
    const trimmed = contentLengthHeader.trim();
    if (!/^\d+$/.test(trimmed)) {
      return { ok: false, status: 400, error: "Invalid request." };
    }
    const declaredLength = Number.parseInt(trimmed, 10);
    if (!Number.isSafeInteger(declaredLength) || declaredLength < 0) {
      return { ok: false, status: 400, error: "Invalid request." };
    }
    if (declaredLength > maxBytes) {
      if (request.body) {
        await request.body.cancel().catch(() => {});
      }
      return { ok: false, status: 413, error: "Request body is too large." };
    }
  }

  if (!request.body) {
    return { ok: false, status: 400, error: "Invalid request." };
  }

  const reader = request.body.getReader();
  const chunks: Uint8Array[] = [];
  let totalBytes = 0;

  try {
    while (true) {
      const { done, value } = await reader.read();
      if (done) break;
      if (!value || value.byteLength === 0) continue;

      totalBytes += value.byteLength;
      if (totalBytes > maxBytes) {
        await reader.cancel().catch(() => {});
        return { ok: false, status: 413, error: "Request body is too large." };
      }
      chunks.push(value);
    }
  } catch {
    return { ok: false, status: 400, error: "Invalid request." };
  }

  if (totalBytes === 0) {
    return { ok: false, status: 400, error: "Invalid request." };
  }

  const merged = new Uint8Array(totalBytes);
  let offset = 0;
  for (const chunk of chunks) {
    merged.set(chunk, offset);
    offset += chunk.byteLength;
  }

  let text: string;
  try {
    text = new TextDecoder("utf-8", { fatal: true }).decode(merged);
  } catch {
    return { ok: false, status: 400, error: "Invalid request." };
  }

  try {
    const data: unknown = JSON.parse(text);
    return { ok: true, data };
  } catch {
    return { ok: false, status: 400, error: "Invalid request." };
  }
}

function isPlainObject(value: unknown): value is Record<string, unknown> {
  if (typeof value !== "object" || value === null || Array.isArray(value)) {
    return false;
  }
  const proto = Object.getPrototypeOf(value);
  return proto === Object.prototype || proto === null;
}

function isValidEmail(email: string): boolean {
  if (!EMAIL_RE.test(email)) return false;
  const atIndex = email.indexOf("@");
  if (atIndex === -1 || atIndex !== email.lastIndexOf("@")) return false;
  const local = email.slice(0, atIndex);
  const domain = email.slice(atIndex + 1);
  if (local.length === 0 || local.length > 64) return false;
  if (domain.length < 3 || domain.length > 253) return false;
  if (local.startsWith(".") || local.endsWith(".") || local.includes("..")) return false;
  if (domain.startsWith(".") || domain.endsWith(".") || domain.includes("..")) return false;
  const labels = domain.split(".");
  if (labels.length < 2) return false;
  for (const label of labels) {
    if (label.length === 0 || label.length > 63) return false;
    if (label.startsWith("-") || label.endsWith("-")) return false;
  }
  return true;
}

/**
 * Strictly validates the parsed contact request payload without silent truncation.
 * Preserves international names, multilingual messages, punctuation, and line breaks.
 */
export function validateContactPayload(
  raw: unknown,
): { ok: true; value: ValidatedContactPayload } | RequestBoundaryError {
  if (!isPlainObject(raw)) {
    return { ok: false, status: 422, error: "Please complete every field." };
  }

  const keys = Object.getOwnPropertyNames(raw);
  for (const key of keys) {
    if (FORBIDDEN_PROTO_KEYS.has(key) || !CONTACT_ALLOWED_KEYS.has(key)) {
      return { ok: false, status: 422, error: "Invalid request fields." };
    }
  }

  // Honeypot field: optional string, bounded length. Never silently accept non-strings.
  let company = "";
  if (Object.prototype.hasOwnProperty.call(raw, "company") && raw.company !== undefined) {
    if (typeof raw.company !== "string") {
      return { ok: false, status: 422, error: "Invalid request fields." };
    }
    if (raw.company.length > CONTACT_MAX.company) {
      return { ok: false, status: 422, error: "Invalid request fields." };
    }
    company = raw.company.trim();
  }

  // Optional Turnstile token (reserved for I02 integration): bounded string if supplied.
  let turnstileToken: string | undefined;
  if (
    Object.prototype.hasOwnProperty.call(raw, "turnstileToken") &&
    raw.turnstileToken !== undefined
  ) {
    if (typeof raw.turnstileToken !== "string") {
      return { ok: false, status: 422, error: "Invalid request fields." };
    }
    if (raw.turnstileToken.length > CONTACT_MAX.turnstileToken) {
      return { ok: false, status: 422, error: "Invalid request fields." };
    }
    turnstileToken = raw.turnstileToken.trim();
  }

  // Name: required, <= 120 chars, no header-bound control characters.
  if (typeof raw.name !== "string") {
    return { ok: false, status: 422, error: "Please complete every field." };
  }
  if (HEADER_CONTROL_RE.test(raw.name)) {
    return { ok: false, status: 422, error: "Invalid characters in name." };
  }
  const name = raw.name.trim();
  if (!name || name.length > CONTACT_MAX.name) {
    return { ok: false, status: 422, error: "Please provide a valid name." };
  }

  // Email: required, <= 200 chars, no header-bound control characters, valid syntax.
  if (typeof raw.email !== "string") {
    return { ok: false, status: 422, error: "Please complete every field." };
  }
  if (HEADER_CONTROL_RE.test(raw.email)) {
    return { ok: false, status: 422, error: "Invalid characters in email." };
  }
  const email = raw.email.trim();
  if (!email || email.length > CONTACT_MAX.email || !isValidEmail(email)) {
    return { ok: false, status: 422, error: "Please provide a valid email address." };
  }

  // Message: required, <= 5000 chars, preserves meaningful whitespace and line breaks.
  if (typeof raw.message !== "string") {
    return { ok: false, status: 422, error: "Please complete every field." };
  }
  if (MESSAGE_CONTROL_RE.test(raw.message)) {
    return { ok: false, status: 422, error: "Invalid characters in message." };
  }
  if (raw.message.length > CONTACT_MAX.message || raw.message.trim().length === 0) {
    return { ok: false, status: 422, error: "Please share a valid message." };
  }
  const message = raw.message.trim();

  // Topics: optional array of unique authoritative topic strings.
  const topics: string[] = [];
  if (Object.prototype.hasOwnProperty.call(raw, "topics") && raw.topics !== undefined) {
    if (!Array.isArray(raw.topics)) {
      return { ok: false, status: 422, error: "Invalid topics selection." };
    }
    if (raw.topics.length > CONTACT_TOPICS.size) {
      return { ok: false, status: 422, error: "Invalid topics selection." };
    }
    const seen = new Set<string>();
    for (const item of raw.topics) {
      if (typeof item !== "string" || !CONTACT_TOPICS.has(item)) {
        return { ok: false, status: 422, error: "Invalid topics selection." };
      }
      if (!seen.has(item)) {
        seen.add(item);
        topics.push(item);
      }
    }
  }

  return {
    ok: true,
    value: {
      name,
      email,
      message,
      topics,
      company,
      ...(turnstileToken !== undefined ? { turnstileToken } : {}),
    },
  };
}
