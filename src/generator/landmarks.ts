/**
 * Landmarks that give the town its character: the railway with its station,
 * the market square with the church, the harbour with cranes and the
 * stadium at the edge of town.
 */
import { districtAt } from "./districts";
import type { Point } from "./geometry";
import { Lot } from "./lots";
import type { River } from "./river";
import type { Rng } from "./rng";
import type { RoadNode } from "./roads";
import { PathMeasure, PointIndex, samplePolyline } from "./spatial";
import type { Urbanity } from "./urban";

/** A plain rotated rectangle (platform, station, harbour basin, pier). */
export class Area extends Lot {
  constructor(x: number, y: number, w: number, h: number, a: number) {
    super(x, y, w, h, a, 1);
  }
}

// ---------------------------------------------------------------- railway

export interface Railway {
  points: Point[];
  measure: PathMeasure;
  /** Sampled track points, for distance checks. */
  index: PointIndex;
  station: { building: Area; platform: Area; s: number } | null;
}

/** Track half-width plus a little ballast, for clearance checks. */
export const RAIL_HALF = 5;

/**
 * A railway line across the whole map, roughly at right angles to the river
 * so it crosses it once on a bridge, off-centre so it runs past the card.
 */
export function buildRailway(width: number, height: number, river: River, rng: Rng): Railway {
  const horizontal = river.isVertical;
  const span = horizontal ? width : height;
  const across = horizontal ? height : width;
  const side = rng() < 0.5 ? -1 : 1;
  const base = across * (0.5 + side * (0.13 + rng() * 0.08));
  const amp = 25 + rng() * 45;
  const period = span * (0.6 + rng() * 0.6);
  const phase = rng() * Math.PI * 2;

  const points: Point[] = [];
  for (let s = -80; s <= span + 80; s += 12) {
    const o = base + amp * Math.sin((s / period) * Math.PI * 2 + phase);
    points.push(horizontal ? { x: s, y: o } : { x: o, y: s });
  }

  const measure = new PathMeasure(points);
  const index = new PointIndex(40);
  for (const p of samplePolyline(points, 6)) index.add(p);

  return { points, measure, index, station: placeStation(width, height, river, measure, rng) };
}

function placeStation(
  width: number,
  height: number,
  river: River,
  measure: PathMeasure,
  rng: Rng,
): Railway["station"] {
  // The track point closest to the centre, then try spots on either side.
  let best = 0;
  let bestD = Infinity;
  for (let s = 0; s < measure.total; s += 12) {
    const p = measure.at(s);
    const d = Math.hypot(p.x - width / 2, p.y - height / 2);
    if (d < bestD) {
      bestD = d;
      best = s;
    }
  }
  const side = rng() < 0.5 ? -1 : 1;
  for (const off of [220, -220, 320, -320, 140, -140, 420, -420]) {
    const s = best + off;
    if (s < 100 || s > measure.total - 100) continue;
    const p = measure.at(s);
    const nx = -Math.sin(p.angle) * side;
    const ny = Math.cos(p.angle) * side;
    if (river.isNear(p.x, p.y, 70)) continue;
    return {
      s,
      platform: new Area(p.x + nx * 9, p.y + ny * 9, 74, 5, p.angle),
      building: new Area(p.x + nx * 22, p.y + ny * 22, 40, 16, p.angle),
    };
  }
  return null;
}

// ---------------------------------------------------------- market square

export interface Plaza {
  x: number;
  y: number;
  r: number;
  /** The church in the middle: nave, transept and tower. */
  church: { nave: Area; transept: Area; tower: Area };
}

/**
 * The market square sits on an old-town junction near the centre, clear of
 * the river and the railway. Without old town, the central junction is used.
 */
export function placePlaza(
  nodes: RoadNode[],
  width: number,
  height: number,
  river: River,
  railway: Railway,
  salt: number,
  rng: Rng,
): Plaza | null {
  const r = 40;
  let best: RoadNode | null = null;
  let bestScore = Infinity;
  for (const n of nodes) {
    if (n.x < 0 || n.y < 0 || n.x > width || n.y > height) continue;
    if (river.isNear(n.x, n.y, r + 40)) continue;
    if (railway.index.anyWithin(n.x, n.y, r + 60)) continue;
    const d = Math.hypot(n.x - width / 2, n.y - height / 2);
    const score = d + (districtAt(n.x, n.y, salt) === "oldtown" ? 0 : 450);
    if (score < bestScore) {
      bestScore = score;
      best = n;
    }
  }
  if (!best) return null;

  const a = (rng() < 0.5 ? 0 : Math.PI / 2) + (rng() - 0.5) * 0.3;
  const c = Math.cos(a);
  const s = Math.sin(a);
  const centre = best;
  const at = (along: number) => ({ x: centre.x + c * along, y: centre.y + s * along });
  const nave = at(2);
  const transept = at(6);
  const tower = at(-15);
  return {
    x: best.x,
    y: best.y,
    r,
    church: {
      nave: new Area(nave.x, nave.y, 30, 11, a),
      transept: new Area(transept.x, transept.y, 9, 24, a),
      tower: new Area(tower.x, tower.y, 9, 9, a),
    },
  };
}

// ---------------------------------------------------------------- harbour

