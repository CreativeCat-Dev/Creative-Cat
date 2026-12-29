/**
 * Bounded rate-limit storage abstraction, strict configuration validation,
 * and duplicate-submission reservation lifecycle (CC-SEC-001 I03-B/C/D/E/F).
 *
 * NOTE ON DEPLOYMENT SCOPE:
 * `createBoundedMemoryStore` enforces atomic synchronous transitions and a
 * hard key capacity within a SINGLE Node.js process. It resets on restart /
 * cold start and is NOT shared across serverless instances or horizontal
 * replicas. For serverless/multi-instance production hosting, replace with
 * an approved distributed atomic adapter (e.g. Upstash Redis) once authorized.
 */

export const MIN_PRODUCTION_HMAC_SECRET_LENGTH = 32;

export type RateLimitConfig = {
  attemptMax: number;
  attemptWindowSeconds: number;
  emailMax: number;
  emailWindowSeconds: number;
  globalDailyLimit: number;
  duplicateTtlSeconds: number;
  inFlightTtlSeconds: number;
  hmacSecret: string;
};

export type RateLimitConfigResult =
  | { ok: true; config: RateLimitConfig }
  | { ok: false; error: string };

export type RateLimitDecision = {
  allowed: boolean;
  remaining: number;
  retryAfterSeconds: number;
};

export type DuplicateState = "in_flight" | "sent" | "ambiguous";

export type DuplicateReserveResult =
  | { reserved: true }
  | { reserved: false; state: DuplicateState; retryAfterSeconds: number };

export type DuplicateOutcome = "sent" | "failed_safe" | "ambiguous";

export type ContactSecurityStore = {
  consumeRateLimit: (
    key: string,
    limit: number,
    windowSeconds: number,
  ) => Promise<RateLimitDecision>;
  reserveDuplicate: (
    fingerprint: string,
    ownerToken: string,
    inFlightTtlSeconds: number,
  ) => Promise<DuplicateReserveResult>;
  renewDuplicate?: (
    fingerprint: string,
    ownerToken: string,
    inFlightTtlSeconds: number,
  ) => Promise<boolean>;
  completeDuplicate: (
    fingerprint: string,
    ownerToken: string,
    outcome: DuplicateOutcome,
    sentTtlSeconds: number,
  ) => Promise<boolean>;
};

export class SecurityStoreCapacityError extends Error {
  constructor(message = "Security store capacity exhausted.") {
    super(message);
    this.name = "SecurityStoreCapacityError";
  }
}

function parseBoundedInt(
  raw: string | undefined,
  fallback: number,
  min: number,
  max: number,
  label: string,
): { ok: true; value: number } | { ok: false; error: string } {
  if (raw === undefined || raw.trim() === "") {
    return { ok: true, value: fallback };
  }
  const trimmed = raw.trim();
  if (!/^\d+$/.test(trimmed)) {
    return { ok: false, error: `Invalid ${label} configuration.` };
  }
  const num = Number.parseInt(trimmed, 10);
  if (!Number.isSafeInteger(num) || num < min || num > max) {
    return { ok: false, error: `Invalid ${label} configuration.` };
  }
  return { ok: true, value: num };
}

export function resolveRateLimitConfig(env: {
  rateLimitMax?: string;
  rateLimitWindowSeconds?: string;
  emailRateLimitMax?: string;
  emailRateLimitWindowSeconds?: string;
  globalDailyLimit?: string;
  duplicateTtlSeconds?: string;
  hmacSecret?: string;
  isProduction?: boolean;
}): RateLimitConfigResult {
  const attemptMax = parseBoundedInt(env.rateLimitMax, 5, 1, 1000, "CONTACT_RATE_LIMIT_MAX");
  if (!attemptMax.ok) return attemptMax;

  const attemptWindowSeconds = parseBoundedInt(
    env.rateLimitWindowSeconds,
    600,
    10,
    86_400,
    "CONTACT_RATE_LIMIT_WINDOW_SECONDS",
  );
  if (!attemptWindowSeconds.ok) return attemptWindowSeconds;

  const emailMax = parseBoundedInt(
    env.emailRateLimitMax,
    3,
    1,
    100,
    "CONTACT_EMAIL_RATE_LIMIT_MAX",
  );
  if (!emailMax.ok) return emailMax;

  const emailWindowSeconds = parseBoundedInt(
    env.emailRateLimitWindowSeconds,
    3600,
    60,
    86_400,
    "CONTACT_EMAIL_RATE_LIMIT_WINDOW_SECONDS",
  );
  if (!emailWindowSeconds.ok) return emailWindowSeconds;

  const globalDailyLimit = parseBoundedInt(
    env.globalDailyLimit,
    50,
    1,
    10_000,
    "CONTACT_GLOBAL_DAILY_LIMIT",
  );
  if (!globalDailyLimit.ok) return globalDailyLimit;

  const duplicateTtlSeconds = parseBoundedInt(
    env.duplicateTtlSeconds,
    60,
    10,
    3600,
    "CONTACT_DUPLICATE_TTL_SECONDS",
  );
  if (!duplicateTtlSeconds.ok) return duplicateTtlSeconds;

  const hmacSecret = env.hmacSecret?.trim() ?? "";
  if (env.isProduction && hmacSecret.length < MIN_PRODUCTION_HMAC_SECRET_LENGTH) {
    return {
      ok: false,
      error: "Security configuration is incomplete.",
    };
  }
  if (!hmacSecret) {
    return {
      ok: false,
      error: "Security configuration is incomplete.",
    };
  }

  return {
    ok: true,
    config: {
      attemptMax: attemptMax.value,
      attemptWindowSeconds: attemptWindowSeconds.value,
      emailMax: emailMax.value,
      emailWindowSeconds: emailWindowSeconds.value,
      globalDailyLimit: globalDailyLimit.value,
      duplicateTtlSeconds: duplicateTtlSeconds.value,
      // Exceeds SMTP connect(10s) + greeting(10s) + socket(30s) + Turnstile(5s).
      inFlightTtlSeconds: 90,
      hmacSecret,
    },
  };
}

