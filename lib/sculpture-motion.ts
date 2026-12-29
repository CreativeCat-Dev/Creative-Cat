/**
 * DEL-STUDIO-B — one sculpture motion preference, shared by the We Are Creative
 * Cat sculpture and the navigation menu.
 *
 * This deliberately mirrors `lib/project-motion.ts` and `lib/ribbon-motion.ts`: a
 * tiny external store rather than a provider, because the section owns its
 * renderer lifecycle and the menu only needs to read and toggle the same
 * boolean. The preference is scoped to the sculpture; it does not pause the
 * showreel, the ribbon or the page's smooth scrolling.
 */

type Listener = () => void;

const listeners = new Set<Listener>();
let paused = false;
let mounted = 0;

function emit() {
  for (const listener of listeners) listener();
}

export function subscribeSculptureMotion(listener: Listener): () => void {
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
  };
}

export function getSculptureMotionPaused(): boolean {
  return paused;
}

export function getSculptureMotionAvailable(): boolean {
  return mounted > 0;
}

export function setSculptureMotionPaused(next: boolean) {
  if (paused === next) return;
  paused = next;
  emit();
}

export function toggleSculptureMotion() {
  setSculptureMotionPaused(!paused);
}

/** Called by the mounted section so the menu only offers the control on pages
 *  where the sculpture actually exists. */
export function registerSculptureMotion(): () => void {
  mounted += 1;
  emit();
  return () => {
    mounted = Math.max(0, mounted - 1);
    emit();
  };
}
