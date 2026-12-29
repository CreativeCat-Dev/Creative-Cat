/**
 * Privacy-preserving structured security telemetry for `POST /api/contact`
 * (CC-SEC-001 I04-H).
 *
 * Strictly allow-listed event names and metadata fields. Never logs raw names,
 * email addresses, enquiry messages, IP addresses, honeypot content, Turnstile
 * tokens, credentials, request headers, environment values, or raw exceptions.
 *
 * Retention and access controls depend on the hosting platform's log sink.
 */

export type ContactSecurityEventName =
  | "request_rejected"
  | "payload_too_large"
  | "origin_rejected"
  | "validation_failed"
  | "honeypot_triggered"
  | "identity_unavailable"
  | "rate_limited"
  | "duplicate_suppressed"
  | "sending_budget_exceeded"
  | "security_store_unavailable"
  | "turnstile_rejected"
  | "turnstile_unavailable"
  | "smtp_configuration_error"
  | "smtp_transport_error"
  | "smtp_timeout"
  | "submission_accepted"
  | "reservation_update_failed";

export type TelemetryPayload = {
  event: ContactSecurityEventName;
  correlationId: string;
  status: number;
  layer: string;
  reason?: string;
  durationMs?: number;
};

export type TelemetryRecord = {
  timestamp: string;
  correlationId: string;
  event: ContactSecurityEventName;
  status: number;
  layer: string;
  reason?: string;
  durationMs?: number;
  suppressedCount?: number;
};

export type TelemetrySink = (line: string, record: TelemetryRecord) => void;

const SAFE_TOKEN_RE = /^[a-z0-9_-]{1,48}$/i;

const DEFAULT_SAMPLE_WINDOW_MS = 60_000;
const DEFAULT_MAX_PER_EVENT_PER_WINDOW = 60;

// High-frequency event throttling (including repetitive 5xx) to prevent log flooding.
const eventBuckets = new Map<string, { count: number; suppressed: number; windowStart: number }>();

function sanitizeToken(value: string | undefined): string | undefined {
  if (!value) return undefined;
  const trimmed = value.trim().toLowerCase();
  if (!SAFE_TOKEN_RE.test(trimmed)) return "sanitized";
  return trimmed;
}

function defaultSink(line: string, record: TelemetryRecord): void {
  if (record.status >= 500) {
    console.error(line);
  } else if (record.status >= 400) {
    console.warn(line);
  } else {
    console.info(line);
  }
}

export function emitSecurityEvent(
  payload: TelemetryPayload,
  sink: TelemetrySink = defaultSink,
  nowMs: number = Date.now(),
): boolean {
  const bucketKey = payload.event;
  let suppressedFromPrevWindow = 0;
  const existing = eventBuckets.get(bucketKey);

  if (!existing || nowMs - existing.windowStart >= DEFAULT_SAMPLE_WINDOW_MS) {
    suppressedFromPrevWindow = existing?.suppressed ?? 0;
    eventBuckets.set(bucketKey, { count: 1, suppressed: 0, windowStart: nowMs });
  } else {
    existing.count += 1;
    // Cap repetitive rejection AND 5xx logs at 60/min/event while preserving count.
    if (
      existing.count > DEFAULT_MAX_PER_EVENT_PER_WINDOW &&
      payload.event !== "submission_accepted"
    ) {
      existing.suppressed += 1;
      return false;
    }
  }

  const record: TelemetryRecord = {
    timestamp: new Date(nowMs).toISOString(),
    correlationId: sanitizeToken(payload.correlationId) ?? "unknown",
    event: payload.event,
    status: Math.trunc(payload.status),
    layer: sanitizeToken(payload.layer) ?? "unknown",
    ...(payload.reason ? { reason: sanitizeToken(payload.reason) } : {}),
    ...(typeof payload.durationMs === "number" && Number.isFinite(payload.durationMs)
      ? { durationMs: Math.max(0, Math.round(payload.durationMs)) }
      : {}),
    ...(suppressedFromPrevWindow > 0 ? { suppressedCount: suppressedFromPrevWindow } : {}),
  };

  sink(JSON.stringify(record), record);
  return true;
}

export function resetTelemetryBucketsForTests(): void {
  eventBuckets.clear();
}
