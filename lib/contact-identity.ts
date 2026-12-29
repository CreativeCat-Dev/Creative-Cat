import { createHmac } from "node:crypto";
import { isIP } from "node:net";

/**
 * Trusted client identity resolution & privacy-preserving HMAC helpers
 * (CC-SEC-001 I03-A).
 *
 * SECURITY BOUNDARY:
 * Do NOT trust `X-Forwarded-For`, `X-Real-IP`, or `CF-Connecting-IP` unless
 * the application origin is strictly behind the matching reverse proxy and
 * direct origin bypass is blocked at the network/firewall level.
 */

export type TrustedProxyMode = "none" | "single-hop-xff" | "cloudflare" | "vercel";

export type ClientIdentityResult =
  | { ok: true; ip: string; source: Exclude<TrustedProxyMode, "none"> }
  | {
      ok: false;
      reason: "proxy_unconfigured" | "unsupported_proxy_mode" | "missing_or_invalid_ip";
    };

const SUPPORTED_PROXY_MODES = new Set<string>([
  "none",
  "single-hop-xff",
  "cloudflare",
  "vercel",
]);

/**
 * Expands a valid IPv6 literal into 8 zero-padded lowercase 16-bit hex groups.
 * Returns null if the address cannot be parsed into exactly 8 groups.
 */
function expandIpv6(address: string): string[] | null {
  let working = address.toLowerCase();

  // Convert trailing dotted-quad IPv4 suffix (e.g. ::ffff:192.0.2.1) into two hex groups.
  const lastColon = working.lastIndexOf(":");
  if (lastColon !== -1 && working.includes(".")) {
    const tail = working.slice(lastColon + 1);
    if (isIP(tail) !== 4) return null;
    const octets = tail.split(".").map((n) => Number.parseInt(n, 10));
    const g1 = ((octets[0] << 8) | octets[1]).toString(16);
    const g2 = ((octets[2] << 8) | octets[3]).toString(16);
    working = `${working.slice(0, lastColon)}:${g1}:${g2}`;
  }

  const halves = working.split("::");
  if (halves.length > 2) return null;

  const left = halves[0] ? halves[0].split(":").filter(Boolean) : [];
  const right = halves.length === 2 && halves[1] ? halves[1].split(":").filter(Boolean) : [];

  const missing = 8 - (left.length + right.length);
  if ((halves.length === 2 && missing < 0) || (halves.length === 1 && missing !== 0)) {
    return null;
  }

  const full = halves.length === 2 ? [...left, ...Array(missing).fill("0"), ...right] : left;
  if (full.length !== 8) return null;

  const normalized: string[] = [];
  for (const part of full) {
    if (!/^[0-9a-f]{1,4}$/.test(part)) return null;
    normalized.push(part.padStart(4, "0"));
  }
  return normalized;
}

/**
 * Normalizes a single IPv4 or IPv6 literal to a canonical representation.
 * - Uses Node's `net.isIP`.
 * - Expands IPv6 to 8 zero-padded lowercase hex groups so compressed,
 *   expanded, uppercase, and lowercase equivalents produce identical keys.
 * - Converts IPv4-mapped IPv6 (`::ffff:192.0.2.1`, `0:0:0:0:0:ffff:c000:0201`,
 *   etc.) to canonical IPv4 (`192.0.2.1`).
 * - Rejects empty strings, brackets, ports, zone IDs, and malformed values.
 */
