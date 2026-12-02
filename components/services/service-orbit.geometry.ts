/**
 * DEL-SVC-A1 — Creative Spectrum orbital sculpture geometry.
 *
 * Pure math. No DOM, no clock, no React: `orbitFrame(time)` returns the SVG path
 * data for every ring, so the server can render a complete static sculpture and
 * the client can animate it by rewriting only `d`. Determinism matters — the
 * static server pose and the client's first animated pose must be the same,
 * otherwise the sculpture would jump when hydration takes over.
 *
 * Model
 * -----
 * Each ring is a circle of radius r in its own plane. The plane is described by
 * three Euler angles composed as Rz(az) * Ry(ay) * Rx(ax):
 *
 *   ax  inclination towards the camera (larger ax = ring seen more edge-on),
 *   ay  inclination around the vertical axis,
 *   az  orientation of the projected ellipse inside the image plane.
 *
 * Only the first two columns of the composed matrix are needed, because a local
 * ring point is always (r cos t, r sin t, 0).
 *
 * Projection is single-point perspective with the camera on +z:
 *
 *   s  = F / (F - z)
 *   x' = CENTER + x * s
 *   y' = CENTER - y * s
 *
 * F = 2200 against a 1200-unit viewBox gives near rings ~1.26x and far rings
 * ~0.83x. That reads as depth without the fisheye a shorter camera produces.
 *
 * Depth
 * -----
 * Every frame is split into two layers at z = 0 — the plane through the sphere
 * centre perpendicular to the camera. Rear segments are drawn before the sphere
 * and front segments after it, so a ring passing behind the sphere is genuinely
 * occluded by it instead of relying on a mask. Round caps hide the seam.
 *
 * Motion
 * ------
 * Each ring has its own continuous azimuth drift, its own slow inclination
 * wobble and its own dash-travel period. Nothing shares a period, so the object
 * has no synchronized loop point and no visible reset. A perfect circle rotating
 * inside its own plane is invisible, which is why the azimuth drift carries the
 * motion and the dashed rings expose the in-plane travel.
 */

export const ORBIT_VIEWBOX = 1200;
const CENTER = ORBIT_VIEWBOX / 2;
const CAMERA = 2200;
const DEG = Math.PI / 180;
const TAU = Math.PI * 2;

/**
 * Optical fill factor.
 *
 * The widest projected ring only reaches ~465 of the 600 available units, which
 * leaves the sculpture looking small inside its pane. 1.12 fills the pane
 * without letting any ring cross the viewBox edge.
 */
const PROJECT_SCALE = 1.12;

/** 64 segments reads smoothly at the largest ring size and stays cheap. */
const SEGMENTS = 64;

export type OrbitMaterial = "pearl" | "coral" | "wine" | "faint";

type RingSpec = {
  id: string;
  radius: number;
  /** Base orientation in degrees. */
  ax: number;
  ay: number;
  az: number;
  /** Slow inclination wobble in degrees, and its period in seconds. */
  wobble: number;
  wobblePeriod: number;
  wobblePhase: number;
  /** Continuous in-plane drift: period, phase and direction. */
  azimuthPeriod: number;
  azimuthPhase: number;
  azimuthDirection: 1 | -1;
  /** Dash travel period and phase. Invisible on solid rings, which is fine. */
  spinPeriod: number;
  spinPhase: number;
  dash: string | null;
  width: number;
  material: OrbitMaterial;
  opacity: number;
};

/**
 * Thirteen hand-authored rings. Radii step down from 452 to 222 so the object
 * reads as a concentric system around the 170-unit sphere rather than a tangle
 * of intersecting hoops. Inclinations are spread deliberately: `n_z` (the
 * cosine product of ax and ay) runs from ~0.87 for the most face-on ring to
 * ~0.22 for the most edge-on, so no two ellipses have the same thinness.
 */
