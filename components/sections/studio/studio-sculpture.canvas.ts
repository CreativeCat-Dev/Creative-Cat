/**
 * DEL-STUDIO-A — authoritative Canvas 2D reproduction.
 *
 * This is a direct port of the owner-selected prototype
 * (`demo code/creative-cat-liquid-sculpture-reference.html`). The radial shape,
 * the two upper Gaussian lobes, the three angular harmonics, the vertical 0.94
 * squash, the nine internal contour strokes, the six-stop base gradient, the
 * gloss, the outer stroke and the shadow are preserved.
 *
 * Deliberate production additions, both documented:
 *
 * - pointer smoothing is time-based in the driver, not the prototype's
 *   frame-rate-dependent `0.045` step;
 * - the pointer travel is the briefed 18/12px instead of the prototype's 25/16,
 *   and a slow 4/6px float is added so both renderers share the requested
 *   floating motion.
 *
 * The renderer owns no animation loop. A single owner (the lab or the later
 * section) advances `time` and calls `draw`, so no second RAF loop exists.
 */

export type SculptureTheme = "light" | "dark";

export type CanvasSculptureOptions = {
  canvas: HTMLCanvasElement;
  theme: SculptureTheme;
  strength: number;
  /** Used by the fallback capture: no background fill, alpha-preserving output. */
  transparent?: boolean;
  /** Device-pixel-ratio ceiling. The lab can compare 1 / 1.25 / 1.5 / 2. */
  dprCap?: number;
};

export type CanvasSculpture = {
  draw: (time: number, pointerX: number, pointerY: number) => boolean;
  resize: () => boolean;
  setTheme: (theme: SculptureTheme) => void;
  setStrength: (strength: number) => void;
  setTransparent: (transparent: boolean) => void;
  setDprCap: (cap: number) => void;
  stats: () => { width: number; height: number; dpr: number };
  dispose: () => void;
};

const TAU = Math.PI * 2;

const COLORS = {
  light: {
    background: "#F8F7F9",
    base0: "#FFFFFF",
    base46: "#E6DFEE",
    base100: "#F5D5E5",
    outerStroke: "rgba(255,255,255,.95)",
    shadow: "rgba(21,14,52,.18)",
  },
  dark: {
    background: "#150E34",
    base0: "#4D315F",
    base46: "#291B50",
    base100: "#FF1C43",
    outerStroke: "rgba(255,210,235,.65)",
    shadow: "rgba(255,28,67,.22)",
  },
} as const;

