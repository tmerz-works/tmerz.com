/** Camera over the city map: position (screen offset) and zoom. */

export const MIN_ZOOM = 0.5;
export const MAX_ZOOM = 3;
const FLY_DURATION = 1500;

export const camera = { x: 0, y: 0, zoom: 1 };

/** World (map) size in CSS pixels. */
export const world = { width: 0, height: 0 };

let flight: {
  start: number;
  from: typeof camera;
  to: typeof camera;
} | null = null;

/** Keeps the camera inside the map. */
export function applyBounds() {
  const scaledWidth = world.width * camera.zoom;
  const scaledHeight = world.height * camera.zoom;
  camera.x = Math.max(-(scaledWidth - window.innerWidth), Math.min(0, camera.x));
  camera.y = Math.max(-(scaledHeight - window.innerHeight), Math.min(0, camera.y));
}

/** Centres the camera on the map at zoom 1. */
export function centerCamera() {
  camera.zoom = 1;
  camera.x = -(world.width - window.innerWidth) / 2;
  camera.y = -(world.height - window.innerHeight) / 2;
}

export function worldToScreen(x: number, y: number) {
  return { x: x * camera.zoom + camera.x, y: y * camera.zoom + camera.y };
}

/** Zooms by factor, keeping the screen point (sx, sy) fixed. */
export function zoomAt(sx: number, sy: number, factor: number) {
  stopFlight();
  const worldX = (sx - camera.x) / camera.zoom;
  const worldY = (sy - camera.y) / camera.zoom;
  const zoom = Math.max(MIN_ZOOM, Math.min(MAX_ZOOM, camera.zoom * factor));
  camera.x = sx - worldX * zoom;
  camera.y = sy - worldY * zoom;
  camera.zoom = zoom;
  applyBounds();
}

export function panTo(x: number, y: number) {
  stopFlight();
  camera.x = x;
  camera.y = y;
  applyBounds();
}

/**
 * Starts an eased camera move that frames all given world points. With
 * instant, the camera jumps there (for reduced motion).
 */
export function flyToFit(
  points: Array<{ x: number; y: number }>,
  instant = false,
) {
  if (!points.length) return;
  let minX = Infinity;
  let maxX = -Infinity;
  let minY = Infinity;
  let maxY = -Infinity;
  for (const p of points) {
    minX = Math.min(minX, p.x);
    maxX = Math.max(maxX, p.x);
    minY = Math.min(minY, p.y);
    maxY = Math.max(maxY, p.y);
  }

  const padding = 1.2;
  const zoom = Math.min(
    window.innerWidth / ((maxX - minX) * padding),
    window.innerHeight / ((maxY - minY) * padding),
    MAX_ZOOM,
  );

  const to = {
    x: window.innerWidth / 2 - ((minX + maxX) / 2) * zoom,
    y: window.innerHeight / 2 - ((minY + maxY) / 2) * zoom,
    zoom,
  };

  if (instant) {
    flight = null;
    Object.assign(camera, to);
    applyBounds();
    return;
  }
  flight = { start: performance.now(), from: { ...camera }, to };
}

export function stopFlight() {
  flight = null;
}

export function isFlying() {
  return flight !== null;
}

/** Advances a running camera move. */
export function updateFlight(now: number) {
  if (!flight) return;
  const t = Math.min(1, (now - flight.start) / FLY_DURATION);
  const p = 1 - (1 - t) * (1 - t); // ease out quad
  camera.x = flight.from.x + (flight.to.x - flight.from.x) * p;
  camera.y = flight.from.y + (flight.to.y - flight.from.y) * p;
  camera.zoom = flight.from.zoom + (flight.to.zoom - flight.from.zoom) * p;
  applyBounds();
  if (t >= 1) flight = null;
}
