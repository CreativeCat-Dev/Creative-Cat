import {
  AmbientLight,
  BufferGeometry,
  CanvasTexture,
  DirectionalLight,
  DoubleSide,
  Float32BufferAttribute,
  Group,
  Mesh,
  MeshBasicMaterial,
  MeshPhysicalMaterial,
  PerspectiveCamera,
  PlaneGeometry,
  PMREMGenerator,
  Scene,
  SphereGeometry,
  ACESFilmicToneMapping,
  Vector3,
  WebGLRenderer,
} from "three";
import { RoomEnvironment } from "three/examples/jsm/environments/RoomEnvironment.js";

/**
 * Creative Cat process sculptures: one design language (polished coral-red and
 * silver metal ribbons and folds) that changes form as the process advances.
 *
 *   Discover  three interlocking Möbius ribbons around a dark core
 *   Define    a faceted, twisted paper-fold ring
 *   Create    a thick, rounded trefoil ribbon
 *   Refine    a tower of aligned, rotated polished bands
 *   Deliver   a fluid blade sweeping forward
 *
 * All geometry is procedural (no model or image assets). The scene is a single
 * transparent canvas; the camera pans along the x axis as `progress` goes from
 * 0 to 4, so neighbouring sculptures slide through the frame. Each sculpture is
 * draggable (inertial rotation) and leans toward the pointer.
 */

export const STAGE_COUNT = 5;
const SPACING = 4.4;
export const TAU = Math.PI * 2;

export type ProcessScene = {
  setProgress: (value: number) => void;
  resize: () => void;
  setRunning: (running: boolean) => void;
  dispose: () => void;
};

type SceneOptions = {
  canvas: HTMLCanvasElement;
  /** Horizontal offset of the active sculpture, in fractions of half-width. */
  offsetFor: (width: number, height: number) => number;
  reducedMotion: boolean;
};

/* ----------------------------------------------------------------- materials */

export function materials() {
  // Red: automotive lacquer (metallic base under a glossy clearcoat).
  const lacquer = {
    color: 0xc9082a,
    metalness: 0.55,
    roughness: 0.32,
    clearcoat: 1,
    clearcoatRoughness: 0.03,
    envMapIntensity: 1.25,
    side: DoubleSide,
  } as const;
  // Silver: polished chrome.
  const chrome = {
    color: 0xf1f3f6,
    metalness: 1,
    roughness: 0.1,
    clearcoat: 0.4,
    clearcoatRoughness: 0.05,
    envMapIntensity: 1.35,
    side: DoubleSide,
  } as const;
  return {
    red: new MeshPhysicalMaterial(lacquer),
    silver: new MeshPhysicalMaterial(chrome),
    redFlat: new MeshPhysicalMaterial({ ...lacquer, flatShading: true }),
    silverFlat: new MeshPhysicalMaterial({ ...chrome, flatShading: true }),
    core: new MeshPhysicalMaterial({
      color: 0x1b0f3f,
      metalness: 0.2,
      roughness: 0.12,
      clearcoat: 1,
      clearcoatRoughness: 0.05,
    }),
  };
}

type Mats = ReturnType<typeof materials>;

/* -------------------------------------------------------------------- ribbon */

const PROFILE = 20; // segments around the rounded cross-section
const PROFILE_POWER = 4; // superellipse exponent: 2 = ellipse, large = box

/**
 * Sweep a rounded, thick ribbon along a curve using a rotation-minimising frame
 * (parallel transport), so the strip never flips. The cross-section is a
 * superellipse (width x thickness) giving smooth, bevelled edges. `twist(t)`
 * rotates the width direction about the tangent. For closed curves the frame's
 * accumulated drift is spread evenly along the curve so the ends meet exactly
 * (the user twist must itself total a multiple of pi: 0/2pi for a band, pi for
 * a Möbius strip). Normals are analytic (superellipse gradient), so shading is
 * seamless.
 */
