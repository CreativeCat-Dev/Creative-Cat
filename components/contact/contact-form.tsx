"use client";

import { useState, type FormEvent } from "react";
import { ArrowRight, Check } from "@phosphor-icons/react/dist/ssr";

const TOPICS = [
  "Brand Identity",
  "Digital Experience",
  "Campaign & Content",
  "Print & Collateral",
  "Motion & Video",
  "Social Media",
  "Other",
] as const;

type Errors = { name?: string; email?: string; message?: string };
type Status = "idle" | "sending" | "sent" | "error";

export function ContactForm() {
  const [topics, setTopics] = useState<string[]>(["Brand Identity"]);
  const [errors, setErrors] = useState<Errors>({});
  const [status, setStatus] = useState<Status>("idle");

  const toggle = (topic: string) =>
    setTopics((prev) =>
      prev.includes(topic) ? prev.filter((t) => t !== topic) : [...prev, topic],
    );

  const onSubmit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    const form = event.currentTarget;
    const data = new FormData(form);
    const name = String(data.get("name") ?? "").trim();
    const email = String(data.get("email") ?? "").trim();
    const message = String(data.get("message") ?? "").trim();

    const next: Errors = {};
    if (!name) next.name = "Please tell us your name.";
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) next.email = "Please enter a valid email.";
    if (!message) next.message = "Tell us a little about your idea.";
    setErrors(next);
    if (Object.keys(next).length > 0) {
      setStatus("idle");
      const first = (["name", "email", "message"] as const).find((k) => next[k]);
      (event.currentTarget.elements.namedItem(first ?? "name") as HTMLElement | null)?.focus();
      return;
    }

    setStatus("sending");
    try {
      const res = await fetch("/api/contact", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ name, email, message, topics, company: String(data.get("company") ?? "") }),
      });
      if (!res.ok) throw new Error(String(res.status));
      form.reset();
      setTopics([]);
      setStatus("sent");
    } catch {
      setStatus("error");
    }
  };

  return (
    <form data-contact-form onSubmit={onSubmit} noValidate>
      <input type="text" name="company" tabIndex={-1} autoComplete="off" aria-hidden="true" data-contact-hp />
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
          <button type="submit" data-contact-submit disabled={status === "sending"}>
            <span>
              {status === "sending" ? "Sending" : <>Send<br />Inquiry</>}
            </span>
            <span data-contact-submit-dot aria-hidden>
              <ArrowRight size={26} weight="bold" />
            </span>
          </button>
        </div>
      </div>

      <p data-contact-status role="status" aria-live="polite">
        {status === "sent"
          ? "Thank you — your message is on its way. We’ll reply by email soon."
          : status === "error"
            ? "Sorry, your message couldn’t be sent. Please try again in a moment."
            : ""}
      </p>
    </form>
  );
}
