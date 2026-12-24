/**
 * Typed DOM lookups. They check the element type at runtime instead of
 * asserting it, so a renamed id or a changed tag fails loudly at start-up.
 */

type ElementType<T extends Element> = abstract new (...args: never[]) => T;

/** The element matching `selector` (in `root`), which must exist and be a `type`. */
export function requireElement<T extends Element>(
  selector: string,
  type: ElementType<T>,
  root: ParentNode = document,
): T {
  const el = root.querySelector(selector);
  if (!(el instanceof type)) throw new Error(`Missing element: ${selector}`);
  return el;
}

/** The element matching `selector` if it exists and is a `type`, else null. */
export function findElement<T extends Element>(
  selector: string,
  type: ElementType<T>,
  root: ParentNode = document,
): T | null {
  const el = root.querySelector(selector);
  return el instanceof type ? el : null;
}

/** The 2D context of a canvas; throws if the browser cannot provide one. */
export function context2d(
  canvas: HTMLCanvasElement,
  options?: CanvasRenderingContext2DSettings,
): CanvasRenderingContext2D {
  const ctx = canvas.getContext("2d", options);
  if (!ctx) throw new Error("Canvas 2D is not available");
  return ctx;
}

/** The nearest element (from an event target upwards) matching `selector`. */
export function closestFrom(target: EventTarget | null, selector: string): HTMLElement | null {
  if (!(target instanceof Element)) return null;
  const el = target.closest(selector);
  return el instanceof HTMLElement ? el : null;
}
