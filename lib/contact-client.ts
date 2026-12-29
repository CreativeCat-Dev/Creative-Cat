/**
 * Pure client-side validation, safe HTTP error mapping, and `Retry-After`
 * helpers for `ContactForm` (CC-SEC-001 I05).
 *
 * Client validation improves UX only — server validation remains authoritative.
 */

export const CLIENT_FIELD_LIMITS = {
  name: 120,
  email: 200,
  message: 5000,
  company: 200,
} as const;

// Exceeds max server Turnstile (5s) + SMTP connect (10s) + greeting (10s) +
// socket (30s) + buffer so legitimate slow submissions are not aborted early.
export const CLIENT_REQUEST_TIMEOUT_MS = 65_000;

export const MAX_COOLDOWN_SECONDS = 3600;

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

export type ClientFieldErrors = {
  name?: string;
  email?: string;
  message?: string;
};

function isValidEmailClient(email: string): boolean {
  if (!EMAIL_RE.test(email)) return false;
  const at = email.indexOf("@");
  if (at === -1 || at !== email.lastIndexOf("@")) return false;
  const local = email.slice(0, at);
  const domain = email.slice(at + 1);
  if (local.length === 0 || local.length > 64) return false;
  if (domain.length < 3 || domain.length > 253) return false;
  if (local.startsWith(".") || local.endsWith(".") || local.includes("..")) return false;
  if (domain.startsWith(".") || domain.endsWith(".") || domain.includes("..")) return false;
  return true;
}

export function validateContactClientFields(input: {
  name: string;
  email: string;
  message: string;
}): ClientFieldErrors {
  const errors: ClientFieldErrors = {};
  const name = input.name.trim();
  const email = input.email.trim();
  const message = input.message.trim();

  if (!name) {
    errors.name = "Please tell us your name.";
  } else if (name.length > CLIENT_FIELD_LIMITS.name) {
    errors.name = `Please keep your name under ${CLIENT_FIELD_LIMITS.name} characters.`;
  }

  if (!email || !isValidEmailClient(email)) {
    errors.email = "Please enter a valid email.";
  } else if (email.length > CLIENT_FIELD_LIMITS.email) {
    errors.email = `Please keep your email under ${CLIENT_FIELD_LIMITS.email} characters.`;
  }

  if (!message) {
    errors.message = "Tell us a little about your idea.";
  } else if (input.message.length > CLIENT_FIELD_LIMITS.message) {
    errors.message = `Please keep your message under ${CLIENT_FIELD_LIMITS.message} characters.`;
  }

  return errors;
}

/**
 * Safely parses an HTTP `Retry-After` header (delta-seconds or HTTP-date).
 * Returns clamped integer seconds (1..3600) or `null` if invalid/missing.
 */
export function parseRetryAfterSeconds(
  header: string | null,
  nowMs: number = Date.now(),
): number | null {
  if (!header) return null;
  const trimmed = header.trim();
  if (!trimmed) return null;

  if (/^\d+$/.test(trimmed)) {
    const secs = Number.parseInt(trimmed, 10);
    if (!Number.isSafeInteger(secs) || secs <= 0) return null;
    return Math.min(secs, MAX_COOLDOWN_SECONDS);
  }

  const parsedDate = Date.parse(trimmed);
  if (Number.isNaN(parsedDate)) return null;
  const deltaSecs = Math.ceil((parsedDate - nowMs) / 1000);
  if (deltaSecs <= 0) return null;
  return Math.min(deltaSecs, MAX_COOLDOWN_SECONDS);
}

export function formatCooldownLabel(seconds: number): string {
  const safe = Math.max(1, Math.trunc(seconds));
  if (safe < 60) {
    return `${safe} second${safe === 1 ? "" : "s"}`;
  }
  const minutes = Math.ceil(safe / 60);
  return `${minutes} minute${minutes === 1 ? "" : "s"}`;
}

/**
 * Strict allow-listed client-facing messages for HTTP status codes.
 * Never echoes arbitrary server exception text or internal details.
 */
export function mapHttpStatusMessage(
  status: number,
  retryAfterSeconds?: number | null,
): string {
  switch (status) {
    case 200:
      return "Thank you — your enquiry has been submitted. We’ll reply by email soon.";
    case 400:
      return "We couldn’t read your submission. Please check your details and try again.";
    case 403:
      return "Please complete the verification check and try again.";
    case 409:
      return retryAfterSeconds
        ? `This message was already submitted. Please wait about ${formatCooldownLabel(retryAfterSeconds)} before trying again.`
        : "This message was already submitted. Please wait a moment before trying again.";
    case 413:
      return "Your message is too large to send. Please shorten it and try again.";
    case 415:
      return "Unsupported request format. Please refresh the page and try again.";
    case 422:
      return "Please review your details and make sure every field is valid.";
    case 429:
      return retryAfterSeconds
        ? `Too many attempts right now. Please wait about ${formatCooldownLabel(retryAfterSeconds)} before trying again.`
        : "Too many attempts right now. Please wait a moment before trying again.";
    case 502:
      return "We couldn’t confirm whether your message was sent. Please wait a moment before trying again.";
    case 503:
      return "Messaging is temporarily unavailable. Please try again later.";
    default:
      return "Sorry, your message couldn’t be sent. Please try again in a moment.";
  }
}
