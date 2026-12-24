import { dist, type Bounds, type Point } from "./geometry";
import type { Road } from "./roads";
import type { Rng } from "./rng";

export interface MarkerPlacementOptions {
  roads: Road[];
  /** How many markers to place. */
  count: number;
  /** World-space area that is visible at the start. */
  viewport: Bounds;
  /** How far outside the viewport a marker may still sit. */
  padding: number;
  /** Minimum distance between markers (and to the anchors). */
  minDistance: number;
  /** Points markers must keep minDistance from, e.g. the main card. */
  anchors: Point[];
  /** True for points covered by UI, such as the card or the legend. */
  isExcluded: (x: number, y: number) => boolean;
  rng: Rng;
  maxAttempts?: number;
}

/**
 * When a marker finds no spot, it tries again with a smaller minimum
 * distance, so a small screen still shows every link.
 */
const DISTANCE_STEPS = [1, 0.75, 0.5, 0.35];

/**
 * Picks marker positions near roads in the initial viewport. Returns one
 * entry per marker; null when no valid spot was found in time.
 */
export function placeMarkerPositions(opts: MarkerPlacementOptions): Array<Point | null> {
  const { roads, viewport, padding, rng } = opts;
  const maxAttempts = opts.maxAttempts ?? 120;
  const placed: Point[] = [...opts.anchors];
  const result: Array<Point | null> = [];
  const roadMargin = 200;

  for (let i = 0; i < opts.count; i++) {
    let found: Point | null = null;

    for (const step of DISTANCE_STEPS) {
      if (found) break;
      const minDistance = opts.minDistance * step;
      for (let attempt = 0; attempt < maxAttempts && !found; attempt++) {
        const r = roads[Math.floor(rng() * roads.length)];
        if (!r?.path.length) continue;

        const p = r.path[Math.floor(rng() * r.path.length)];
        if (
          !p ||
          p.x < viewport.minX - roadMargin ||
          p.x > viewport.maxX + roadMargin ||
          p.y < viewport.minY - roadMargin ||
          p.y > viewport.maxY + roadMargin
        ) {
          continue;
        }

        const offset = 110 + rng() * 80;
        const ang = rng() * Math.PI * 2;
        const x = p.x + Math.cos(ang) * offset;
        const y = p.y + Math.sin(ang) * offset;

        if (
          x < viewport.minX - padding ||
          x > viewport.maxX + padding ||
          y < viewport.minY - padding ||
          y > viewport.maxY + padding
        ) {
          continue;
        }
        if (opts.isExcluded(x, y)) continue;
        if (placed.some((m) => dist(m.x, m.y, x, y) < minDistance)) continue;

        found = { x, y };
      }
    }

    if (found) placed.push(found);
    result.push(found);
  }

  return result;
}
