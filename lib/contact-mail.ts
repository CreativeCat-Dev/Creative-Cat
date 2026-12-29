/**
 * Server-only secure SMTP configuration, message builder, and error classifier
 * for Gmail SMTP via Nodemailer (CC-SEC-001 I04-A/B/C/D).
 *
 * Never logs credentials, never exposes raw SMTP errors, and enforces strict
 * sender/recipient locks, structured address objects, HTML escaping (including
 * single quotes), disabled file/URL access, and explicit transport timeouts.
 */

export const DEFAULT_SMTP_CONNECTION_TIMEOUT_MS = 10_000;
export const DEFAULT_SMTP_GREETING_TIMEOUT_MS = 10_000;
export const DEFAULT_SMTP_SOCKET_TIMEOUT_MS = 30_000;

const HEADER_CONTROL_RE = /[\x00-\x1f\x7f]/;
const SIMPLE_EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

export type SmtpConfig = {
  user: string;
  pass: string;
  to: string;
  connectionTimeoutMs: number;
  greetingTimeoutMs: number;
  socketTimeoutMs: number;
};

export type SmtpConfigResult =
  | { ok: true; config: SmtpConfig }
  | { ok: false; reason: "missing_credentials" | "invalid_sender" | "invalid_recipient" | "invalid_timeout" };

export type StructuredAddress = {
  name: string;
  address: string;
};

export type ContactMailMessage = {
  from: StructuredAddress;
  to: StructuredAddress;
  replyTo: StructuredAddress;
  subject: string;
  text: string;
  html: string;
  disableFileAccess: true;
  disableUrlAccess: true;
};

export type SmtpFailureClass = "safe_pre_send" | "timeout" | "ambiguous";

function isValidConfiguredEmail(value: string): boolean {
  if (!value || value.length > 254) return false;
  if (HEADER_CONTROL_RE.test(value)) return false;
  return SIMPLE_EMAIL_RE.test(value);
}

function parseTimeoutMs(
  raw: string | undefined,
  fallback: number,
  min: number,
  max: number,
): number | null {
  if (raw === undefined || raw.trim() === "") return fallback;
  const trimmed = raw.trim();
  if (!/^\d+$/.test(trimmed)) return null;
  const parsed = Number.parseInt(trimmed, 10);
  if (!Number.isSafeInteger(parsed) || parsed < min || parsed > max) return null;
  return parsed;
}

export function resolveSmtpConfig(env: {
  gmailUser?: string;
  gmailAppPassword?: string;
  contactToEmail?: string;
  connectionTimeoutMs?: string;
  greetingTimeoutMs?: string;
  socketTimeoutMs?: string;
}): SmtpConfigResult {
  const user = env.gmailUser?.trim() ?? "";
  const pass = env.gmailAppPassword ?? "";
  const to = (env.contactToEmail?.trim() || user);

  if (!user || !pass || !to) {
    return { ok: false, reason: "missing_credentials" };
  }
  if (!isValidConfiguredEmail(user)) {
    return { ok: false, reason: "invalid_sender" };
  }
  if (!isValidConfiguredEmail(to)) {
    return { ok: false, reason: "invalid_recipient" };
  }

  const connectionTimeoutMs = parseTimeoutMs(
    env.connectionTimeoutMs,
    DEFAULT_SMTP_CONNECTION_TIMEOUT_MS,
    1_000,
    30_000,
  );
  const greetingTimeoutMs = parseTimeoutMs(
    env.greetingTimeoutMs,
    DEFAULT_SMTP_GREETING_TIMEOUT_MS,
    1_000,
    30_000,
  );
  const socketTimeoutMs = parseTimeoutMs(
    env.socketTimeoutMs,
    DEFAULT_SMTP_SOCKET_TIMEOUT_MS,
    5_000,
    60_000,
  );
  if (connectionTimeoutMs === null || greetingTimeoutMs === null || socketTimeoutMs === null) {
    return { ok: false, reason: "invalid_timeout" };
  }

  return {
    ok: true,
    config: {
      user,
      pass,
      to,
      connectionTimeoutMs,
      greetingTimeoutMs,
      socketTimeoutMs,
    },
  };
}