export function ribbon(
  curve: (t: number) => Vector3,
  twist: (t: number) => number,
  width: (t: number) => number,
  options: {
    closed: boolean;
    samples?: number;
    thickness?: number;
    normal0?: Vector3;
  },
): BufferGeometry {
  const n = options.samples ?? 220;
  const thickness = options.thickness ?? 0.14;
  const pts: Vector3[] = [];
  const tans: Vector3[] = [];
  for (let i = 0; i <= n; i += 1) {
    const t = i / n;
    pts.push(curve(t));
    const a = curve(Math.max(0, t - 0.001));
    const b = curve(Math.min(1, t + 0.001));
    tans.push(b.sub(a).normalize());
  }

  // Parallel transport.
  const normals: Vector3[] = [];
  let nrm = options.normal0?.clone() ?? new Vector3(0, 0, 1);
  if (Math.abs(nrm.dot(tans[0])) > 0.99) nrm = new Vector3(0, 1, 0);
  nrm = nrm.sub(tans[0].clone().multiplyScalar(nrm.dot(tans[0]))).normalize();
  normals.push(nrm.clone());
  for (let i = 1; i <= n; i += 1) {
    nrm = nrm
      .sub(tans[i].clone().multiplyScalar(nrm.dot(tans[i])))
      .normalize();
    normals.push(nrm.clone());
  }

  // Closed curve: spread the holonomy so the last frame equals the first.
  let drift = 0;
  if (options.closed) {
    const last = normals[n];
    const first = normals[0];
    const cross = last.clone().cross(first);
    drift = Math.atan2(cross.dot(tans[n]), last.dot(first));
  }

  const e = 2 / PROFILE_POWER;
  const pos: number[] = [];
  const nor: number[] = [];
  const idx: number[] = [];
  const row = PROFILE + 1;
  for (let i = 0; i <= n; i += 1) {
    const t = i / n;
    const ang = twist(t) + drift * t;
    const nv = normals[i];
    const w = nv
      .clone()
      .multiplyScalar(Math.cos(ang))
      .add(tans[i].clone().cross(nv).multiplyScalar(Math.sin(ang)));
    const u = tans[i].clone().cross(w).normalize();
    const a = Math.max(0.02, width(t) / 2);
    const b = Math.max(0.02, thickness / 2);
    const p = pts[i];
    for (let j = 0; j <= PROFILE; j += 1) {
      const phi = (j / PROFILE) * TAU;
      const c = Math.cos(phi);
      const s = Math.sin(phi);
      const x = a * Math.sign(c) * Math.abs(c) ** e;
      const y = b * Math.sign(s) * Math.abs(s) ** e;
      pos.push(
        p.x + w.x * x + u.x * y,
        p.y + w.y * x + u.y * y,
        p.z + w.z * x + u.z * y,
      );
      const gx = (Math.sign(c) * Math.abs(c) ** (2 - e)) / a;
      const gy = (Math.sign(s) * Math.abs(s) ** (2 - e)) / b;
      const sn = w
        .clone()
        .multiplyScalar(gx)
        .add(u.clone().multiplyScalar(gy))
        .normalize();
      nor.push(sn.x, sn.y, sn.z);
    }
  }
  for (let i = 0; i < n; i += 1) {
    for (let j = 0; j < PROFILE; j += 1) {
      const a = i * row + j;
      const b = a + 1;
      const c = a + row;
      const d = c + 1;
      idx.push(a, b, c, b, d, c);
    }
  }
  const geometry = new BufferGeometry();
  geometry.setAttribute("position", new Float32BufferAttribute(pos, 3));
  geometry.setAttribute("normal", new Float32BufferAttribute(nor, 3));
  geometry.setIndex(idx);
  return geometry;
}

/** Flat-shaded mesh from explicit triangles. */
function facets(tris: number[][][], material: MeshPhysicalMaterial) {
  const pos: number[] = [];
  for (const tri of tris) for (const v of tri) pos.push(v[0], v[1], v[2]);
  const geometry = new BufferGeometry();
  geometry.setAttribute("position", new Float32BufferAttribute(pos, 3));
  geometry.computeVertexNormals();
  return new Mesh(geometry, material);
}