type RateEntry = {
  count: number;
  expiresAt: number;
};

type DuplicateEntry = {
  state: DuplicateState;
  ownerToken: string;
  expiresAt: number;
};

export type BoundedMemoryStoreOptions = {
  maxKeys?: number;
  now?: () => number;
};

/**
 * Bounded, deterministic, single-process in-memory security store.
 * - Zero permanent background timers; expired entries are pruned on write.
 * - Fails closed (`SecurityStoreCapacityError`) if maxKeys is still reached
 *   after pruning expired records, never silently evicting live limits.
 */
export function createBoundedMemoryStore(
  options: BoundedMemoryStoreOptions = {},
): ContactSecurityStore & { size: () => number } {
  const maxKeys = options.maxKeys ?? 10_000;
  const now = options.now ?? (() => Date.now());

  const rateEntries = new Map<string, RateEntry>();
  const duplicateEntries = new Map<string, DuplicateEntry>();

  function totalSize(): number {
    return rateEntries.size + duplicateEntries.size;
  }

  function pruneExpired(ts: number): void {
    for (const [k, v] of rateEntries) {
      if (v.expiresAt <= ts) rateEntries.delete(k);
    }
    for (const [k, v] of duplicateEntries) {
      if (v.expiresAt <= ts) duplicateEntries.delete(k);
    }
  }

  function ensureCapacity(ts: number): void {
    if (totalSize() < maxKeys) return;
    pruneExpired(ts);
    if (totalSize() >= maxKeys) {
      throw new SecurityStoreCapacityError();
    }
  }

  return {
    size: () => {
      pruneExpired(now());
      return totalSize();
    },

    async consumeRateLimit(key, limit, windowSeconds) {
      const ts = now();
      const existing = rateEntries.get(key);

      if (!existing || existing.expiresAt <= ts) {
        if (!existing) {
          ensureCapacity(ts);
        }
        const expiresAt = ts + windowSeconds * 1000;
        rateEntries.set(key, { count: 1, expiresAt });
        return {
          allowed: true,
          remaining: Math.max(0, limit - 1),
          retryAfterSeconds: 0,
        };
      }

      if (existing.count >= limit) {
        const retryAfterSeconds = Math.max(1, Math.ceil((existing.expiresAt - ts) / 1000));
        return {
          allowed: false,
          remaining: 0,
          retryAfterSeconds,
        };
      }

      existing.count += 1;
      return {
        allowed: true,
        remaining: Math.max(0, limit - existing.count),
        retryAfterSeconds: 0,
      };
    },

    async reserveDuplicate(fingerprint, ownerToken, inFlightTtlSeconds) {
      const ts = now();
      const existing = duplicateEntries.get(fingerprint);

      if (existing && existing.expiresAt > ts) {
        const retryAfterSeconds = Math.max(1, Math.ceil((existing.expiresAt - ts) / 1000));
        return {
          reserved: false,
          state: existing.state,
          retryAfterSeconds,
        };
      }

      if (!existing) {
        ensureCapacity(ts);
      }
      duplicateEntries.set(fingerprint, {
        state: "in_flight",
        ownerToken,
        expiresAt: ts + inFlightTtlSeconds * 1000,
      });
      return { reserved: true };
    },

    async renewDuplicate(fingerprint, ownerToken, inFlightTtlSeconds) {
      const ts = now();
      const existing = duplicateEntries.get(fingerprint);
      if (!existing || existing.expiresAt <= ts) return false;
      if (existing.state !== "in_flight" || existing.ownerToken !== ownerToken) return false;
      existing.expiresAt = ts + inFlightTtlSeconds * 1000;
      return true;
    },

    async completeDuplicate(fingerprint, ownerToken, outcome, sentTtlSeconds) {
      const ts = now();
      const existing = duplicateEntries.get(fingerprint);
      if (!existing || existing.expiresAt <= ts) return false;
      // Ownership check: one request may never modify/delete another's reservation.
      if (existing.ownerToken !== ownerToken) return false;

      if (outcome === "failed_safe") {
        duplicateEntries.delete(fingerprint);
        return true;
      }

      existing.state = outcome;
      existing.expiresAt = ts + sentTtlSeconds * 1000;
      return true;
    },
  };
}
