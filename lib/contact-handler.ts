import { randomUUID } from "node:crypto";

import {
  computeDuplicateFingerprint,
  hmacIdentifier,
  normalizeEmailForQuota,
  resolveTrustedClientIp,
} from "./contact-identity";
import {
  buildContactMailMessage,
  classifySmtpError,
  resolveSmtpConfig,
  type ContactMailMessage,
  type SmtpConfig,
} from "./contact-mail";
import {
  resolveRateLimitConfig,
  type ContactSecurityStore,
} from "./contact-rate-limit";
import {
  emitSecurityEvent,
  type ContactSecurityEventName,
  type TelemetrySink,
} from "./contact-telemetry";
import {
  hasUnsupportedContentEncoding,
  isJsonContentType,
  parseAllowedOrigins,
  readBoundedJsonBody,
  resolveMaxBodyBytes,
  validateContactPayload,
  validateRequestOrigin,
} from "./contact-validation";
import { verifyTurnstileToken, type TurnstileVerifyResult } from "./contact-turnstile";

/**
 * Reusable server-side request pipeline for `POST /api/contact`.
 *
 * Processing order (CC-SEC-001 I04-I):
 * 1. Content-Encoding & Content-Type checks (I01-A)
 * 2. Exact normalized Origin validation (I01-B)
 * 3. Security configuration validation (I03-E / I04-F)
 * 4. Trusted client identity resolution (I03-A)
 * 5. Layer 1 — Request-attempt rate limiting (5 / 10 min per HMAC(IP)) (I03-C)
 * 6. Bounded request-body reading (32 KiB default) (I01-A)
 * 7. Strict payload validation without silent truncation (I01-C)
 * 8. Honeypot short-circuit -> generic 200, 0 Turnstile / per-email / dup / budget / SMTP calls (I02-A)
 * 9. Server-side Cloudflare Turnstile verification (fail-closed) (I02-D/E)
 * 10. SMTP configuration validation BEFORE reserving quotas/budget (I04-A)
 * 11. Atomic duplicate submission reservation (ownership-aware) (I03-D / I04-E)
 * 12. Layer 2 — Per-email rate limiting (3 / hour per HMAC(email)) (I03-C)
 * 13. Layer 3 — Global SMTP daily sending budget reservation (50 / day) (I03-C)
 * 14. Secure email content generation (structured addresses, full HTML escaping) (I04-B/C)
 * 15. Secure SMTP transport (TLS verified, explicit timeouts, disabled file/URL access) (I04-A/D)
 * 16. Ownership-aware reservation outcome update (sent / failed_safe / ambiguous) (I04-E)
 * 17. Privacy-preserving structured telemetry (I04-H)
 * 18. Safe public response with Cache-Control: no-store (I04-G)
 */

export type MailPayload = ContactMailMessage;

export type ContactHandlerEnv = {
  siteUrl: string;
  allowedOrigins?: string;
  maxBodyBytes?: string;
  gmailUser?: string;
  gmailAppPassword?: string;
  contactToEmail?: string;
  smtpConnectionTimeoutMs?: string;
  smtpGreetingTimeoutMs?: string;
  smtpSocketTimeoutMs?: string;
  turnstileSecretKey?: string;
  turnstileExpectedHostnames?: string;
  turnstileExpectedAction?: string;
  trustedProxyMode?: string;
  securityHmacSecret?: string;
  rateLimitMax?: string;
  rateLimitWindowSeconds?: string;
  emailRateLimitMax?: string;
  emailRateLimitWindowSeconds?: string;
  globalDailyLimit?: string;
  duplicateTtlSeconds?: string;
  isProduction?: boolean;
};

export type ContactHandlerDeps = {
  env: ContactHandlerEnv;
  store?: ContactSecurityStore;
  verifyTurnstile?: (token: string | undefined) => Promise<TurnstileVerifyResult>;
  sendMail: (payload: ContactMailMessage, smtpConfig: SmtpConfig) => Promise<void>;
  telemetrySink?: TelemetrySink;
};