/**
 * Returns hardened Nodemailer SMTP transport options for Gmail (port 465 TLS).
 * TLS certificate verification stays strictly enabled (`rejectUnauthorized: true`).
 */
export function buildSmtpTransportOptions(config: SmtpConfig) {
  return {
    host: "smtp.gmail.com",
    port: 465,
    secure: true,
    auth: {
      user: config.user,
      pass: config.pass,
    },
    tls: {
      rejectUnauthorized: true,
    },
    connectionTimeout: config.connectionTimeoutMs,
    greetingTimeout: config.greetingTimeoutMs,
    socketTimeout: config.socketTimeoutMs,
    disableFileAccess: true,
    disableUrlAccess: true,
    logger: false,
    debug: false,
  } as const;
}

/**
 * Escapes HTML metacharacters including single quotes.
 */
export function escapeHtml(value: string): string {
  return value.replace(/[&<>"']/g, (ch) => {
    switch (ch) {
      case "&":
        return "&amp;";
      case "<":
        return "&lt;";
      case ">":
        return "&gt;";
      case '"':
        return "&quot;";
      case "'":
        return "&#39;";
      default:
        return ch;
    }
  });
}

function stripHeaderControls(value: string): string {
  return value.replace(/[\x00-\x1f\x7f]+/g, " ").trim();
}

/**
 * Builds a safe, structured Nodemailer message with locked server sender &
 * recipient, validated Reply-To, fixed subject template, plain-text + escaped
 * HTML bodies, and disabled file/URL access.
 */
export function buildContactMailMessage(
  input: { name: string; email: string; message: string; topics: string[] },
  config: SmtpConfig,
): ContactMailMessage {
  const safeName = stripHeaderControls(input.name);
  const safeEmail = stripHeaderControls(input.email);
  const topicLine = input.topics.length ? input.topics.join(", ") : "Not specified";

  return {
    from: {
      name: "Creative Cat website",
      address: config.user,
    },
    to: {
      name: "Creative Cat",
      address: config.to,
    },
    replyTo: {
      name: safeName,
      address: safeEmail,
    },
    subject: `New inquiry from ${safeName} — ${topicLine}`,
    text: `Name: ${input.name}\nEmail: ${input.email}\nLooking for: ${topicLine}\n\n${input.message}`,
    html: `<p><b>Name:</b> ${escapeHtml(input.name)}<br><b>Email:</b> ${escapeHtml(input.email)}<br><b>Looking for:</b> ${escapeHtml(topicLine)}</p><p style="white-space:pre-wrap">${escapeHtml(input.message)}</p>`,
    disableFileAccess: true,
    disableUrlAccess: true,
  };
}

/**
 * Conservative SMTP error classification.
 * Only unambiguous pre-send failures (`EAUTH`, `ECONNREFUSED`, `ENOTFOUND`,
 * `EAI_AGAIN`) that did NOT occur during `MAIL FROM` / `RCPT TO` / `DATA`
 * return `"safe_pre_send"`. All timeouts and mid-transaction errors default
 * to `"ambiguous"` to prevent duplicate email sends.
 */
export function classifySmtpError(err: unknown): SmtpFailureClass {
  if (!err || typeof err !== "object") return "ambiguous";
  const code = "code" in err && typeof err.code === "string" ? err.code.toUpperCase() : "";
  const command =
    "command" in err && typeof err.command === "string" ? err.command.toUpperCase() : "";
  const message =
    "message" in err && typeof err.message === "string" ? err.message.toLowerCase() : "";

  if (
    code === "ETIMEDOUT" ||
    code === "ESOCKETTIMEDOUT" ||
    message.includes("timeout") ||
    message.includes("timed out")
  ) {
    return "timeout";
  }

  // Never classify as safe if SMTP had already progressed into message submission stages.
  const enteredMessageStage =
    command === "MAIL FROM" || command === "RCPT TO" || command === "DATA";
  if (enteredMessageStage) {
    return "ambiguous";
  }

  if (
    code === "EAUTH" ||
    code === "ECONNREFUSED" ||
    code === "ENOTFOUND" ||
    code === "EAI_AGAIN"
  ) {
    return "safe_pre_send";
  }

  return "ambiguous";
}
