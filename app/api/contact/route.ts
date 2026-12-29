import nodemailer from "nodemailer";

import { processContactRequest } from "@/lib/contact-handler";
import { buildSmtpTransportOptions } from "@/lib/contact-mail";
import { createBoundedMemoryStore } from "@/lib/contact-rate-limit";
import { SITE_URL } from "@/lib/site";

/**
 * Contact inquiry -> the studio's Gmail inbox, over Gmail SMTP.
 *
 * Required server environment (never exposed to the browser, never committed):
 *   GMAIL_USER                            sending Gmail address
 *   GMAIL_APP_PASSWORD                    Google App Password (2FA required)
 *   CONTACT_TO_EMAIL                      optional recipient (defaults to GMAIL_USER)
 *   CONTACT_SMTP_CONNECTION_TIMEOUT_MS    optional (default 10000, range 1000..30000)
 *   CONTACT_SMTP_GREETING_TIMEOUT_MS      optional (default 10000, range 1000..30000)
 *   CONTACT_SMTP_SOCKET_TIMEOUT_MS        optional (default 30000, range 5000..60000)
 *   CONTACT_ALLOWED_ORIGINS               comma-separated exact origins (defaults to SITE_URL)
 *   CONTACT_MAX_BODY_BYTES                max body bytes (defaults to 32768)
 *   TURNSTILE_SECRET_KEY                  Cloudflare Turnstile server secret (fail-closed)
 *   CONTACT_TURNSTILE_EXPECTED_HOSTNAMES  comma-separated exact hostnames (fail-closed)
 *   CONTACT_TURNSTILE_EXPECTED_ACTION     optional action (defaults to "contact_submit")
 *   CONTACT_TRUSTED_PROXY_MODE            "none" | "single-hop-xff" | "cloudflare" | "vercel"
 *   CONTACT_SECURITY_HMAC_SECRET          >= 32 random bytes of entropy (server-only)
 *   CONTACT_RATE_LIMIT_MAX                Layer 1 attempts (default 5)
 *   CONTACT_RATE_LIMIT_WINDOW_SECONDS     Layer 1 window seconds (default 600)
 *   CONTACT_EMAIL_RATE_LIMIT_MAX          Layer 2 verified/email (default 3)
 *   CONTACT_EMAIL_RATE_LIMIT_WINDOW_SECONDS Layer 2 window seconds (default 3600)
 *   CONTACT_GLOBAL_DAILY_LIMIT            Layer 3 global SMTP budget/day (default 50)
 *   CONTACT_DUPLICATE_TTL_SECONDS         duplicate suppression window seconds (default 60)
 *
 * DEPLOYMENT NOTE:
 * `defaultStore` is a bounded, single-process in-memory store. For serverless
 * or multi-instance production hosting, replace with an approved distributed
 * atomic store (e.g. Upstash Redis) once confirmed by the owner.
 */

const defaultStore = createBoundedMemoryStore({ maxKeys: 10_000 });

export async function POST(request: Request) {
  return processContactRequest(request, {
    env: {
      siteUrl: SITE_URL,
      allowedOrigins: process.env.CONTACT_ALLOWED_ORIGINS,
      maxBodyBytes: process.env.CONTACT_MAX_BODY_BYTES,
      gmailUser: process.env.GMAIL_USER,
      gmailAppPassword: process.env.GMAIL_APP_PASSWORD,
      contactToEmail: process.env.CONTACT_TO_EMAIL,
      smtpConnectionTimeoutMs: process.env.CONTACT_SMTP_CONNECTION_TIMEOUT_MS,
      smtpGreetingTimeoutMs: process.env.CONTACT_SMTP_GREETING_TIMEOUT_MS,
      smtpSocketTimeoutMs: process.env.CONTACT_SMTP_SOCKET_TIMEOUT_MS,
      turnstileSecretKey: process.env.TURNSTILE_SECRET_KEY,
      turnstileExpectedHostnames: process.env.CONTACT_TURNSTILE_EXPECTED_HOSTNAMES,
      turnstileExpectedAction: process.env.CONTACT_TURNSTILE_EXPECTED_ACTION,
      trustedProxyMode: process.env.CONTACT_TRUSTED_PROXY_MODE,
      securityHmacSecret: process.env.CONTACT_SECURITY_HMAC_SECRET,
      rateLimitMax: process.env.CONTACT_RATE_LIMIT_MAX,
      rateLimitWindowSeconds: process.env.CONTACT_RATE_LIMIT_WINDOW_SECONDS,
      emailRateLimitMax: process.env.CONTACT_EMAIL_RATE_LIMIT_MAX,
      emailRateLimitWindowSeconds: process.env.CONTACT_EMAIL_RATE_LIMIT_WINDOW_SECONDS,
      globalDailyLimit: process.env.CONTACT_GLOBAL_DAILY_LIMIT,
      duplicateTtlSeconds: process.env.CONTACT_DUPLICATE_TTL_SECONDS,
      isProduction: process.env.NODE_ENV === "production",
    },
    store: defaultStore,
    sendMail: async (payload, smtpConfig) => {
      const transport = nodemailer.createTransport(buildSmtpTransportOptions(smtpConfig));
      try {
        await transport.sendMail(payload);
      } finally {
        transport.close?.();
      }
    },
  });
}
