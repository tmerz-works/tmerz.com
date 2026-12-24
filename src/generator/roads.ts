import { CFG } from "./config";
import { districtAt } from "./districts";
import type { Point } from "./geometry";
import { prand, smoothNoise } from "./rng";

export type RoadType = "major" | "minor";

/** A road network node: a grid point displaced by noise. */
export class RoadNode {
  gridX: number;
  gridY: number;
  x: number;
  y: number;

  constructor(gridX: number, gridY: number, x: number, y: number) {
    this.gridX = gridX;
    this.gridY = gridY;
    this.x = x;
    this.y = y;
  }

  /** The node of grid point (gridX, gridY), displaced by noise. */
  static grid(gridX: number, gridY: number, salt: number): RoadNode {
    const n1 = smoothNoise(gridX * 0.5, gridY * 0.5, salt);
    const n2 = smoothNoise(gridX * 0.5 + 100, gridY * 0.5 + 100, salt);

    let x = gridX * CFG.gridSize + (n1 - 0.5) * 100;
    let y = gridY * CFG.gridSize + (n2 - 0.5) * 100;

    // Old town: crooked lanes, so its junctions wander further off the grid.
    if (districtAt(x, y, salt) === "oldtown") {
      const h = (gridX * 92837111) ^ (gridY * 689287499) ^ salt;
      x += (prand(h) - 0.5) * 70;
      y += (prand(h + 7) - 0.5) * 70;
    }
    return new RoadNode(gridX, gridY, x, y);
  }

  /** A node at a free position, off the grid (ring road). id keeps hashes apart. */
  static at(x: number, y: number, id: number): RoadNode {
    return new RoadNode(100000 + id, 100000 - id, x, y);
  }
}

export class Road {
  a: RoadNode;
  b: RoadNode;
  type: RoadType;
  /** True for a major road that crosses the river on a bridge. */
  isBridge = false;
  /** True for a segment of the ring road around the centre. */
  isRing = false;
  path: Point[] = [];
  /** Length of the path in map pixels. */
  length = 0;

  constructor(a: RoadNode, b: RoadNode, type: RoadType, salt: number, curveFactor = 0.38) {
    this.a = a;
    this.b = b;
    this.type = type;
    this.makePath(salt, curveFactor);
    for (let i = 1; i < this.path.length; i++) {
      const p = this.path[i - 1]!;
      const q = this.path[i]!;
      this.length += Math.hypot(q.x - p.x, q.y - p.y);
    }
  }

  private makePath(salt: number, curveFactor: number) {
    if (this.type === "major") {
      this.path = [
        { x: this.a.x, y: this.a.y },
        { x: this.b.x, y: this.b.y },
      ];
      return;
    }

    const dx = this.b.x - this.a.x;
    const dy = this.b.y - this.a.y;
    const d = Math.sqrt(dx * dx + dy * dy) || 1;

    const seed =
      (this.a.gridX * 73856093) ^
      (this.a.gridY * 19349663) ^
      (this.b.gridX * 83492791) ^
      (this.b.gridY * 12345677) ^
      salt;

    const px = -dy / d;
    const py = dx / d;
    const curve = (prand(seed) - 0.5) * d * curveFactor;

    const cx = this.a.x + dx / 2 + px * curve;
    const cy = this.a.y + dy / 2 + py * curve;

    const steps = Math.max(5, Math.floor(d / 18));
    for (let i = 0; i <= steps; i++) {
      const t = i / steps;
      const mt = 1 - t;
      this.path.push({
        x: mt * mt * this.a.x + 2 * mt * t * cx + t * t * this.b.x,
        y: mt * mt * this.a.y + 2 * mt * t * cy + t * t * this.b.y,
      });
    }

    this.path[0] = { x: this.a.x, y: this.a.y };
    this.path[this.path.length - 1] = { x: this.b.x, y: this.b.y };
  }

  pointAt(t: number): Point {
    const idx = t * (this.path.length - 1);
    const a = Math.floor(idx);
    const b = Math.min(this.path.length - 1, Math.ceil(idx));
    const u = idx - a;
    const p1 = this.path[a]!;
    const p2 = this.path[b]!;
    return { x: p1.x + (p2.x - p1.x) * u, y: p1.y + (p2.y - p1.y) * u };
  }
}