/* ---------------------------------------------------------------- sculptures */

/** Three interlocking, thick Möbius ribbons around a dark core. */
function discover(m: Mats): Group {
  const g = new Group();
  const ellipse = (rx: number, ry: number) => (t: number) =>
    new Vector3(Math.cos(t * TAU) * rx, Math.sin(t * TAU) * ry, 0);
  const specs: Array<
    [number, number, number, number, number, number, number, MeshPhysicalMaterial]
  > = [
    [1.5, 1.0, 0.62, 0.18, 0, 0, 0, m.red],
    [1.45, 0.95, 0.56, 0.16, 1.05, 0.5, 0.6, m.red],
    [1.4, 0.9, 0.4, 0.14, -0.95, 0.9, -0.5, m.silver],
  ];
  for (const [rx, ry, w, th, ex, ey, ez, mat] of specs) {
    const mesh = new Mesh(
      ribbon(
        ellipse(rx, ry),
        (t) => t * Math.PI, // half twist: a Möbius strip
        () => w,
        {
          closed: true,
          samples: 240,
          thickness: th,
          normal0: new Vector3(0, 0, 1),
        },
      ),
      mat,
    );
    mesh.rotation.set(ex, ey, ez);
    g.add(mesh);
  }
  g.add(new Mesh(new SphereGeometry(0.5, 48, 48), m.core));
  return g;
}

/**
 * A faceted, twisted paper-fold ring: a band whose creases alternate in and out
 * while it makes one full turn about its own axis, with red and silver facets.
 */
function define(m: Mats): Group {
  const g = new Group();
  const N = 28;
  const R = 1.15;
  const h = 0.4;
  const A: number[][] = [];
  const B: number[][] = [];
  for (let i = 0; i < N; i += 1) {
    const th = (i / N) * TAU;
    const odd = i % 2 === 1;
    const r = R + (odd ? 0.1 : -0.1);
    const fold = odd ? 0.2 : -0.2;
    const phi = th + fold; // one full twist plus a crease angle
    const rx = Math.cos(th);
    const ry = Math.sin(th);
    const cx = rx * r;
    const cy = ry * r;
    const cz = odd ? 0.14 : -0.14;
    const dx = rx * Math.cos(phi);
    const dy = ry * Math.cos(phi);
    const dz = Math.sin(phi);
    A.push([cx + dx * h, cy + dy * h, cz + dz * h]);
    B.push([cx - dx * h, cy - dy * h, cz - dz * h]);
  }
  const redTris: number[][][] = [];
  const silverTris: number[][][] = [];
  for (let i = 0; i < N; i += 1) {
    const k = (i + 1) % N;
    const into = i % 2 === 0 ? redTris : silverTris;
    into.push([A[i], B[i], A[k]], [B[i], B[k], A[k]]);
  }
  g.add(facets(redTris, m.redFlat), facets(silverTris, m.silverFlat));
  g.rotation.set(0.45, 0, 0.15);
  return g;
}

/** A thick, rounded trefoil ribbon with a chrome inner strand. */
function create(m: Mats): Group {
  const g = new Group();
  const knot = (phase: number, k: number) => (t: number) => {
    const a = t * TAU + phase;
    const r = Math.cos(3 * a) + 2;
    return new Vector3(
      Math.cos(2 * a) * r * k,
      Math.sin(2 * a) * r * k,
      -Math.sin(3 * a) * k,
    );
  };
  g.add(
    new Mesh(
      ribbon(knot(0, 0.46), (t) => t * TAU * 2, () => 0.52, {
        closed: true,
        samples: 480,
        thickness: 0.26,
      }),
      m.red,
    ),
    new Mesh(
      ribbon(knot(Math.PI, 0.3), (t) => t * TAU * 2, () => 0.2, {
        closed: true,
        samples: 480,
        thickness: 0.2,
      }),
      m.silver,
    ),
  );
  return g;
}

