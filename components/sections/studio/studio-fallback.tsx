import type { ReactNode } from "react";

/**
 * DEL-STUDIO-A — deterministic static fallback.
 *
 * The still is generated from the authoritative Canvas baseline at the owner's
 * 0.9× / 40% settings, at 1240×1240, with a transparent background and the
 * contact shadow included. It is intentionally an image, not a CSS gradient, so
 * it keeps the layered contour structure when JavaScript, WebGL or the shader
 * is unavailable.
 *
 * Both themes are rendered; CSS shows only the active one. The site theme is
 * class-based (`.dark`), while the isolated lab sets `data-theme` on the
 * sculpture root.
 */
export function StudioFallback({ children }: { children?: ReactNode }) {
  return (
    <div
      data-studio-fallback
      role="img"
      aria-label="Abstract translucent sculpture with coral, wine and violet reflections"
    >
      <div data-studio-fallback-image="light" />
      <div data-studio-fallback-image="dark" />
      {children}
    </div>
  );
}
