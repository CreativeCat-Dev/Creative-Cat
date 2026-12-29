import {
  AmbientLight,
  ACESFilmicToneMapping,
  CanvasTexture,
  DirectionalLight,
  Group,
  Mesh,
  MeshBasicMaterial,
  MeshPhysicalMaterial,
  DoubleSide,
  PerspectiveCamera,
  PlaneGeometry,
  PMREMGenerator,
  Scene,
  Vector3,
  WebGLRenderer,
} from "three";
import { RoomEnvironment } from "three/examples/jsm/environments/RoomEnvironment.js";
import { materials, ribbon, TAU } from "../services/process-scene";

/**
 * Contact hero sculpture: two interlocking lacquer-red speech-bubble ribbons.
 * It reuses the ribbon sweeper and materials of the services process scene so
 * the two pages share one material language. The pair leans gently toward the
 * pointer and drifts slowly; reduced motion renders a single still frame.
 */

export type ContactScene = {
  resize: () => void;
  setRunning: (running: boolean) => void;
  dispose: () => void;
};

/**
 * A closed speech-bubble outline in the xy plane: an ellipse whose bottom is
 * pulled into a pointed tail (a Gaussian bump around the lowest angle).
 */
function bubble(rx: number, ry: number, tail: number, lean: number) {
  return (t: number) => {
    const a = t * TAU;
    // Angular distance to the tail angle (bottom, slightly leaned).
    let d = a - (Math.PI * 1.5 + lean);
    d = Math.atan2(Math.sin(d), Math.cos(d));
    const pull = Math.exp(-((d / 0.26) ** 2));
    const r = 1 + tail * pull;
    // The tail is a sharp point: squeeze x hard where the tail is pulled down.
    return new Vector3(Math.cos(a) * rx * (1 - 0.5 * pull), Math.sin(a) * ry * r, 0);
  };
}

/** 0..1 bump around the tail angle (t is the 0..1 loop parameter). */
function tailPull(t: number, lean: number) {
  let d = t * TAU - (Math.PI * 1.5 + lean);
  d = Math.atan2(Math.sin(d), Math.cos(d));
  return Math.exp(-((d / 0.42) ** 2));
}

/** One full turn of the band concentrated at the tail, so it folds like paper. */
function tailTwist(lean: number) {
  return (t: number) => {
    const start = (Math.PI * 1.5 + lean - 0.65) / TAU;
    const x = Math.min(1, Math.max(0, (t - start) / (1.3 / TAU)));
    const e = x * x * (3 - 2 * x);
    return e * TAU;
  };
}

function shadowTexture() {
  const c = document.createElement("canvas");
  c.width = 256;
  c.height = 64;
  const g = c.getContext("2d");
  if (g) {
    const grad = g.createRadialGradient(128, 32, 4, 128, 32, 126);
    grad.addColorStop(0, "rgba(30,20,30,0.16)");
    grad.addColorStop(1, "rgba(30,20,30,0)");
    g.setTransform(1, 0, 0, 0.5, 0, 16);
    g.fillStyle = grad;
    g.fillRect(0, 0, 256, 128);
  }
  return new CanvasTexture(c);
}

