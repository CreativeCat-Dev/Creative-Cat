/**
 * DEL-SVC-A1 — one orbital-sculpture motion preference, shared by the Services
 * hero sculpture and the navigation menu.
 *
 * Mirrors `lib/sculpture-motion.ts`, `lib/ribbon-motion.ts` and
 * `lib/project-motion.ts`: a tiny external store rather than a provider,
 * because the hero owns its renderer lifecycle and the menu only needs to read
 * and toggle the same boolean.
 *
 * It is a separate store from the homepage sculpture on purpose. "Sculpture
 * motion" belongs to the Studio section, which only mounts on `/`; pausing one
 * must never silently pause the other, and the menu label has to name the
 * object it controls.
 */

type Listener = () => void;

const listeners = new Set<Listener>();
let paused = false;
let mounted = 0;

function emit() {
  for (const listener of listeners) listener();
}

export function subscribeOrbitMotion(listener: Listener): () => void {
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
  };
}

export function getOrbitMotionPaused(): boolean {
  return paused;
}

export function getOrbitMotionAvailable(): boolean {
  return mounted > 0;
}

export function setOrbitMotionPaused(next: boolean) {
  if (paused === next) return;
  paused = next;
  emit();
}

export function toggleOrbitMotion() {
  setOrbitMotionPaused(!paused);
}

/** Called by the mounted hero so the menu only offers the control on pages
 *  where the orbital sculpture actually exists. */
export function registerOrbitMotion(): () => void {
  mounted += 1;
  emit();
  return () => {
    mounted = Math.max(0, mounted - 1);
    emit();
  };
}