/** A tower of precisely aligned, progressively rotated polished bands. */
function refine(m: Mats): Group {
  const g = new Group();
  const count = 11;
  for (let k = 0; k < count; k += 1) {
    const s = Math.sin(k * 0.55);
    const rx = 1.2 + 0.26 * s;
    const rz = 0.78 + 0.2 * Math.sin(k * 0.55 + 1);
    const band = new Mesh(
      ribbon(
        (t) => new Vector3(Math.cos(t * TAU) * rx, 0, Math.sin(t * TAU) * rz),
        () => 0,
        () => 0.2,
        {
          closed: true,
          samples: 160,
          thickness: 0.07,
          normal0: new Vector3(0, 1, 0),
        },
      ),
      k % 5 === 2 ? m.silver : m.red,
    );
    band.position.y = (k - (count - 1) / 2) * 0.25;
    band.rotation.y = k * 0.2;
    g.add(band);
  }
  g.rotation.x = 0.28;
  return g;
}

/**
 * A fluid blade that sweeps forward (+x) and tapers to a point, with a chrome
 * trailing ribbon. The silhouette always reads as moving to the right.
 */
function deliver(m: Mats): Group {
  const g = new Group();
  const path = (dy: number, dz: number, len: number) => (t: number) =>
    new Vector3(
      -1.9 + 3.8 * t * len,
      0.55 * Math.sin(t * Math.PI * 1.6 - 0.5) * (1 - 0.3 * t) + dy,
      0.45 * Math.sin(t * Math.PI * 1.2 + 0.6) + dz,
    );
  const blade = (t: number) => 0.1 + 1.0 * Math.sin(Math.PI * t ** 1.6);
  g.add(
    new Mesh(
      ribbon(path(0, 0, 1), (t) => 0.4 + t * 2.2, blade, {
        closed: false,
        samples: 360,
        thickness: 0.2,
      }),
      m.red,
    ),
    new Mesh(
      ribbon(path(-0.34, -0.3, 0.86), (t) => 0.4 + t * 2.2, (t) => blade(t) * 0.5, {
        closed: false,
        samples: 360,
        thickness: 0.12,
      }),
      m.silver,
    ),
  );
  g.rotation.z = 0.12;
  return g;
}

/** Best viewing angle (y rotation) of each sculpture at rest. */
const REST_Y = [0.25, 0.3, 0.2, 0.45, 0.4];
/** How far a drag may turn a sculpture away from its best angle. */
const MAX_TURN = 1.1;

/**
 * Depth layout for a sculpture at signed distance `d` (in stages) from the
 * active one: the active piece is large and forward, upcoming pieces sit back
 * and smaller and approach as they become active, passed pieces recede and
 * shrink away.
 */
function depthFor(d: number): { scale: number; z: number } {
  if (d >= 0) {
    const k = Math.min(1, d);
    const ease = k * k * (3 - 2 * k);
    const base = 1.1 - (1.1 - 0.55) * ease;
    const far = Math.max(0, d - 1);
    return { scale: Math.max(0.34, base - far * 0.12), z: -(ease * 1.5 + far * 0.6) };
  }
  const k = Math.min(1, -d);
  return { scale: Math.max(0, 1.1 * (1 - k * 1.1)), z: -k * 3.2 };
}

/* ------------------------------------------------------------- scene builder */

function shadowTexture() {
  const c = document.createElement("canvas");
  c.width = c.height = 128;
  const ctx = c.getContext("2d");
  if (ctx) {
    const grd = ctx.createRadialGradient(64, 64, 0, 64, 64, 64);
    grd.addColorStop(0, "rgba(21,14,52,0.34)");
    grd.addColorStop(1, "rgba(21,14,52,0)");
    ctx.fillStyle = grd;
    ctx.fillRect(0, 0, 128, 128);
  }
  return new CanvasTexture(c);
}