export const ORBIT_RINGS: readonly RingSpec[] = [
  {
    id: "ring-01",
    radius: 452,
    ax: 14,
    ay: 62,
    az: 6,
    wobble: 3.2,
    wobblePeriod: 29,
    wobblePhase: 0.4,
    azimuthPeriod: 34,
    azimuthPhase: 0,
    azimuthDirection: 1,
    spinPeriod: 21,
    spinPhase: 0.2,
    dash: null,
    width: 2.4,
    material: "pearl",
    opacity: 0.52,
  },
  {
    id: "ring-02",
    radius: 430,
    ax: 66,
    ay: 12,
    az: 0,
    wobble: 2.6,
    wobblePeriod: 24,
    wobblePhase: 1.6,
    azimuthPeriod: 27,
    azimuthPhase: 1.1,
    azimuthDirection: -1,
    spinPeriod: 18,
    spinPhase: 1.4,
    dash: "2 14",
    width: 2.8,
    material: "coral",
    opacity: 0.5,
  },
  {
    id: "ring-03",
    radius: 408,
    ax: 34,
    ay: 74,
    az: 22,
    wobble: 3.8,
    wobblePeriod: 33,
    wobblePhase: 2.7,
    azimuthPeriod: 31,
    azimuthPhase: 2.2,
    azimuthDirection: 1,
    spinPeriod: 24,
    spinPhase: 2.6,
    dash: null,
    width: 2,
    material: "pearl",
    opacity: 0.4,
  },
  {
    id: "ring-04",
    radius: 386,
    ax: 68,
    ay: 28,
    az: 0,
    wobble: 2.2,
    wobblePeriod: 27,
    wobblePhase: 0.9,
    azimuthPeriod: 25,
    azimuthPhase: 3.1,
    azimuthDirection: -1,
    spinPeriod: 16,
    spinPhase: 0.7,
    dash: "1.5 11",
    width: 2.2,
    material: "wine",
    opacity: 0.44,
  },
  {
    id: "ring-05",
    radius: 362,
    ax: 20,
    ay: 44,
    az: 48,
    wobble: 4.4,
    wobblePeriod: 36,
    wobblePhase: 3.4,
    azimuthPeriod: 36,
    azimuthPhase: 4,
    azimuthDirection: 1,
    spinPeriod: 22,
    spinPhase: 3.8,
    dash: null,
    width: 1.8,
    material: "pearl",
    opacity: 0.34,
  },
  {
    id: "ring-06",
    radius: 344,
    ax: 58,
    ay: 60,
    az: 10,
    wobble: 2.9,
    wobblePeriod: 23,
    wobblePhase: 1.2,
    azimuthPeriod: 29,
    azimuthPhase: 5.2,
    azimuthDirection: -1,
    spinPeriod: 26,
    spinPhase: 5.1,
    dash: "2 16",
    width: 2.4,
    material: "coral",
    opacity: 0.38,
  },
  {
    id: "ring-07",
    radius: 322,
    ax: 28,
    ay: 72,
    az: 0,
    wobble: 3.6,
    wobblePeriod: 31,
    wobblePhase: 4.6,
    azimuthPeriod: 33,
    azimuthPhase: 0.7,
    azimuthDirection: 1,
    spinPeriod: 20,
    spinPhase: 0.9,
    dash: null,
    width: 1.7,
    material: "faint",
    opacity: 0.3,
  },
  {
    id: "ring-08",
    radius: 304,
    ax: 74,
    ay: 6,
    az: 38,
    wobble: 2.4,
    wobblePeriod: 26,
    wobblePhase: 2.1,
    azimuthPeriod: 24,
    azimuthPhase: 1.9,
    azimuthDirection: -1,
    spinPeriod: 19,
    spinPhase: 2.3,
    dash: "1.5 10",
    width: 2.1,
    material: "pearl",
    opacity: 0.42,
  },
  {
    id: "ring-09",
    radius: 288,
    ax: 18,
    ay: 24,
    az: 62,
    wobble: 4.8,
    wobblePeriod: 34,
    wobblePhase: 5.3,
    azimuthPeriod: 35,
    azimuthPhase: 2.8,
    azimuthDirection: 1,
    spinPeriod: 25,
    spinPhase: 4.4,
    dash: null,
    width: 1.8,
    material: "coral",
    opacity: 0.34,
  },
  {
    id: "ring-10",
    radius: 270,
    ax: 50,
    ay: 70,
    az: 28,
    wobble: 3.1,
    wobblePeriod: 28,
    wobblePhase: 0.2,
    azimuthPeriod: 30,
    azimuthPhase: 3.9,
    azimuthDirection: -1,
    spinPeriod: 23,
    spinPhase: 1.8,
    dash: "2 9",
    width: 2.6,
    material: "wine",
    opacity: 0.46,
  },
  {
    id: "ring-11",
    radius: 254,
    ax: 72,
    ay: 36,
    az: 0,
    wobble: 2.7,
    wobblePeriod: 22,
    wobblePhase: 3.8,
    azimuthPeriod: 26,
    azimuthPhase: 5.6,
    azimuthDirection: 1,
    spinPeriod: 17,
    spinPhase: 5.4,
    dash: null,
    width: 1.6,
    material: "pearl",
    opacity: 0.3,
  },
  {
    id: "ring-12",
    radius: 238,
    ax: 44,
    ay: 18,
    az: 74,
    wobble: 4.1,
    wobblePeriod: 32,
    wobblePhase: 1.8,
    azimuthPeriod: 32,
    azimuthPhase: 0.4,
    azimuthDirection: -1,
    spinPeriod: 27,
    spinPhase: 3.2,
    dash: "1.5 11",
    width: 2,
    material: "faint",
    opacity: 0.34,
  },
  {
    id: "ring-13",
    radius: 222,
    ax: 62,
    ay: 48,
    az: 8,
    wobble: 3.3,
    wobblePeriod: 25,
    wobblePhase: 5.9,
    azimuthPeriod: 37,
    azimuthPhase: 1.5,
    azimuthDirection: 1,
    spinPeriod: 21,
    spinPhase: 4.9,
    dash: null,
    width: 1.7,
    material: "pearl",
    opacity: 0.36,
  },
] as const;

