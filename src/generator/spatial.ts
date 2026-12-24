import type { Point } from "./geometry";

/**
 * Buckets points into a coarse grid so "is anything within r of (x, y)?"
 * only looks at nearby cells instead of every point on the map.
 */
export class PointIndex<T extends Point = Point> {
  private readonly cells = new Map<number, T[]>();

  private readonly cell: number;

  constructor(cell = 48) {
    this.cell = cell;
  }

  private key(cx: number, cy: number) {
    // Two 16-bit halves; maps stay far below ±32k cells.
    return ((cx + 32768) << 16) | (cy + 32768);
  }

  add(p: T) {
    const k = this.key(Math.floor(p.x / this.cell), Math.floor(p.y / this.cell));
    let list = this.cells.get(k);
    if (!list) this.cells.set(k, (list = []));
    list.push(p);
  }

  /** Calls fn for every point in the cells overlapping the circle; stops when fn returns true. */
  private visit(x: number, y: number, r: number, fn: (p: T) => boolean | void): boolean {
    const x0 = Math.floor((x - r) / this.cell);
    const x1 = Math.floor((x + r) / this.cell);
    const y0 = Math.floor((y - r) / this.cell);
    const y1 = Math.floor((y + r) / this.cell);
    for (let cx = x0; cx <= x1; cx++) {
      for (let cy = y0; cy <= y1; cy++) {
        const list = this.cells.get(this.key(cx, cy));
        if (!list) continue;
        for (const p of list) if (fn(p)) return true;
      }
    }
    return false;
  }

  /** True if a point lies closer than r to (x, y). */
  anyWithin(x: number, y: number, r: number): boolean {
    const r2 = r * r;
    return this.visit(x, y, r, (p) => (p.x - x) ** 2 + (p.y - y) ** 2 < r2);
  }

  /** True if pred holds for a point closer than r to (x, y). */
  someWithin(x: number, y: number, r: number, pred: (p: T) => boolean): boolean {
    const r2 = r * r;
    return this.visit(x, y, r, (p) => (p.x - x) ** 2 + (p.y - y) ** 2 < r2 && pred(p));
  }
}

/** Points every `step` px along a polyline, including both ends. */
export function samplePolyline(points: Point[], step: number): Point[] {
  const out: Point[] = [];
  for (let i = 0; i < points.length - 1; i++) {
    const a = points[i]!;
    const b = points[i + 1]!;
    const n = Math.max(1, Math.ceil(Math.hypot(b.x - a.x, b.y - a.y) / step));
    for (let k = 0; k < n; k++) {
      const t = k / n;
      out.push({ x: a.x + (b.x - a.x) * t, y: a.y + (b.y - a.y) * t });
    }
  }
  const last = points[points.length - 1];
  if (last) out.push({ ...last });
  return out;
}

/** Distance from a point to the segment a–b. */
export function distToSegment(px: number, py: number, a: Point, b: Point): number {
  const dx = b.x - a.x;
  const dy = b.y - a.y;
  const len2 = dx * dx + dy * dy;
  const t = len2 ? Math.max(0, Math.min(1, ((px - a.x) * dx + (py - a.y) * dy) / len2)) : 0;
  return Math.hypot(px - (a.x + t * dx), py - (a.y + t * dy));
}

/** Cumulative lengths along a polyline, for moving things at constant speed. */
export class PathMeasure {
  readonly lengths: number[] = [0];
  readonly total: number;

  readonly points: Point[];

  constructor(points: Point[]) {
    this.points = points;
    for (let i = 1; i < points.length; i++) {
      const a = points[i - 1]!;
      const b = points[i]!;
      this.lengths.push(this.lengths[i - 1]! + Math.hypot(b.x - a.x, b.y - a.y));
    }
    this.total = this.lengths[this.lengths.length - 1] ?? 0;
  }

  /** Point and heading at distance s from the start (clamped to the path; the path must not be empty). */
  at(s: number): { x: number; y: number; angle: number } {
    const pts = this.points;
    const L = this.lengths;
    const d = Math.max(0, Math.min(this.total, s));
    let lo = 0;
    let hi = L.length - 1;
    while (hi - lo > 1) {
      const mid = (lo + hi) >> 1;
      if (L[mid]! <= d) lo = mid;
      else hi = mid;
    }
    const a = pts[lo]!;
    const b = pts[hi] ?? a;
    const seg = L[hi]! - L[lo]! || 1;
    const u = (d - L[lo]!) / seg;
    return {
      x: a.x + (b.x - a.x) * u,
      y: a.y + (b.y - a.y) * u,
      angle: Math.atan2(b.y - a.y, b.x - a.x),
    };
  }
}