export function createProcessScene(options: SceneOptions): ProcessScene {
  const { canvas, reducedMotion } = options;
  const renderer = new WebGLRenderer({
    canvas,
    antialias: true,
    alpha: true,
    powerPreference: "high-performance",
  });
  renderer.setClearColor(0x000000, 0);
  renderer.toneMapping = ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1.05;
  renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));

  const scene = new Scene();
  const pmrem = new PMREMGenerator(renderer);
  const envTexture = pmrem.fromScene(new RoomEnvironment(), 0.04).texture;
  scene.environment = envTexture;
  scene.add(new AmbientLight(0xffffff, 0.35));
  const key = new DirectionalLight(0xffffff, 1.4);
  key.position.set(3, 5, 6);
  scene.add(key);
  // Cool rim light from behind-left for crisp edge highlights on the metal.
  const rim = new DirectionalLight(0xbfd2ff, 0.9);
  rim.position.set(-4, 2.5, -3);
  scene.add(rim);

  const camera = new PerspectiveCamera(30, 1, 0.1, 60);
  const mats = materials();
  const builders = [discover, define, create, refine, deliver];
  const shadowMap = shadowTexture();
  const shadowMat = new MeshBasicMaterial({
    map: shadowMap,
    transparent: true,
    depthWrite: false,
  });
  const shadowGeo = new PlaneGeometry(3.6, 1.1);

  type Piece = {
    root: Group;
    spin: Group;
    vy: number;
    vx: number;
    ry: number;
    rx: number;
    seed: number;
  };
  const pieces: Piece[] = builders.map((build, i) => {
    const root = new Group();
    const spin = new Group();
    spin.add(build(mats));
    root.add(spin);
    root.position.x = i * SPACING;
    root.userData.index = i;
    const shadow = new Mesh(shadowGeo, shadowMat);
    shadow.rotation.x = -Math.PI / 2;
    shadow.position.set(0, -1.75, 0);
    root.add(shadow);
    scene.add(root);
    return { root, spin, vy: 0, vx: 0, ry: REST_Y[i], rx: 0, seed: i * 1.7 };
  });

  /* ------------------------------------------------------------ view state */
  let progress = 0;
  let width = 1;
  let height = 1;
  let running = false;
  let raf = 0;
  let last = performance.now();
  const pointer = { x: 0, y: 0, down: false, id: -1, lx: 0, ly: 0 };

  const active = () => Math.min(STAGE_COUNT - 1, Math.max(0, Math.round(progress)));

  const placeCamera = () => {
    const dist = 8.4;
    const halfH = Math.tan((camera.fov * Math.PI) / 360) * dist;
    const halfW = halfH * camera.aspect;
    // Shift the framing so the active sculpture sits off-centre (text side).
    const shift = options.offsetFor(width, height) * halfW;
    camera.position.set(progress * SPACING - shift, 0.3, dist);
    camera.lookAt(progress * SPACING - shift, 0.15, 0);
  };

  const resize = () => {
    const rect = canvas.getBoundingClientRect();
    width = Math.max(1, Math.round(rect.width));
    height = Math.max(1, Math.round(rect.height));
    renderer.setSize(width, height, false);
    camera.aspect = width / height;
    // Narrow viewports need more vertical room so ribbons are not cropped.
    camera.fov = camera.aspect < 1 ? 42 : 30;
    camera.updateProjectionMatrix();
    layout(performance.now());
    placeCamera();
    renderOnce();
  };

  const renderOnce = () => renderer.render(scene, camera);

  /** Spatial progression: scale, depth and float by distance from active. */
  const layout = (now: number) => {
    pieces.forEach((piece, i) => {
      const depth = depthFor(i - progress);
      const float = reducedMotion ? 0 : Math.sin(now / 1100 + piece.seed) * 0.06;
      piece.root.position.y = float;
      piece.root.position.z = depth.z;
      piece.root.scale.setScalar(Math.max(0.0001, depth.scale));
      piece.root.visible = depth.scale > 0.01;
    });
  };

  const frame = (now: number) => {
    const dt = Math.min(0.05, (now - last) / 1000);
    last = now;

    pieces.forEach((piece, i) => {
      const isActive = i === active();
      const rest = REST_Y[i];
      // Gentle sway around the best viewing angle instead of a free spin, so
      // the unflattering rear of a sculpture is never shown.
      const sway = reducedMotion ? 0 : Math.sin(now / 2600 + piece.seed) * (isActive ? 0.2 : 0.09);
      const targetRx = isActive && !pointer.down ? pointer.y * 0.22 : 0;
      if (!(pointer.down && isActive)) {
        // Spring back toward the rest pose once released.
        piece.ry += (rest + sway - piece.ry) * Math.min(1, dt * 1.6);
        piece.rx += (targetRx - piece.rx) * Math.min(1, dt * 4);
      }
      piece.ry += piece.vy * dt;
      piece.rx += piece.vx * dt;
      piece.vy *= Math.pow(0.03, dt); // inertial damping
      piece.vx *= Math.pow(0.03, dt);
      piece.ry = Math.min(rest + MAX_TURN, Math.max(rest - MAX_TURN, piece.ry));
      piece.rx = Math.min(0.7, Math.max(-0.7, piece.rx));
      piece.spin.rotation.set(piece.rx, piece.ry, 0);

    });
    layout(now);

    placeCamera();
    renderOnce();
    raf = running ? requestAnimationFrame(frame) : 0;
  };

  const setRunning = (next: boolean) => {
    if (next === running) return;
    running = next;
    if (running) {
      last = performance.now();
      raf = requestAnimationFrame(frame);
    } else if (raf) {
      cancelAnimationFrame(raf);
      raf = 0;
    }
  };

  /* ---------------------------------------------------------------- input */
  const onDown = (e: PointerEvent) => {
    pointer.down = true;
    pointer.id = e.pointerId;
    pointer.lx = e.clientX;
    pointer.ly = e.clientY;
    canvas.setPointerCapture(e.pointerId);
    canvas.style.cursor = "grabbing";
  };
  const onMove = (e: PointerEvent) => {
    const rect = canvas.getBoundingClientRect();
    pointer.x = ((e.clientX - rect.left) / rect.width) * 2 - 1;
    pointer.y = ((e.clientY - rect.top) / rect.height) * 2 - 1;
    if (!pointer.down || e.pointerId !== pointer.id) return;
    const piece = pieces[active()];
    const dx = e.clientX - pointer.lx;
    const dy = e.clientY - pointer.ly;
    pointer.lx = e.clientX;
    pointer.ly = e.clientY;
    piece.ry += dx * 0.011;
    piece.rx += dy * 0.008;
    piece.vy = dx * 0.3;
    piece.vx = dy * 0.2;
    if (!running) renderOnce();
  };
  const onUp = (e: PointerEvent) => {
    if (e.pointerId !== pointer.id) return;
    pointer.down = false;
    canvas.style.cursor = "grab";
    if (canvas.hasPointerCapture(e.pointerId)) canvas.releasePointerCapture(e.pointerId);
  };
  const onLeave = () => {
    pointer.x = 0;
    pointer.y = 0;
  };
  canvas.style.cursor = "grab";
  canvas.addEventListener("pointerdown", onDown);
  canvas.addEventListener("pointermove", onMove);
  canvas.addEventListener("pointerup", onUp);
  canvas.addEventListener("pointercancel", onUp);
  canvas.addEventListener("pointerleave", onLeave);

  return {
    setProgress: (value) => {
      progress = Math.min(STAGE_COUNT - 1, Math.max(0, value));
      layout(performance.now());
      if (!running) {
        placeCamera();
        renderOnce();
      }
    },
    resize,
    setRunning,
    dispose: () => {
      setRunning(false);
      canvas.removeEventListener("pointerdown", onDown);
      canvas.removeEventListener("pointermove", onMove);
      canvas.removeEventListener("pointerup", onUp);
      canvas.removeEventListener("pointercancel", onUp);
      canvas.removeEventListener("pointerleave", onLeave);
      scene.traverse((obj) => {
        if (obj instanceof Mesh) obj.geometry.dispose();
      });
      Object.values(mats).forEach((mat) => mat.dispose());
      shadowGeo.dispose();
      shadowMat.dispose();
      shadowMap.dispose();
      envTexture.dispose();
      pmrem.dispose();
      renderer.dispose();
    },
  };
}
