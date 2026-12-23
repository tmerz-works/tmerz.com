/** Tracks the user's "reduce motion" setting, including live changes. */
const query = window.matchMedia("(prefers-reduced-motion: reduce)");
let reduced = query.matches;
const listeners: Array<(reduced: boolean) => void> = [];

query.addEventListener("change", (e) => {
  reduced = e.matches;
  listeners.forEach((fn) => fn(reduced));
});

export function prefersReducedMotion() {
  return reduced;
}

export function onReducedMotionChange(fn: (reduced: boolean) => void) {
  listeners.push(fn);
}