export interface Harbor {
  basin: Area;
  piers: Area[];
  cranes: Array<{ x: number; y: number; angle: number }>;
  /** Boats moored in the basin. */
  boats: Array<{ x: number; y: number; angle: number }>;
}

/**
 * A harbour basin cut into the bank of an industrial stretch of the river,
 * where no street, track or square is in the way. Not every town has one.
 */
export function placeHarbor(
  river: River,
  roads: PointIndex,
  railway: Railway,
  plaza: Plaza | null,
  width: number,
  height: number,
  salt: number,
  rng: Rng,
): Harbor | null {
  const n = river.points.length;
  const start = Math.floor(rng() * n);
  const L = 84;
  const W = 46;
  for (let k = 0; k < n; k += 2) {
    const i = (start + k) % n;
    // points, normals and widths run in step along the river.
    const p = river.points[i]!;
    const normal = river.normals[i]!;
    const riverWidth = river.widths[i]!;
    if (p.x < 60 || p.y < 60 || p.x > width - 60 || p.y > height - 60) continue;
    if (
      river.island &&
      Math.hypot(p.x - river.island.x, p.y - river.island.y) < river.island.rx + 80
    )
      continue;
    for (const side of [1, -1] as const) {
      const nx = normal.x * side;
      const ny = normal.y * side;
      const bank = riverWidth / 2 - 2;
      const cx = p.x + nx * (bank + L / 2);
      const cy = p.y + ny * (bank + L / 2);
      if (districtAt(cx, cy, salt) !== "industrial") continue;
      const angle = Math.atan2(ny, nx);
      const basin = new Area(cx, cy, L, W, angle);
      if (basin.overlapsRoad(roads, 10)) continue;
      if (railway.index.someWithin(cx, cy, basin.radius + 20, (q) => basin.contains(q.x, q.y, 14)))
        continue;
      if (plaza && Math.hypot(cx - plaza.x, cy - plaza.y) < plaza.r + basin.radius + 30) continue;
      // The far end must stay clear of the water (no cut through a meander).
      if (river.isNear(cx + nx * (L / 2), cy + ny * (L / 2), 12)) continue;
      return buildHarbor(basin, nx, ny, rng);
    }
  }
  return null;
}

function buildHarbor(basin: Area, nx: number, ny: number, rng: Rng): Harbor {
  const L = basin.w;
  const W = basin.h;
  // Unit vector along the basin side (across the river direction).
  const tx = -ny;
  const ty = nx;
  const at = (along: number, side: number) => ({
    x: basin.x + nx * along + tx * side,
    y: basin.y + ny * along + ty * side,
  });

  const piers: Area[] = [];
  for (const f of [-0.15, 0.2]) {
    const p = at(f * L, -W / 2 + W * 0.2);
    piers.push(new Area(p.x, p.y, 4, W * 0.4, basin.a));
  }
  const cranes: Harbor["cranes"] = [];
  for (const f of [-0.25, 0.05, 0.32]) {
    const p = at(f * L, W / 2 + 6);
    // Booms reach out over the water.
    cranes.push({ x: p.x, y: p.y, angle: Math.atan2(-ty, -tx) + (rng() - 0.5) * 0.5 });
  }
  const boats: Harbor["boats"] = [];
  const boat = at(0.36 * L, -W * 0.18);
  boats.push({ ...boat, angle: basin.a });
  if (rng() < 0.6) {
    const b2 = at(-0.38 * L, W * 0.12);
    boats.push({ ...b2, angle: basin.a });
  }
  return { basin, piers, cranes, boats };
}

// ---------------------------------------------------------------- stadium

export interface Stadium {
  x: number;
  y: number;
  rx: number;
  ry: number;
  a: number;
  /** Footprint rectangle, for clearance checks. */
  area: Area;
}

/** A stadium in the looser built-up ring at the edge of town. */
export function placeStadium(
  width: number,
  height: number,
  gridSize: number,
  roads: PointIndex,
  river: River,
  railway: Railway,
  harbor: Harbor | null,
  plaza: Plaza | null,
  urbanity: Urbanity,
  rng: Rng,
): Stadium | null {
  const rx = 46;
  const ry = 31;
  const candidates: Array<{ x: number; y: number; score: number }> = [];
  for (let y = gridSize / 2; y < height; y += gridSize / 3) {
    for (let x = gridSize / 2; x < width; x += gridSize / 3) {
      const u = urbanity(x, y);
      if (u < 0.15 || u > 0.7) continue;
      candidates.push({ x, y, score: Math.abs(u - 0.45) + rng() * 0.15 });
    }
  }
  candidates.sort((p, q) => p.score - q.score);

  for (const c of candidates) {
    for (const a of [0, Math.PI / 2]) {
      const area = new Area(c.x, c.y, rx * 2 + 8, ry * 2 + 8, a);
      if (area.overlapsRoad(roads, 6)) continue;
      if (river.isNear(c.x, c.y, area.radius + 6)) continue;
      if (railway.index.anyWithin(c.x, c.y, area.radius + 12)) continue;
      if (
        harbor &&
        Math.hypot(c.x - harbor.basin.x, c.y - harbor.basin.y) <
          area.radius + harbor.basin.radius + 10
      )
        continue;
      if (plaza && Math.hypot(c.x - plaza.x, c.y - plaza.y) < area.radius + plaza.r + 60) continue;
      return { x: c.x, y: c.y, rx, ry, a, area };
    }
  }
  return null;
}