export function jsonNoStore(
  body: unknown,
  status = 200,
  extraHeaders?: Record<string, string>,
): Response {
  return Response.json(body, {
    status,
    headers: {
      "Cache-Control": "no-store",
      ...extraHeaders,
    },
  });
}

export async function processContactRequest(
  request: Request,
  deps: ContactHandlerDeps,
): Promise<Response> {
  const startedAt = Date.now();
  const correlationId = randomUUID();
  const { env, store, telemetrySink } = deps;

  const log = (
    event: ContactSecurityEventName,
    status: number,
    layer: string,
    reason?: string,
  ) => {
    emitSecurityEvent(
      {
        event,
        correlationId,
        status,
        layer,
        reason,
        durationMs: Date.now() - startedAt,
      },
      telemetrySink,
    );
  };

  // 1. Cheap content-encoding & content-type checks before reading body.
  if (hasUnsupportedContentEncoding(request.headers.get("content-encoding"))) {
    log("request_rejected", 415, "request_boundary", "unsupported_encoding");
    return jsonNoStore({ error: "Unsupported content encoding." }, 415);
  }
  if (!isJsonContentType(request.headers.get("content-type"))) {
    log("request_rejected", 415, "request_boundary", "unsupported_content_type");
    return jsonNoStore({ error: "Content-Type must be application/json." }, 415);
  }

  // 2. Exact normalized origin check (defense-in-depth).
  const allowedOrigins = parseAllowedOrigins(env.allowedOrigins, env.siteUrl);
  const originCheck = validateRequestOrigin(request, allowedOrigins);
  if (!originCheck.ok) {
    log("origin_rejected", originCheck.status, "origin", "disallowed_origin");
    return jsonNoStore({ error: originCheck.error }, originCheck.status);
  }

  // 3. Validate security config & store availability.
  const configResult = resolveRateLimitConfig({
    rateLimitMax: env.rateLimitMax,
    rateLimitWindowSeconds: env.rateLimitWindowSeconds,
    emailRateLimitMax: env.emailRateLimitMax,
    emailRateLimitWindowSeconds: env.emailRateLimitWindowSeconds,
    globalDailyLimit: env.globalDailyLimit,
    duplicateTtlSeconds: env.duplicateTtlSeconds,
    hmacSecret: env.securityHmacSecret,
    isProduction: env.isProduction,
  });
  if (!configResult.ok || !store) {
    log("security_store_unavailable", 503, "rate_limit", "config_or_store_missing");
    return jsonNoStore({ error: "Service is temporarily unavailable. Please try again later." }, 503);
  }
  const { config } = configResult;

  // 4. Trusted client identity resolution.
  const identity = resolveTrustedClientIp(request.headers, env.trustedProxyMode);
  if (!identity.ok) {
    log("identity_unavailable", 503, "identity", identity.reason);
    return jsonNoStore({ error: "Service is temporarily unavailable. Please try again later." }, 503);
  }

  // 5. Layer 1: Request-attempt rate limit BEFORE expensive body read / Turnstile.
  const ipKey = `ip:${hmacIdentifier("ip", identity.ip, config.hmacSecret)}`;
  try {
    const attemptLimit = await store.consumeRateLimit(
      ipKey,
      config.attemptMax,
      config.attemptWindowSeconds,
    );
    if (!attemptLimit.allowed) {
      log("rate_limited", 429, "attempt_limit", "ip_limit_exceeded");
      return jsonNoStore(
        { error: "Too many requests. Please try again later." },
        429,
        { "Retry-After": String(attemptLimit.retryAfterSeconds) },
      );
    }
  } catch {
    log("security_store_unavailable", 503, "attempt_limit", "store_error");
    return jsonNoStore({ error: "Service is temporarily unavailable. Please try again later." }, 503);
  }

  // 6. Enforce pre-parse byte cap (32 KiB default) regardless of Content-Length.
  const maxBodyBytes = resolveMaxBodyBytes(env.maxBodyBytes);
  const bodyResult = await readBoundedJsonBody(request, maxBodyBytes);
  if (!bodyResult.ok) {
    log(
      bodyResult.status === 413 ? "payload_too_large" : "request_rejected",
      bodyResult.status,
      "payload_boundary",
      bodyResult.status === 413 ? "body_limit_exceeded" : "malformed_body",
    );
    return jsonNoStore({ error: bodyResult.error }, bodyResult.status);
  }

  // 7. Strict schema/type/length/control-char validation without silent truncation.
  const validated = validateContactPayload(bodyResult.data);
  if (!validated.ok) {
    log("validation_failed", validated.status, "validation", "invalid_payload");
    return jsonNoStore({ error: validated.error }, validated.status);
  }

  const { name, email, message, topics, company, turnstileToken } = validated.value;

  // 8. Honeypot short-circuit: generic 200, zero Turnstile / per-email / dup / budget / SMTP calls.
  if (company !== "") {
    log("honeypot_triggered", 200, "honeypot", "company_filled");
    return jsonNoStore({ ok: true });
  }

  // 9. Server-side Cloudflare Turnstile verification (fail-closed).
  const verifyFn =
    deps.verifyTurnstile ??
    ((token: string | undefined) =>
      verifyTurnstileToken(token, {
        secret: env.turnstileSecretKey,
        expectedHostnames: env.turnstileExpectedHostnames,
        expectedAction: env.turnstileExpectedAction,
        isProduction: env.isProduction,
      }));
  const verification = await verifyFn(turnstileToken);
  if (!verification.ok) {
    log(
      verification.status === 503 ? "turnstile_unavailable" : "turnstile_rejected",
      verification.status,
      "turnstile",
      verification.code,
    );
    return jsonNoStore({ error: verification.error }, verification.status);
  }

  // 10. Validate SMTP configuration BEFORE reserving quotas/budget.
  const smtpResult = resolveSmtpConfig({
    gmailUser: env.gmailUser,
    gmailAppPassword: env.gmailAppPassword,
    contactToEmail: env.contactToEmail,
    connectionTimeoutMs: env.smtpConnectionTimeoutMs,
    greetingTimeoutMs: env.smtpGreetingTimeoutMs,
    socketTimeoutMs: env.smtpSocketTimeoutMs,
  });
  if (!smtpResult.ok) {
    log("smtp_configuration_error", 503, "smtp_config", smtpResult.reason);
    return jsonNoStore({ error: "Messaging is not configured yet." }, 503);
  }
  const smtpConfig = smtpResult.config;

  // Ensure in-flight reservation TTL covers configured SMTP timeouts + safety buffer.
  const computedInFlightTtl = Math.max(
    config.inFlightTtlSeconds,
    Math.ceil(
      (smtpConfig.connectionTimeoutMs +
        smtpConfig.greetingTimeoutMs +
        smtpConfig.socketTimeoutMs +
        5_000) /
        1000,
    ) + 15,
  );

  // 11. Atomic duplicate submission reservation (ownership-aware).
  const fingerprint = computeDuplicateFingerprint({ name, email, message, topics }, config.hmacSecret);
  const ownerToken = randomUUID();
  try {
    const dup = await store.reserveDuplicate(fingerprint, ownerToken, computedInFlightTtl);
    if (!dup.reserved) {
      log("duplicate_suppressed", 409, "duplicate_guard", dup.state);
      return jsonNoStore(
        { error: "This message was already received. Please wait a moment before trying again." },
        409,
        { "Retry-After": String(dup.retryAfterSeconds) },
      );
    }
  } catch {
    log("security_store_unavailable", 503, "duplicate_guard", "store_error");
    return jsonNoStore({ error: "Service is temporarily unavailable. Please try again later." }, 503);
  }

  // 12. Layer 2: Per-email rate limit (only after Turnstile + duplicate reservation).
  const emailKey = `email:${hmacIdentifier("email", normalizeEmailForQuota(email), config.hmacSecret)}`;
  try {
    const emailLimit = await store.consumeRateLimit(
      emailKey,
      config.emailMax,
      config.emailWindowSeconds,
    );
    if (!emailLimit.allowed) {
      await store
        .completeDuplicate(fingerprint, ownerToken, "failed_safe", config.duplicateTtlSeconds)
        .catch(() => log("reservation_update_failed", 500, "duplicate_guard", "release_failed"));
      log("rate_limited", 429, "email_limit", "email_limit_exceeded");
      return jsonNoStore(
        { error: "Too many submissions for this email address. Please try again later." },
        429,
        { "Retry-After": String(emailLimit.retryAfterSeconds) },
      );
    }
  } catch {
    await store
      .completeDuplicate(fingerprint, ownerToken, "failed_safe", config.duplicateTtlSeconds)
      .catch(() => log("reservation_update_failed", 500, "duplicate_guard", "release_failed"));
    log("security_store_unavailable", 503, "email_limit", "store_error");
    return jsonNoStore({ error: "Service is temporarily unavailable. Please try again later." }, 503);
  }

  // 13. Layer 3: Global SMTP sending budget reservation (conservative accounting).
  try {
    const globalBudget = await store.consumeRateLimit(
      "global:smtp-daily",
      config.globalDailyLimit,
      86_400,
    );
    if (!globalBudget.allowed) {
      await store
        .completeDuplicate(fingerprint, ownerToken, "failed_safe", config.duplicateTtlSeconds)
        .catch(() => log("reservation_update_failed", 500, "duplicate_guard", "release_failed"));
      log("sending_budget_exceeded", 429, "global_budget", "daily_budget_exhausted");
      return jsonNoStore(
        { error: "Messaging capacity is temporarily full. Please try again later." },
        429,
        { "Retry-After": String(globalBudget.retryAfterSeconds) },
      );
    }
  } catch {
    await store
      .completeDuplicate(fingerprint, ownerToken, "failed_safe", config.duplicateTtlSeconds)
      .catch(() => log("reservation_update_failed", 500, "duplicate_guard", "release_failed"));
    log("security_store_unavailable", 503, "global_budget", "store_error");
    return jsonNoStore({ error: "Service is temporarily unavailable. Please try again later." }, 503);
  }

  // 14-15. Build safe structured email message and send via hardened SMTP transport.
  // Renew the in-flight duplicate reservation periodically so an active slow SMTP
  // transaction cannot lose its reservation prematurely.
  const mailMessage = buildContactMailMessage({ name, email, message, topics }, smtpConfig);
  const renewIntervalMs = Math.max(5_000, Math.floor((computedInFlightTtl * 1000) / 2));
  const renewTimer =
    store.renewDuplicate
      ? setInterval(() => {
          void store
            .renewDuplicate?.(fingerprint, ownerToken, computedInFlightTtl)
            .catch(() => log("reservation_update_failed", 500, "duplicate_guard", "renew_error"));
        }, renewIntervalMs)
      : null;
  if (renewTimer && typeof renewTimer === "object" && "unref" in renewTimer) {
    renewTimer.unref();
  }

  try {
    await deps.sendMail(mailMessage, smtpConfig);
    try {
      const updated = await store.completeDuplicate(
        fingerprint,
        ownerToken,
        "sent",
        config.duplicateTtlSeconds,
      );
      if (!updated) {
        log("reservation_update_failed", 500, "duplicate_guard", "sent_ownership_mismatch");
      }
    } catch {
      log("reservation_update_failed", 500, "duplicate_guard", "sent_update_error");
    }
    log("submission_accepted", 200, "smtp", "accepted");
    return jsonNoStore({ ok: true });
  } catch (err) {
    const failureClass = classifySmtpError(err);
    const outcome = failureClass === "safe_pre_send" ? "failed_safe" : "ambiguous";
    try {
      const updated = await store.completeDuplicate(
        fingerprint,
        ownerToken,
        outcome,
        config.duplicateTtlSeconds,
      );
      if (!updated) {
        log("reservation_update_failed", 500, "duplicate_guard", "failure_ownership_mismatch");
      }
    } catch {
      log("reservation_update_failed", 500, "duplicate_guard", "failure_update_error");
    }
    log(
      failureClass === "timeout" ? "smtp_timeout" : "smtp_transport_error",
      502,
      "smtp",
      failureClass,
    );
    return jsonNoStore({ error: "We couldn't send your message. Please try again." }, 502);
  } finally {
    if (renewTimer !== null) {
      clearInterval(renewTimer);
    }
  }
}