export function createContactScene(options: {
  canvas: HTMLCanvasElement;
  reducedMotion: boolean;
}): ContactScene {
  const { canvas, reducedMotion } = options;
  const renderer = new WebGLRenderer({ canvas, antialias: true, alpha: true });
  renderer.setClearColor(0x000000, 0);
  renderer.toneMapping = ACESFilmicToneMapping;
  renderer.toneMappingExposure = 0.9;
  renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));

  const scene = new Scene();
  const pmrem = new PMREMGenerator(renderer);
  const envTexture = pmrem.fromScene(new RoomEnvironment(), 0.04).texture;
  scene.environment = envTexture;
  scene.add(new AmbientLight(0xffffff, 0.35));
  const key = new DirectionalLight(0xffffff, 1.4);
  key.position.set(3, 5, 6);
  scene.add(key);
  const rim = new DirectionalLight(0xffd0d8, 0.8);
  rim.position.set(-4, 2.5, -3);
  scene.add(rim);

  const camera = new PerspectiveCamera(28, 1, 0.1, 60);
  camera.position.set(0, 0.2, 12.5);
  camera.lookAt(0, -0.1, 0);

  const mats = materials();
  // Deep crimson lacquer: darker base than the services red so the highlights
  // read as bright streaks against rich shadow, like the reference render.
  const crimson = new MeshPhysicalMaterial({
    color: 0xb0052a,
    metalness: 0.6,
    roughness: 0.26,
    clearcoat: 1,
    clearcoatRoughness: 0.08,
    envMapIntensity: 1.05,
    side: DoubleSide,
  });
  const group = new Group();
  scene.add(group);

  const make = (
    rx: number,
    ry: number,
    lean: number,
    ex: number,
    ey: number,
    ez: number,
    x: number,
    y: number,
  ) => {
    const mesh = new Mesh(
      ribbon(
        bubble(rx, ry, 0.5, lean),
        tailTwist(lean),
        (t) => 1.0 - 0.72 * tailPull(t, lean),
        { closed: true, samples: 260, thickness: 0.1, normal0: new Vector3(0, 0, 1) },
      ),
      crimson,
    );
    mesh.rotation.set(ex, ey, ez);
    mesh.position.set(x, y, 0);
    group.add(mesh);
  };
  make(2.05, 1.2, -0.12, 0.3, -0.55, 0.06, -1.15, 0.35);
  make(1.85, 1.1, 0.1, 0.22, -0.8, -0.1, 1.3, -0.2);

  const shadowMap = shadowTexture();
  const shadowMat = new MeshBasicMaterial({ map: shadowMap, transparent: true, depthWrite: false });
  const shadowGeo = new PlaneGeometry(4.6, 1.0);
  const shadow = new Mesh(shadowGeo, shadowMat);
  shadow.rotation.x = -Math.PI / 2;
  shadow.position.set(0.1, -1.75, 0);
  scene.add(shadow);

  const pointer = { x: 0, y: 0 };
  const tilt = { x: 0, y: 0 };
  let raf = 0;
  let running = false;
  const t0 = performance.now();

  const render = (now: number) => {
    const time = reducedMotion ? 0 : (now - t0) / 1000;
    tilt.x += (pointer.x - tilt.x) * 0.06;
    tilt.y += (pointer.y - tilt.y) * 0.06;
    group.rotation.y = tilt.x * 0.35 + Math.sin(time * 0.5) * 0.08;
    group.rotation.x = -tilt.y * 0.2;
    group.position.y = Math.sin(time * 0.8) * 0.06;
    renderer.render(scene, camera);
  };
  const loop = (now: number) => {
    render(now);
    if (running) raf = requestAnimationFrame(loop);
  };

  const resize = () => {
    const r = canvas.getBoundingClientRect();
    const w = Math.max(1, Math.round(r.width));
    const h = Math.max(1, Math.round(r.height));
    renderer.setSize(w, h, false);
    camera.aspect = w / h;
    // Narrow frames need the camera further back so both bubbles fit.
    camera.position.z = camera.aspect < 1.2 ? 12.5 * (1.25 / Math.max(camera.aspect, 0.6)) : 12.5;
    camera.updateProjectionMatrix();
    render(performance.now());
  };

  const onMove = (e: PointerEvent) => {
    pointer.x = (e.clientX / window.innerWidth) * 2 - 1;
    pointer.y = (e.clientY / window.innerHeight) * 2 - 1;
  };
  if (!reducedMotion) window.addEventListener("pointermove", onMove, { passive: true });

  const setRunning = (next: boolean) => {
    if (reducedMotion || next === running) return;
    running = next;
    cancelAnimationFrame(raf);
    if (running) raf = requestAnimationFrame(loop);
  };

  resize();
  return {
    resize,
    setRunning,
    dispose: () => {
      setRunning(false);
      window.removeEventListener("pointermove", onMove);
      scene.traverse((o) => {
        if (o instanceof Mesh) o.geometry.dispose();
      });
      Object.values(mats).forEach((m) => m.dispose());
      crimson.dispose();
      shadowGeo.dispose();
      shadowMat.dispose();
      shadowMap.dispose();
      envTexture.dispose();
      pmrem.dispose();
      renderer.dispose();
    },
  };
}
