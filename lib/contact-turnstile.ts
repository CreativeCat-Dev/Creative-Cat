/**
 * Server-only Cloudflare Turnstile verification utility (CC-SEC-001 I02-V2).
 *
 * Uses native `fetch` with a bounded timeout covering BOTH request and
 * response-body reading. Fails closed on missing production config, provider
 * outages, timeouts, malformed responses, or hostname/action mismatches.
 * Never logs secrets or full tokens.
 */

export const TURNSTILE_SITEVERIFY_URL =
  "https://challenges.cloudflare.com/turnstile/v0/siteverify";
export const TURNSTILE_DEFAULT_ACTION = "contact_submit";
export const TURNSTILE_MAX_TOKEN_LENGTH = 2048;
export const TURNSTILE_DEFAULT_TIMEOUT_MS = 5000;

// Official Cloudflare Turnstile dummy/test secret keys.
// Never accepted when `isProduction` is true.
const CLOUDFLARE_TEST_SECRETS = new Set<string>([
  "1x0000000000000000000000000000000AA",
  "2x0000000000000000000000000000000AA",
  "3x0000000000000000000000000000000AA",
]);

const TOKEN_CONTROL_RE = /[\x00-\x1f\x7f]/;

export type TurnstileErrorCode =
  | "not_configured"
  | "test_secret_in_production"
  | "missing_or_invalid_token"
  | "expired_or_reused"
  | "token_rejected"
  | "hostname_mismatch"
  | "action_mismatch"
  | "timeout"
  | "provider_http_error"
  | "network_error"
  | "malformed_response";

export type TurnstileVerifyResult =
  | { ok: true }
  | { ok: false; status: 403 | 503; code: TurnstileErrorCode; error: string };

export type TurnstileVerifyOptions = {
  secret?: string;
  expectedHostnames?: string;
  expectedAction?: string;
  isProduction?: boolean;
  timeoutMs?: number;
  fetchImpl?: typeof fetch;
};

/**
 * Parses a comma-separated list of exact expected hostnames.
 * Lowercases, trims, strips trailing dots, and discards wildcards/URLs/ports.
 */
export function parseExpectedHostnames(raw: string | undefined): Set<string> {
  const result = new Set<string>();
  if (!raw || raw.trim() === "") return result;

  for (const part of raw.split(",")) {
    const cleaned = part.trim().toLowerCase().replace(/\.+$/, "");
    if (!cleaned) continue;
    if (cleaned.includes("*") || cleaned.includes("/") || cleaned.includes(":")) continue;
    if (!/^[a-z0-9.-]+$/.test(cleaned)) continue;
    if (cleaned.startsWith(".") || cleaned.endsWith(".") || cleaned.includes("..")) continue;
    result.add(cleaned);
  }
  return result;
}

function isPlainObject(value: unknown): value is Record<string, unknown> {
  if (typeof value !== "object" || value === null || Array.isArray(value)) return false;
  const proto = Object.getPrototypeOf(value);
  return proto === Object.prototype || proto === null;
}

function normalizeHostname(value: string): string {
  return value.trim().toLowerCase().replace(/\.+$/, "");
}

/**
 * Verifies a Turnstile token against Cloudflare's Siteverify endpoint.
 *
 * Intentionally omits `remoteip` until I03 establishes a trustworthy client
 * IP source for the confirmed hosting architecture.
 */