export function normalizeIp(raw: string | null | undefined): string | null {
  if (typeof raw !== "string") return null;
  const trimmed = raw.trim();
  if (!trimmed || trimmed.length > 64) return null;
  if (trimmed.includes("[") || trimmed.includes("]") || trimmed.includes("%")) return null;

  const version = isIP(trimmed);
  if (version === 4) return trimmed;
  if (version === 6) {
    const groups = expandIpv6(trimmed);
    if (!groups) return null;
    // Canonicalize IPv4-mapped IPv6 (::ffff:0:0/96) to dotted-quad IPv4.
    const isMapped =
      groups[0] === "0000" &&
      groups[1] === "0000" &&
      groups[2] === "0000" &&
      groups[3] === "0000" &&
      groups[4] === "0000" &&
      groups[5] === "ffff";
    if (isMapped) {
      const hi = Number.parseInt(groups[6], 16);
      const lo = Number.parseInt(groups[7], 16);
      return `${(hi >> 8) & 255}.${hi & 255}.${(lo >> 8) & 255}.${lo & 255}`;
    }
    return groups.join(":");
  }
  return null;
}

export function resolveTrustedProxyMode(raw: string | undefined): TrustedProxyMode | "invalid" {
  const mode = (raw?.trim().toLowerCase() || "none");
  if (!SUPPORTED_PROXY_MODES.has(mode)) return "invalid";
  return mode as TrustedProxyMode;
}

/**
 * Resolves the client IP strictly according to the explicitly configured
 * trusted proxy boundary. Never falls back to an arbitrary spoofable header.
 */
export function resolveTrustedClientIp(
  headers: Headers,
  proxyModeRaw: string | undefined,
): ClientIdentityResult {
  const mode = resolveTrustedProxyMode(proxyModeRaw);
  if (mode === "invalid") {
    return { ok: false, reason: "unsupported_proxy_mode" };
  }
  if (mode === "none") {
    return { ok: false, reason: "proxy_unconfigured" };
  }

  if (mode === "single-hop-xff") {
    const xff = headers.get("x-forwarded-for");
    if (!xff) return { ok: false, reason: "missing_or_invalid_ip" };
    // Rightmost entry is appended by the single trusted reverse proxy directly
    // in front of this server. Leftmost entries are attacker-controlled.
    const parts = xff.split(",");
    const rightmost = normalizeIp(parts[parts.length - 1]);
    if (!rightmost) return { ok: false, reason: "missing_or_invalid_ip" };
    return { ok: true, ip: rightmost, source: "single-hop-xff" };
  }

  if (mode === "cloudflare") {
    const ip = normalizeIp(headers.get("cf-connecting-ip"));
    if (!ip) return { ok: false, reason: "missing_or_invalid_ip" };
    return { ok: true, ip, source: "cloudflare" };
  }

  // Vercel edge overwrites x-vercel-forwarded-for / x-real-ip.
  const vercelIp =
    normalizeIp(headers.get("x-real-ip")) ??
    normalizeIp(headers.get("x-vercel-forwarded-for")?.split(",")[0]);
  if (!vercelIp) return { ok: false, reason: "missing_or_invalid_ip" };
  return { ok: true, ip: vercelIp, source: "vercel" };
}

/**
 * Privacy-preserving keyed HMAC-SHA256 identifier.
 * Avoids storing raw IPs, emails, or message bodies in rate-limit stores.
 */
export function hmacIdentifier(namespace: string, value: string, secret: string): string {
  return createHmac("sha256", secret).update(`${namespace}\0${value}`).digest("hex");
}

/**
 * Conservative email normalization for quota keys.
 * Trims whitespace and lowercases without provider-specific dot/plus folding
 * so distinct addresses are not accidentally merged.
 */
export function normalizeEmailForQuota(email: string): string {
  return email.trim().toLowerCase();
}

/**
 * Computes a keyed HMAC fingerprint for short-lived duplicate suppression.
 * Excludes Turnstile tokens and honeypot fields.
 */
export function computeDuplicateFingerprint(
  input: { name: string; email: string; message: string; topics: string[] },
  secret: string,
): string {
  const canonical = JSON.stringify([
    input.name.trim(),
    normalizeEmailForQuota(input.email),
    input.message.trim(),
    [...input.topics].sort(),
  ]);
  return hmacIdentifier("dup", canonical, secret);
}
