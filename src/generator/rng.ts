/** A source of uniformly distributed numbers in [0, 1). */
export type Rng = () => number;

/**
 * Small, fast seedable PRNG (mulberry32). The same seed always yields the
 * same sequence, which keeps map generation reproducible in tests.
 */
export function mulberry32(seed: number): Rng {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/** A fresh random 32-bit seed for a new, unpredictable map. */
export function randomSeed(): number {
  return Math.floor(Math.random() * 0x100000000) >>> 0;
}

/** Deterministic hash of a number into [0, 1). */
export function prand(seed: number): number {
  const x = Math.sin(seed) * 10000;
  return x - Math.floor(x);
}

/** Hash of a grid coordinate, salted per map. */
export function cellSeed(gx: number, gy: number, salt: number): number {
  return ((gx * 73856093) ^ (gy * 19349663) ^ salt) >>> 0;
}

/** Smoothly interpolated value noise in [0, 1). */
export function smoothNoise(x: number, y: number, salt: number): number {
  const xi = Math.floor(x);
  const yi = Math.floor(y);
  const xf = x - xi;
  const yf = y - yi;

  const n00 = prand((xi * 73856093) ^ (yi * 19349663) ^ salt);
  const n10 = prand(((xi + 1) * 73856093) ^ (yi * 19349663) ^ salt);
  const n01 = prand((xi * 73856093) ^ ((yi + 1) * 19349663) ^ salt);
  const n11 = prand(((xi + 1) * 73856093) ^ ((yi + 1) * 19349663) ^ salt);

  const u = xf * xf * (3 - 2 * xf);
  const v = yf * yf * (3 - 2 * yf);

  const nx0 = n00 * (1 - u) + n10 * u;
  const nx1 = n01 * (1 - u) + n11 * u;
  return nx0 * (1 - v) + nx1 * v;
}