export async function verifyTurnstileToken(
  token: string | undefined,
  options: TurnstileVerifyOptions = {},
): Promise<TurnstileVerifyResult> {
  const secret = options.secret?.trim() ?? "";
  const isProduction = options.isProduction ?? process.env.NODE_ENV === "production";
  const expectedHostnames = parseExpectedHostnames(options.expectedHostnames);
  const expectedAction = (options.expectedAction?.trim() || TURNSTILE_DEFAULT_ACTION);
  const timeoutMs = options.timeoutMs ?? TURNSTILE_DEFAULT_TIMEOUT_MS;
  const fetchFn = options.fetchImpl ?? fetch;

  // Fail closed when required configuration is missing.
  if (!secret || expectedHostnames.size === 0) {
    return {
      ok: false,
      status: 503,
      code: "not_configured",
      error: "Verification is temporarily unavailable. Please try again later.",
    };
  }

  // Never accept Cloudflare dummy/test secrets in production.
  if (isProduction && CLOUDFLARE_TEST_SECRETS.has(secret)) {
    return {
      ok: false,
      status: 503,
      code: "test_secret_in_production",
      error: "Verification is temporarily unavailable. Please try again later.",
    };
  }

  // Validate token type, presence, length, and absence of control characters.
  if (
    typeof token !== "string" ||
    token.trim().length === 0 ||
    token.length > TURNSTILE_MAX_TOKEN_LENGTH ||
    TOKEN_CONTROL_RE.test(token)
  ) {
    return {
      ok: false,
      status: 403,
      code: "missing_or_invalid_token",
      error: "Please complete the verification check and try again.",
    };
  }

  const controller = new AbortController();
  const timer = setTimeout(() => {
    controller.abort();
  }, timeoutMs);

  let rawText: string;
  try {
    const form = new URLSearchParams();
    form.set("secret", secret);
    form.set("response", token.trim());

    const response = await fetchFn(TURNSTILE_SITEVERIFY_URL, {
      method: "POST",
      headers: {
        "Content-Type": "application/x-www-form-urlencoded",
      },
      body: form.toString(),
      signal: controller.signal,
      cache: "no-store",
    });

    if (!response.ok) {
      return {
        ok: false,
        status: 503,
        code: "provider_http_error",
        error: "Verification is temporarily unavailable. Please try again later.",
      };
    }

    // Body read is strictly raced against the same AbortController timeout budget.
    rawText = await new Promise<string>((resolve, reject) => {
      const onAbort = () => {
        void response.body?.cancel().catch(() => {});
        reject(new DOMException("Turnstile response body timeout", "AbortError"));
      };
      if (controller.signal.aborted) {
        onAbort();
        return;
      }
      controller.signal.addEventListener("abort", onAbort, { once: true });
      response.text().then(
        (text) => {
          controller.signal.removeEventListener("abort", onAbort);
          resolve(text);
        },
        (err) => {
          controller.signal.removeEventListener("abort", onAbort);
          reject(err);
        },
      );
    });
  } catch (err) {
    const isAbort =
      controller.signal.aborted ||
      (err instanceof Error && err.name === "AbortError");
    if (isAbort) {
      return {
        ok: false,
        status: 503,
        code: "timeout",
        error: "Verification timed out. Please try again.",
      };
    }
    return {
      ok: false,
      status: 503,
      code: "network_error",
      error: "Verification is temporarily unavailable. Please try again later.",
    };
  } finally {
    clearTimeout(timer);
  }

  let parsed: unknown;
  try {
    parsed = JSON.parse(rawText);
  } catch {
    return {
      ok: false,
      status: 503,
      code: "malformed_response",
      error: "Verification is temporarily unavailable. Please try again later.",
    };
  }

  if (!isPlainObject(parsed) || typeof parsed.success !== "boolean") {
    return {
      ok: false,
      status: 503,
      code: "malformed_response",
      error: "Verification is temporarily unavailable. Please try again later.",
    };
  }

  if (parsed.success !== true) {
    const codes = Array.isArray(parsed["error-codes"])
      ? parsed["error-codes"].filter((c): c is string => typeof c === "string")
      : [];
    const expiredOrReused = codes.includes("timeout-or-duplicate");
    return {
      ok: false,
      status: 403,
      code: expiredOrReused ? "expired_or_reused" : "token_rejected",
      error: expiredOrReused
        ? "Verification expired. Please complete the check again."
        : "Verification failed. Please try again.",
    };
  }

  // Validate expected hostname against authoritative configuration.
  if (typeof parsed.hostname !== "string" || !expectedHostnames.has(normalizeHostname(parsed.hostname))) {
    return {
      ok: false,
      status: 403,
      code: "hostname_mismatch",
      error: "Verification failed. Please try again.",
    };
  }

  // Validate expected action.
  if (typeof parsed.action !== "string" || parsed.action !== expectedAction) {
    return {
      ok: false,
      status: 403,
      code: "action_mismatch",
      error: "Verification failed. Please try again.",
    };
  }

  return { ok: true };
}
