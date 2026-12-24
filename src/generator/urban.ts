import { CFG } from "./config";
import { clamp } from "./geometry";
import { smoothNoise } from "./rng";

/**
 * How built-up a spot is, from 1 (city centre) to 0 (open country). Falls off
 * with the distance from the map centre, roughened by noise so the edge of
 * town is ragged. The initial view (the middle half of the map) stays urban.
 */
export type Urbanity = (x: number, y: number) => number;

export function makeUrbanity(width: number, height: number, salt: number): Urbanity {
  const cx = width / 2;
  const cy = height / 2;
  return (x, y) => {
    const r = Math.hypot((x - cx) / (width / 2), (y - cy) / (height / 2));
    const n = smoothNoise(
      x / (CFG.gridSize * 3) + 11,
      y / (CFG.gridSize * 3) + 7,
      salt ^ 0x27d4eb2d,
    );
    return clamp(1.45 - r * 1.15 + (n - 0.5) * 0.5, 0, 1);
  };
}

/** Smooth 0..1 ramp between e0 and e1. */
export function smoothstep(e0: number, e1: number, v: number): number {
  const t = clamp((v - e0) / (e1 - e0), 0, 1);
  return t * t * (3 - 2 * t);
}
