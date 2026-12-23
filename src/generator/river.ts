import { CFG } from "./config";
import { clamp, dist, type Point } from "./geometry";
import type { Rng } from "./rng";

/** A meandering river crossing the whole map, horizontally or vertically. */
export class River {
  points: Point[] = [];
  width = CFG.riverWidth;
  isVertical: boolean;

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
  }

  distanceTo(px: number, py: number): number {
    let min = Infinity;
    for (const p of this.points) {
      const d = dist(px, py, p.x, p.y);
      if (d < min) min = d;
    }
    return min;
  }

  isNear(px: number, py: number, buffer: number): boolean {
    return this.distanceTo(px, py) < buffer;
  }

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
    const threshold = this.width / 2 + clearance;

    for (let i = 0; i <= samples; i++) {
      const t = i / samples;
      if (this.distanceTo(x1 + t * dx, y1 + t * dy) < threshold) return true;
    }
    return false;
  }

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
}