export type OrbitRingFrame = { front: string; rear: string };

export type OrbitFrame = readonly OrbitRingFrame[];

/** One decimal is below half a device pixel at every supported pane size. */
function round(value: number): number {
  return Math.round(value * 10) / 10;
}

/**
 * Build the two-layer path pair for one ring.
 *
 * The composed matrix is premultiplied with the scene tilt so each of the 64
 * points costs one 2x2 product plus the perspective divide. Points are stored
 * first, then grouped into contiguous runs per layer, which keeps each path to
 * at most two subpaths instead of 64 single-segment paths.
 */
function ringPaths(
  spec: RingSpec,
  time: number,
  yaw: number,
  pitch: number,
  xs: Float64Array,
  ys: Float64Array,
  zs: Float64Array,
): OrbitRingFrame {
  const wobble =
    spec.wobble * DEG * Math.sin((TAU * time) / spec.wobblePeriod + spec.wobblePhase);
  const ax = spec.ax * DEG + wobble;
  const ay = spec.ay * DEG + wobble * 0.6;
  const az =
    spec.az * DEG +
    spec.azimuthDirection * ((TAU * time) / spec.azimuthPeriod) +
    spec.azimuthPhase;
  const spin = (TAU * time) / spec.spinPeriod + spec.spinPhase;

  const ca = Math.cos(az);
  const sa = Math.sin(az);
  const cb = Math.cos(ay);
  const sb = Math.sin(ay);
  const cc = Math.cos(ax);
  const sc = Math.sin(ax);

  // Rz(az) * Ry(ay) * Rx(ax), first two columns only.
  const m00 = ca * cb;
  const m01 = ca * sb * sc - sa * cc;
  const m10 = sa * cb;
  const m11 = sa * sb * sc + ca * cc;
  const m20 = -sb;
  const m21 = cb * sc;

  // Scene tilt: Ry(yaw) * Rx(pitch), premultiplied into the ring matrix.
  const cy = Math.cos(yaw);
  const sy = Math.sin(yaw);
  const cp = Math.cos(pitch);
  const sp = Math.sin(pitch);

  const q00 = cy * m00 + sy * sp * m10 + sy * cp * m20;
  const q01 = cy * m01 + sy * sp * m11 + sy * cp * m21;
  const q10 = cp * m10 - sp * m20;
  const q11 = cp * m11 - sp * m21;
  const q20 = -sy * m00 + cy * sp * m10 + cy * cp * m20;
  const q21 = -sy * m01 + cy * sp * m11 + cy * cp * m21;

  const r = spec.radius;

  for (let i = 0; i < SEGMENTS; i += 1) {
    const angle = (TAU * i) / SEGMENTS + spin;
    const c = Math.cos(angle);
    const s = Math.sin(angle);

    const px = r * (c * q00 + s * q01);
    const py = r * (c * q10 + s * q11);
    const pz = r * (c * q20 + s * q21);

    const scale = (CAMERA / (CAMERA - pz)) * PROJECT_SCALE;
    xs[i] = CENTER + px * scale;
    ys[i] = CENTER - py * scale;
    zs[i] = pz;
  }

  let front = "";
  let rear = "";
  let frontOpen = false;
  let rearOpen = false;

  for (let i = 0; i < SEGMENTS; i += 1) {
    const j = (i + 1) % SEGMENTS;
    const midpointZ = (zs[i] + zs[j]) * 0.5;

    if (midpointZ >= 0) {
      if (!frontOpen) {
        front += `M${round(xs[i])} ${round(ys[i])}`;
        frontOpen = true;
      }
      front += `L${round(xs[j])} ${round(ys[j])}`;
      rearOpen = false;
    } else {
      if (!rearOpen) {
        rear += `M${round(xs[i])} ${round(ys[i])}`;
        rearOpen = true;
      }
      rear += `L${round(xs[j])} ${round(ys[j])}`;
      frontOpen = false;
    }
  }

  return { front, rear };
}

/**
 * Project every ring at `time` seconds with an optional scene tilt.
 *
 * `yaw` and `pitch` are radians and are deliberately small (the hero caps them
 * at ~8 degrees) so the pointer can never turn the sculpture into a different
 * object.
 */
export function orbitFrame(
  time: number,
  yaw = 0,
  pitch = 0,
): OrbitFrame {
  const xs = new Float64Array(SEGMENTS);
  const ys = new Float64Array(SEGMENTS);
  const zs = new Float64Array(SEGMENTS);

  return ORBIT_RINGS.map((spec) =>
    ringPaths(spec, time, yaw, pitch, xs, ys, zs),
  );
}

/**
 * Vertical float for the whole sculpture, in CSS pixels.
 *
 * Kept out of the projection so the float can move the SVG as a composited
 * layer instead of forcing another geometry pass. 6px over a 13s period is the
 * "restrained ±4–8px" band from the art direction.
 */
export function orbitFloat(time: number): number {
  return Math.sin((TAU * time) / 13) * 6;
}
