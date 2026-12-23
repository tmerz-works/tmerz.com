import { CFG } from "./config";
import type { Point } from "./geometry";
import { prand, smoothNoise, type Rng } from "./rng";

export type RoadType = "major" | "minor";

/** A road network node: a grid point displaced by noise. */
export class RoadNode {
  gridX: number;
  gridY: number;
  x: number;
  y: number;

  constructor(gridX: number, gridY: number, salt: number) {
    this.gridX = gridX;
    this.gridY = gridY;

    const n1 = smoothNoise(gridX * 0.5, gridY * 0.5, salt);
    const n2 = smoothNoise(gridX * 0.5 + 100, gridY * 0.5 + 100, salt);

    this.x = gridX * CFG.gridSize + (n1 - 0.5) * 100;
    this.y = gridY * CFG.gridSize + (n2 - 0.5) * 100;
  }
}

/** A moving light on a road (traffic). t is the position along the path. */
export interface TrafficDot {
  t: number;
  v: number;
  r: number;
}

export class Road {
  a: RoadNode;
  b: RoadNode;
  type: RoadType;
  /** True for a major road that crosses the river on a bridge. */
  isBridge = false;
  path: Point[] = [];
  dots: TrafficDot[] = [];

  constructor(
    a: RoadNode,
    b: RoadNode,
    type: RoadType,
    salt: number,
    rng: Rng,
    curveFactor = 0.38,
  ) {
    this.a = a;
    this.b = b;
    this.type = type;
    this.makePath(salt, curveFactor);
    this.makeDots(rng);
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

  private makeDots(rng: Rng) {
    const major = this.type === "major";
    const count = major ? Math.floor(rng() * 3) + 3 : Math.floor(rng() * 2) + 1;
    for (let i = 0; i < count; i++) {
      this.dots.push({
        t: rng(),
        v: (rng() * 0.0008 + 0.0003) * (major ? 1.25 : 1),
        r: rng() * 1.5 + 0.8,
      });
    }
  }

  /** Advances the traffic; frames = elapsed time in 60 fps frames. */
  step(frames = 1) {
    for (const dot of this.dots) {
      dot.t += dot.v * frames;
      if (dot.t > 1) dot.t -= Math.floor(dot.t);
    }
  }

  pointAt(t: number): Point {
    const idx = t * (this.path.length - 1);
    const a = Math.floor(idx);
    const b = Math.min(this.path.length - 1, Math.ceil(idx));
    const u = idx - a;
    const p1 = this.path[a];
    const p2 = this.path[b];
    return { x: p1.x + (p2.x - p1.x) * u, y: p1.y + (p2.y - p1.y) * u };
  }
}
