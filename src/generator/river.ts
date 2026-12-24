import { CFG } from "./config";
import { clamp, type Point } from "./geometry";
import { smoothNoise, type Rng } from "./rng";
import { PathMeasure, PointIndex } from "./spatial";

/** An island in a widened stretch of the river. */
export interface Island {
  x: number;
  y: number;
  /** Half-length along the river and half-width across it. */
  rx: number;
  ry: number;
  angle: number;
}

interface RiverPoint extends Point {
  i: number;
}

/**
 * A meandering river crossing the whole map, horizontally or vertically. Its
 * width varies along the course; distances are measured from the bank.
 */
export class River {
  points: Point[] = [];
  /** Full width at each point. */
  widths: number[] = [];
  /** Unit normal at each point (pointing to the "left" bank). */
  normals: Point[] = [];
  /** True where a quay wall lines the banks (built-up districts). */
  quay: boolean[] = [];
  /** Base width; the actual width varies around it. */
  width = CFG.riverWidth;
  isVertical: boolean;
  island: Island | null = null;
  measure: PathMeasure;
  private readonly index = new PointIndex<RiverPoint>(40);
  private readonly maxHalf: number = 0;

  constructor(mapWidth: number, mapHeight: number, rng: Rng) {
    this.isVertical = rng() > 0.5;

    const step = 15;
    const maxMeander = 46;

    let x = this.isVertical ? mapWidth * (0.3 + rng() * 0.4) : -50;
    let y = this.isVertical ? -50 : mapHeight * (0.3 + rng() * 0.4);
    let meander = 0;

    if (this.isVertical) {
      while (y < mapHeight + 100) {
        this.points.push({ x, y });
        meander = clamp(meander + (rng() - 0.5) * 15, -maxMeander, maxMeander);
        x = clamp(x + meander * 0.12, 60, mapWidth - 60);
        y += step;
      }
    } else {
      while (x < mapWidth + 100) {
        this.points.push({ x, y });
        meander = clamp(meander + (rng() - 0.5) * 15, -maxMeander, maxMeander);
        y = clamp(y + meander * 0.12, 60, mapHeight - 60);
        x += step;
      }
    }

    // Width: slow noise along the course, 0.75x to 1.35x of the base width.
    const salt = Math.floor(rng() * 100000);
    this.widths = this.points.map(
      (_, i) => this.width * (0.75 + 0.6 * smoothNoise(i / 14, 3.5, salt)),
    );

    // Sometimes an island: the river swells around it.
    const n = this.points.length;
    if (rng() < 0.65 && n > 40) {
      const ci = Math.floor(n * (0.3 + rng() * 0.4));
      const half = 6 + Math.floor(rng() * 4);
      const extra = 30 + rng() * 14;
      for (let i = ci - half - 4; i <= ci + half + 4; i++) {
        if (i < 0 || i >= n) continue;
        const u = Math.min(1, Math.max(0, 1 - Math.abs(i - ci) / (half + 4)));
        this.widths[i]! += extra * Math.sin((u * Math.PI) / 2);
      }
      // n > 40 and ci lies in the middle 40 %, so ci ± 1 are valid.
      const a = this.points[ci - 1]!;
      const b = this.points[ci + 1]!;
      const c = this.points[ci]!;
      this.island = {
        x: c.x,
        y: c.y,
        rx: half * step * 0.62,
        ry: (this.widths[ci]! - this.width) * 0.33,
        angle: Math.atan2(b.y - a.y, b.x - a.x),
      };
    }

    for (let i = 0; i < n; i++) {
      const a = this.points[Math.max(0, i - 1)]!;
      const b = this.points[Math.min(n - 1, i + 1)]!;
      const len = Math.hypot(b.x - a.x, b.y - a.y) || 1;
      this.normals.push({ x: -(b.y - a.y) / len, y: (b.x - a.x) / len });
      this.index.add({ ...this.points[i]!, i });
      this.maxHalf = Math.max(this.maxHalf, this.widths[i]! / 2);
    }
    this.quay = this.points.map(() => false);
    this.measure = new PathMeasure(this.points);
  }

  /** Distance from (px, py) to the nearest bank; negative inside the water. */
  edgeDistance(px: number, py: number): number {
    let min = Infinity;
    for (const [i, p] of this.points.entries()) {
      const d = Math.hypot(px - p.x, py - p.y) - this.widths[i]! / 2;
      if (d < min) min = d;
    }
    return min;
  }

  /** True if (px, py) is closer than `clearance` to the water. */
  isNear(px: number, py: number, clearance: number): boolean {
    const r = clearance + this.maxHalf;
    return this.index.someWithin(
      px,
      py,
      r,
      (p) => Math.hypot(px - p.x, py - p.y) - this.widths[p.i]! / 2 < clearance,
    );
  }

  /** True if the segment passes closer than `clearance` to the water. */
  doesLineCross(
    x1: number,
    y1: number,
    x2: number,
    y2: number,
    clearance = CFG.riverRoadClearance,
  ): boolean {
    const dx = x2 - x1;
    const dy = y2 - y1;
    const len = Math.sqrt(dx * dx + dy * dy);
    if (len === 0) return false;

    const samples = Math.max(6, Math.floor(len / 12));
    for (let i = 0; i <= samples; i++) {
      const t = i / samples;
      if (this.isNear(x1 + t * dx, y1 + t * dy, clearance)) return true;
    }
    return false;
  }

  /** True if most of the segment runs close along the water. */
  isLineParallel(
    x1: number,
    y1: number,
    x2: number,
    y2: number,
    buffer = CFG.riverParallelBuffer,
  ): boolean {
    const dx = x2 - x1;
    const dy = y2 - y1;
    const len = Math.sqrt(dx * dx + dy * dy);
    if (len === 0) return false;

    let near = 0;
    const samples = Math.max(6, Math.floor(len / 16));
    for (let i = 0; i <= samples; i++) {
      const t = i / samples;
      if (this.isNear(x1 + t * dx, y1 + t * dy, buffer)) near++;
    }
    return near / (samples + 1) > 0.5;
  }

  /** One bank as a polyline: side 1 = along the normal, -1 = opposite. */
  bank(side: 1 | -1, offset = 0): Point[] {
    return this.points.map((p, i) => {
      const n = this.normals[i]!;
      const d = (this.widths[i]! / 2 + offset) * side;
      return { x: p.x + n.x * d, y: p.y + n.y * d };
    });
  }

  /** A line inside the water, `share` of the half-width off the centre. */
  lane(share: number): Point[] {
    return this.points.map((p, i) => {
      const n = this.normals[i]!;
      const d = (this.widths[i]! / 2) * share;
      return { x: p.x + n.x * d, y: p.y + n.y * d };
    });
  }

  /** True if (px, py) lies on the island. */
  onIsland(px: number, py: number, margin = 0): boolean {
    const is = this.island;
    if (!is) return false;
    const c = Math.cos(-is.angle);
    const s = Math.sin(-is.angle);
    const lx = (px - is.x) * c - (py - is.y) * s;
    const ly = (px - is.x) * s + (py - is.y) * c;
    const rx = is.rx - margin;
    const ry = is.ry - margin;
    return rx > 0 && ry > 0 && (lx / rx) ** 2 + (ly / ry) ** 2 <= 1;
  }
}
