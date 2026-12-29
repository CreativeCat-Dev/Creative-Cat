"use client";

import { useEffect, useRef, useState } from "react";
import { useTheme } from "next-themes";

const TURNSTILE_SCRIPT_SRC =
  "https://challenges.cloudflare.com/turnstile/v0/api.js?render=explicit";
const TURNSTILE_SCRIPT_ATTR = "data-cf-turnstile-script";
const TURNSTILE_ACTION = "contact_submit";

declare global {
  interface Window {
    turnstile?: {
      render: (
        container: HTMLElement,
        options: {
          sitekey: string;
          action?: string;
          theme?: "light" | "dark" | "auto";
          callback?: (token: string) => void;
          "expired-callback"?: () => void;
          "error-callback"?: () => void;
          "timeout-callback"?: () => void;
        },
      ) => string;
      reset: (widgetId: string) => void;
      remove: (widgetId: string) => void;
    };
  }
}

let scriptPromise: Promise<void> | null = null;

function loadTurnstileScript(): Promise<void> {
  if (typeof window === "undefined") return Promise.resolve();
  if (window.turnstile) return Promise.resolve();
  if (scriptPromise) return scriptPromise;

  scriptPromise = new Promise<void>((resolve, reject) => {
    const existing = document.querySelector<HTMLScriptElement>(
      `script[${TURNSTILE_SCRIPT_ATTR}]`,
    );
    if (existing) {
      if (window.turnstile) {
        resolve();
        return;
      }
      existing.addEventListener("load", () => resolve(), { once: true });
      existing.addEventListener(
        "error",
        () => {
          scriptPromise = null;
          reject(new Error("Turnstile script failed to load"));
        },
        { once: true },
      );
      return;
    }

    const script = document.createElement("script");
    script.src = TURNSTILE_SCRIPT_SRC;
    script.async = true;
    script.defer = true;
    script.setAttribute(TURNSTILE_SCRIPT_ATTR, "true");
    script.addEventListener("load", () => resolve(), { once: true });
    script.addEventListener(
      "error",
      () => {
        scriptPromise = null;
        script.remove();
        reject(new Error("Turnstile script failed to load"));
      },
      { once: true },
    );
    document.head.appendChild(script);
  });

  return scriptPromise;
}

type WidgetState = "loading" | "ready" | "verified" | "expired" | "error" | "unconfigured";

export type ContactTurnstileProps = {
  resetSignal: number;
  onTokenChange: (token: string) => void;
};

export function ContactTurnstile({ resetSignal, onTokenChange }: ContactTurnstileProps) {
  const siteKey = process.env.NEXT_PUBLIC_TURNSTILE_SITE_KEY?.trim() ?? "";
  const { resolvedTheme } = useTheme();
  const widgetTheme: "light" | "dark" = resolvedTheme === "dark" ? "dark" : "light";

  const containerRef = useRef<HTMLDivElement | null>(null);
  const widgetIdRef = useRef<string | null>(null);
  const onTokenChangeRef = useRef(onTokenChange);
  const [state, setState] = useState<WidgetState>(siteKey ? "loading" : "unconfigured");

  useEffect(() => {
    onTokenChangeRef.current = onTokenChange;
  }, [onTokenChange]);

  useEffect(() => {
    if (!siteKey) return;
    let active = true;

    loadTurnstileScript()
      .then(() => {
        if (!active || !containerRef.current || !window.turnstile) return;
        // Clean up any previous instance before rendering (Strict Mode / theme switch).
        if (widgetIdRef.current) {
          try {
            window.turnstile.remove(widgetIdRef.current);
          } catch {
            // Ignore already-removed widget errors during teardown.
          }
          widgetIdRef.current = null;
        }
        containerRef.current.innerHTML = "";
        onTokenChangeRef.current("");
        setState("ready");

        const id = window.turnstile.render(containerRef.current, {
          sitekey: siteKey,
          action: TURNSTILE_ACTION,
          theme: widgetTheme,
          callback: (token: string) => {
            if (!active) return;
            onTokenChangeRef.current(token);
            setState("verified");
          },
          "expired-callback": () => {
            if (!active) return;
            onTokenChangeRef.current("");
            setState("expired");
          },
          "error-callback": () => {
            if (!active) return;
            onTokenChangeRef.current("");
            setState("error");
          },
          "timeout-callback": () => {
            if (!active) return;
            onTokenChangeRef.current("");
            setState("expired");
          },
        });
        widgetIdRef.current = id;
      })
      .catch(() => {
        if (!active) return;
        onTokenChangeRef.current("");
        setState("error");
      });

    return () => {
      active = false;
      onTokenChangeRef.current("");
      if (widgetIdRef.current && window.turnstile) {
        try {
          window.turnstile.remove(widgetIdRef.current);
        } catch {
          // Ignore teardown errors if DOM/script already detached.
        }
        widgetIdRef.current = null;
      }
    };
  }, [siteKey, widgetTheme]);

  // Reset widget after every submission attempt so stale tokens can never be reused.
  useEffect(() => {
    if (resetSignal === 0) return;
    onTokenChangeRef.current("");
    if (widgetIdRef.current && window.turnstile) {
      try {
        window.turnstile.reset(widgetIdRef.current);
        queueMicrotask(() => setState("ready"));
      } catch {
        queueMicrotask(() => setState("error"));
      }
    }
  }, [resetSignal]);

  const statusText =
    state === "verified"
      ? "Verification complete."
      : state === "expired"
        ? "Verification expired. Please complete the check again."
        : state === "error"
          ? "Verification could not load. Please refresh and try again."
          : state === "unconfigured"
            ? "Verification is not configured for this environment yet."
            : "";

  return (
    <div data-contact-turnstile>
      <div ref={containerRef} data-contact-turnstile-widget />
      <p data-contact-turnstile-status role="status" aria-live="polite" className="sr-only">
        {statusText}
      </p>
      {state === "expired" || state === "error" || state === "unconfigured" ? (
        <p data-contact-turnstile-note aria-hidden="true">
          {statusText}
        </p>
      ) : null}
    </div>
  );
}