export function createCanvasSculpture(
  options: CanvasSculptureOptions,
): CanvasSculpture | null {
  const { canvas } = options;
  const context = canvas.getContext("2d");
  if (!context) return null;
  const ctx2d: CanvasRenderingContext2D = context;

  let theme = options.theme;
  let strength = options.strength;
  let transparent = options.transparent ?? false;
  let dprCap = options.dprCap ?? 2;
  let disposed = false;
  let width = 0;
  let height = 0;
  let dpr = 1;

  function resize(): boolean {
    const nextWidth = canvas.clientWidth;
    const nextHeight = canvas.clientHeight;
    if (nextWidth <= 0 || nextHeight <= 0) return false;

    dpr = Math.min(window.devicePixelRatio || 1, dprCap);
    const pixelWidth = Math.round(nextWidth * dpr);
    const pixelHeight = Math.round(nextHeight * dpr);

    if (canvas.width !== pixelWidth || canvas.height !== pixelHeight) {
      canvas.width = pixelWidth;
      canvas.height = pixelHeight;
    }

    width = nextWidth;
    height = nextHeight;
    return true;
  }

  function draw(time: number, pointerX: number, pointerY: number): boolean {
    if (disposed) return false;
    if (!resize()) return false;

    const colors = COLORS[theme];
    const ctx = ctx2d;
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);

    if (!transparent) {
      ctx.fillStyle = colors.background;
      ctx.fillRect(0, 0, width, height);
    } else {
      ctx.clearRect(0, 0, width, height);
    }

    // Requested floating motion: ±4px horizontal, ±6px vertical.
    const floatX = Math.sin(time * 0.21) * 4;
    const floatY = Math.cos(time * 0.17) * 6;

    ctx.save();
    ctx.translate(
      width / 2 + pointerX * 18 + floatX,
      height * 0.48 + pointerY * 12 + floatY,
    );

    const r = Math.min(width * 0.29, height * 0.36);

    function shape(
      scale: number,
      phase: number,
      offset: number,
    ): void {
      ctx.beginPath();
      for (let i = 0; i <= 240; i += 1) {
        const a = (i / 240) * TAU;
        const ear =
          0.17 *
            Math.exp(
              -Math.pow(
                Math.atan2(Math.sin(a + 2.13), Math.cos(a + 2.13)) / 0.18,
                2,
              ),
            ) +
          0.17 *
            Math.exp(
              -Math.pow(
                Math.atan2(Math.sin(a + 1.02), Math.cos(a + 1.02)) / 0.18,
                2,
              ),
            );
        const rr =
          r *
          scale *
          (1 +
            ear +
            strength *
              (0.12 * Math.sin(3 * a + time * 1.3 + phase) +
                0.095 * Math.cos(5 * a - time + phase) +
                0.04 * Math.sin(7 * a + time * 0.7)));
        const x = Math.cos(a) * rr + offset;
        const y = Math.sin(a) * rr * 0.94;
        if (i === 0) ctx.moveTo(x, y);
        else ctx.lineTo(x, y);
      }
      ctx.closePath();
    }

    // Contact shadow.
    ctx.save();
    ctx.translate(0, r * 0.98);
    ctx.scale(1, 0.17);
    const shadow = ctx.createRadialGradient(0, 0, 0, 0, 0, r);
    shadow.addColorStop(0, colors.shadow);
    shadow.addColorStop(1, "transparent");
    ctx.fillStyle = shadow;
    ctx.fillRect(-r, -r, r * 2, r * 2);
    ctx.restore();

    // Base body with the prototype's six-stop gradient.
    shape(1, 0, 0);
    const base = ctx.createLinearGradient(-r, -r, r, r);
    base.addColorStop(0, colors.base0);
    base.addColorStop(0.25, "#B69DCB");
    base.addColorStop(0.46, colors.base46);
    base.addColorStop(0.68, "#E95880");
    base.addColorStop(0.85, "#631339");
    base.addColorStop(1, colors.base100);
    ctx.fillStyle = base;
    ctx.fill();

    // Nine internal contour strokes, exactly as the prototype.
    ctx.save();
    ctx.clip();
    for (let k = 0; k < 9; k += 1) {
      ctx.save();
      ctx.rotate(time * 0.22 + k * 0.37);
      const contour = ctx.createLinearGradient(-r, 0, r, 0);
      contour.addColorStop(0, "rgba(255,255,255,.05)");
      contour.addColorStop(0.29, "rgba(21,14,52,.22)");
      contour.addColorStop(0.42, "rgba(255,255,255,.8)");
      contour.addColorStop(0.52, "rgba(255,28,67,.28)");
      contour.addColorStop(0.68, "rgba(99,19,57,.06)");
      contour.addColorStop(1, "rgba(21,14,52,.2)");
      shape(
        0.87 - k * 0.073,
        k * 0.8,
        Math.sin(k + time) * r * 0.08,
      );
      ctx.lineWidth = r * 0.11;
      ctx.strokeStyle = contour;
      ctx.stroke();
      ctx.restore();
    }

    // Soft upper-left gloss.
    const gloss = ctx.createRadialGradient(
      -r * 0.44,
      -r * 0.57,
      0,
      -r * 0.4,
      -r * 0.4,
      r * 1.1,
    );
    gloss.addColorStop(0, "rgba(255,255,255,.93)");
    gloss.addColorStop(0.22, "rgba(255,255,255,.24)");
    gloss.addColorStop(1, "rgba(255,255,255,0)");
    ctx.fillStyle = gloss;
    ctx.fillRect(-r * 2, -r * 2, r * 4, r * 4);
    ctx.restore();

    // Outer edge.
    shape(1, 0, 0);
    ctx.strokeStyle = colors.outerStroke;
    ctx.lineWidth = 1.5;
    ctx.stroke();
    ctx.restore();

    return true;
  }

  return {
    draw,
    resize,
    setTheme(next) {
      theme = next;
    },
    setStrength(next) {
      strength = next;
    },
    setTransparent(next) {
      transparent = next;
    },
    setDprCap(next) {
      dprCap = next;
    },
    stats() {
      return { width, height, dpr };
    },
    dispose() {
      disposed = true;
      // The canvas and its 2D context are owned by the DOM node; no listener,
      // RAF or GPU resource belongs to this factory.
    },
  };
}
