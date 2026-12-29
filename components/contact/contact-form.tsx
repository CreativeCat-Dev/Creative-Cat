"use client";

import { useCallback, useEffect, useRef, useState, type FormEvent } from "react";
import { ArrowRight, Check } from "@phosphor-icons/react/dist/ssr";

import {
  CLIENT_FIELD_LIMITS,
  CLIENT_REQUEST_TIMEOUT_MS,
  formatCooldownLabel,
  mapHttpStatusMessage,
  parseRetryAfterSeconds,
  validateContactClientFields,
  type ClientFieldErrors,
} from "@/lib/contact-client";
import { ContactTurnstile } from "./contact-turnstile";

const TOPICS = [
  "Brand Identity",
  "Digital Experience",
  "Campaign & Content",
  "Print & Collateral",
  "Motion & Video",
  "Social Media",
  "Other",
] as const;

type Status = "idle" | "sending" | "sent" | "error";

export function ContactForm() {
  const [topics, setTopics] = useState<string[]>(["Brand Identity"]);
  const [errors, setErrors] = useState<ClientFieldErrors>({});
  const [status, setStatus] = useState<Status>("idle");
  const [statusMessage, setStatusMessage] = useState("");
  const [cooldownSeconds, setCooldownSeconds] = useState(0);
  const [turnstileToken, setTurnstileToken] = useState("");
  const [turnstileResetCount, setTurnstileResetCount] = useState(0);

  // Synchronous concurrency lock prevents same-tick / rapid duplicate submits.
  const inFlightRef = useRef(false);
  const mountedRef = useRef(true);
  const requestIdRef = useRef(0);
  const abortControllerRef = useRef<AbortController | null>(null);

  useEffect(() => {
    mountedRef.current = true;
    return () => {
      mountedRef.current = false;
      abortControllerRef.current?.abort();
      abortControllerRef.current = null;
    };
  }, []);

  // Decrement Retry-After cooldown timer cleanly; never auto-submit when finished.
  useEffect(() => {
    if (cooldownSeconds <= 0) return;
    const timer = window.setInterval(() => {
      setCooldownSeconds((prev) => (prev <= 1 ? 0 : prev - 1));
    }, 1000);
    return () => window.clearInterval(timer);
  }, [cooldownSeconds]);

  const handleTokenChange = useCallback((token: string) => {
    if (!mountedRef.current) return;
    setTurnstileToken(token);
  }, []);

  const toggle = (topic: string) =>
    setTopics((prev) =>
      prev.includes(topic) ? prev.filter((t) => t !== topic) : [...prev, topic],
    );

  const onSubmit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (inFlightRef.current || cooldownSeconds > 0) return;

    const form = event.currentTarget;
    const data = new FormData(form);
    const name = String(data.get("name") ?? "");
    const email = String(data.get("email") ?? "");
    const message = String(data.get("message") ?? "");
    const company = String(data.get("company") ?? "");

    const next = validateContactClientFields({ name, email, message });
    setErrors(next);
    if (Object.keys(next).length > 0) {
      setStatus("idle");
      setStatusMessage("");
      const first = (["name", "email", "message"] as const).find((k) => next[k]);
      (form.elements.namedItem(first ?? "name") as HTMLElement | null)?.focus();
      return;
    }

    // Acquire synchronous lock before any async work.
    inFlightRef.current = true;
    const currentRequestId = ++requestIdRef.current;
    const tokenToSend = turnstileToken;
    const controller = new AbortController();
    abortControllerRef.current = controller;
    let timedOut = false;
    const timeoutId = window.setTimeout(() => {
      timedOut = true;
      controller.abort();
    }, CLIENT_REQUEST_TIMEOUT_MS);

    setStatus("sending");
    setStatusMessage("");

    try {
      const res = await fetch("/api/contact", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          name: name.trim(),
          email: email.trim(),
          message: message.trim(),
          topics,
          company,
          ...(tokenToSend ? { turnstileToken: tokenToSend } : {}),
        }),
        signal: controller.signal,
      });

      if (!mountedRef.current || requestIdRef.current !== currentRequestId) return;

      if (!res.ok) {
        const retryAfter =
          res.status === 409 || res.status === 429
            ? parseRetryAfterSeconds(res.headers.get("retry-after"))
            : null;
        if (retryAfter) {
          setCooldownSeconds(retryAfter);
        }
        setStatus("error");
        setStatusMessage(mapHttpStatusMessage(res.status, retryAfter));
        return;
      }

      // Safely validate expected JSON success shape.
      let accepted = false;
      try {
        const body = (await res.json()) as { ok?: unknown };
        accepted = body?.ok === true;
      } catch {
        accepted = false;
      }
      if (!mountedRef.current || requestIdRef.current !== currentRequestId) return;

      if (!accepted) {
        setStatus("error");
        setStatusMessage(mapHttpStatusMessage(502));
        return;
      }

      form.reset();
      setTopics([]);
      setCooldownSeconds(0);
      setStatus("sent");
      setStatusMessage(mapHttpStatusMessage(200));
    } catch {
      if (!mountedRef.current || requestIdRef.current !== currentRequestId) return;
      setStatus("error");
      setStatusMessage(
        timedOut
          ? "The request took too long to complete. Your message may still have been received — please wait a moment before trying again."
          : "Network error — we couldn’t confirm whether your message was sent. Your details are still here; please try again when ready.",
      );
    } finally {
      window.clearTimeout(timeoutId);
      if (abortControllerRef.current === controller) {
        abortControllerRef.current = null;
      }
      inFlightRef.current = false;
      if (mountedRef.current && requestIdRef.current === currentRequestId) {
        // Always clear and reset Turnstile so submitted/stale tokens are never reused.
        setTurnstileToken("");
        setTurnstileResetCount((n) => n + 1);
      }
    }
  };

  const isDisabled = status === "sending" || cooldownSeconds > 0;

  return (
    <form data-contact-form onSubmit={onSubmit} noValidate aria-busy={status === "sending"}>
      {/* Honeypot: excluded from keyboard, pointer, and assistive tech; autofill discouraged. */}
      <div data-contact-hp aria-hidden="true" inert>
        <input
          type="text"
          name="company"
          tabIndex={-1}
          autoComplete="off"
          autoCorrect="off"
          autoCapitalize="off"
          spellCheck={false}
          maxLength={CLIENT_FIELD_LIMITS.company}
          aria-hidden="true"
          data-lpignore="true"
          data-1p-ignore="true"
          data-form-type="other"
        />
      </div>
      <fieldset data-contact-row>
        <legend className="sr-only">What are we making?</legend>
        <div data-contact-label>
          <span data-contact-num>01</span>
          <span data-contact-slash aria-hidden>/</span>
          <div>
            <h2 data-contact-title>What are we making?</h2>
            <p data-contact-sub>Choose what you&rsquo;re looking for.</p>
          </div>
        </div>
        <div data-contact-chips>
          {TOPICS.map((topic) => {
            const on = topics.includes(topic);
            return (
              <button
                key={topic}
                type="button"
                data-contact-chip
                aria-pressed={on}
                onClick={() => toggle(topic)}
              >
                {topic}
                {on ? <Check size={14} weight="bold" aria-hidden /> : null}
              </button>
            );
          })}
        </div>
      </fieldset>

      <div data-contact-row>
        <div data-contact-label>
          <span data-contact-num>02</span>
          <span data-contact-slash aria-hidden>/</span>
          <div>
            <h2 data-contact-title>Tell us about yourself.</h2>
            <p data-contact-sub>So we know who we&rsquo;re talking with.</p>
          </div>
        </div>
        <div data-contact-fields>
          <label data-contact-field>
            <span className="sr-only">Your name</span>
            <input
              name="name"
              type="text"
              autoComplete="name"
              maxLength={CLIENT_FIELD_LIMITS.name}
              placeholder="Your name"
              aria-invalid={Boolean(errors.name)}
              aria-describedby={errors.name ? "contact-err-name" : undefined}
            />
            {errors.name ? (
              <span id="contact-err-name" data-contact-error role="alert">
                {errors.name}
              </span>
            ) : null}
          </label>
          <label data-contact-field>
            <span className="sr-only">Your email</span>
            <input
              name="email"
              type="email"
              autoComplete="email"
              maxLength={CLIENT_FIELD_LIMITS.email}
              placeholder="Your email"
              aria-invalid={Boolean(errors.email)}
              aria-describedby={errors.email ? "contact-err-email" : undefined}
            />
            {errors.email ? (
              <span id="contact-err-email" data-contact-error role="alert">
                {errors.email}
              </span>
            ) : null}
          </label>
        </div>
      </div>

      <div data-contact-row>
        <div data-contact-label>
          <span data-contact-num>03</span>
          <span data-contact-slash aria-hidden>/</span>
          <div>
            <h2 data-contact-title>Tell us your idea.</h2>
            <p data-contact-sub>A brief overview of what you have in mind.</p>
          </div>
        </div>
        <div data-contact-send>
          <label data-contact-field data-contact-field-wide>
            <span className="sr-only">Your idea</span>
            <textarea
              name="message"
              rows={2}
              maxLength={CLIENT_FIELD_LIMITS.message}
              placeholder="Share your project, goal or any key details..."
              aria-invalid={Boolean(errors.message)}
              aria-describedby={errors.message ? "contact-err-message" : undefined}
            />
            {errors.message ? (
              <span id="contact-err-message" data-contact-error role="alert">
                {errors.message}
              </span>
            ) : null}
          </label>
          <button type="submit" data-contact-submit disabled={isDisabled}>
            <span>
              {status === "sending" ? (
                "Sending"
              ) : cooldownSeconds > 0 ? (
                <>
                  Wait<br />
                  {formatCooldownLabel(cooldownSeconds)}
                </>
              ) : (
                <>
                  Send<br />
                  Inquiry
                </>
              )}
            </span>
            <span data-contact-submit-dot aria-hidden>
              <ArrowRight size={26} weight="bold" />
            </span>
          </button>
        </div>
      </div>

      <ContactTurnstile
        resetSignal={turnstileResetCount}
        onTokenChange={handleTokenChange}
      />

      <p data-contact-status role="status" aria-live="polite">
        {statusMessage}
      </p>
    </form>
  );
}
