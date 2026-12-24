export interface Point {
  x: number;
  y: number;
}

export interface Bounds {
  minX: number;
  maxX: number;
  minY: number;
  maxY: number;
}

export function clamp(v: number, a: number, b: number): number {
  return Math.max(a, Math.min(b, v));
}

export function dist(ax: number, ay: number, bx: number, by: number): number {
  const dx = ax - bx;
  const dy = ay - by;
  return Math.sqrt(dx * dx + dy * dy);
}

/** Axis-aligned bounds of a rectangle centred on (x, y) and rotated by a. */
export function rotatedRectBounds(
  x: number,
  y: number,
  w: number,
  h: number,
  a: number,
): Bounds {
  const c = Math.cos(a);
  const s = Math.sin(a);
  const xs: number[] = [];
  const ys: number[] = [];
  const corners: Array<[number, number]> = [
    [-w / 2, -h / 2],
    [w / 2, -h / 2],
    [w / 2, h / 2],
    [-w / 2, h / 2],
  ];
  for (const [px, py] of corners) {
    xs.push(x + px * c - py * s);
    ys.push(y + px * s + py * c);
  }
  return {
    minX: Math.min(...xs),
    maxX: Math.max(...xs),
    minY: Math.min(...ys),
    maxY: Math.max(...ys),
  };
}

export function boundsOverlap(a: Bounds, b: Bounds, buffer: number): boolean {
  return !(
    a.maxX + buffer < b.minX ||
    b.maxX + buffer < a.minX ||
    a.maxY + buffer < b.minY ||
    b.maxY + buffer < a.minY
  );
}
