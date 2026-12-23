/**
 * Procedural city generation. Order is enforced:
 *   River -> Roads -> Buildings -> Parks
 * Pure: no DOM access, all randomness comes from the seed.
 */
import { CFG } from "./config";
import { DISTRICTS, districtAt } from "./districts";
import type { Point } from "./geometry";
import { Building, Park } from "./lots";
import { River } from "./river";
import { Road, RoadNode, type RoadType } from "./roads";
import { cellSeed, mulberry32, prand, type Rng } from "./rng";

export interface City {
  seed: number;
  width: number;
  height: number;
  river: River;
  roads: Road[];
  buildings: Building[];
  parks: Park[];
  /** Street lamps along major roads, lit at night. */
  lamps: Point[];
}

export interface CityOptions {
  width: number;
  height: number;
  seed: number;
}

export function generateCity({ width, height, seed }: CityOptions): City {
  const rng = mulberry32(seed);
  // Salt for the coordinate hashes, kept in the range the hashes were tuned for.
  const salt = Math.floor(rng() * 100000);

  const river = new River(width, height, rng);
  const roads = generateRoads(width, height, river, salt, rng);
  const buildings = generateBuildings(roads, river, salt, rng);
  const parks = generateParks(width, height, roads, river, buildings, salt, rng);
  const lamps = generateLamps(roads);

  return { seed, width, height, river, roads, buildings, parks, lamps };
}

function gridSize(width: number, height: number) {
  return {
    cols: Math.ceil(width / CFG.gridSize) + 2,
    rows: Math.ceil(height / CFG.gridSize) + 2,
  };
}

function isMajorCell(gx: number, gy: number) {
  return (
    Math.abs(gx % CFG.majorSpacing) === 0 ||
    Math.abs(gy % CFG.majorSpacing) === 0
  );
}

/**
 * Decides whether a road from a to b may exist. Minor roads never touch the
 * river; major roads may cross it as a bridge when both ends are clear of it.
 * Returns null if the road is not allowed.
 */
export function roadPermission(
  river: River,
  a: { x: number; y: number },
  b: { x: number; y: number },
  type: RoadType,
): "road" | "bridge" | null {
  if (river.isLineParallel(a.x, a.y, b.x, b.y)) return null;

  const crosses = river.doesLineCross(a.x, a.y, b.x, b.y);
  if (!crosses) return "road";
  if (type === "minor") return null;

  const nearThreshold = river.width / 2 + CFG.riverRoadClearance;
  const midNear = river.isNear((a.x + b.x) / 2, (a.y + b.y) / 2, nearThreshold);
  const aNear = river.isNear(a.x, a.y, nearThreshold);
  const bNear = river.isNear(b.x, b.y, nearThreshold);

  return midNear && !aNear && !bNear ? "bridge" : null;
}

function generateRoads(
  width: number,
  height: number,
  river: River,
  salt: number,
  rng: Rng,
): Road[] {
  const roads: Road[] = [];
  const nodes = new Map<string, RoadNode>();
  const node = (gx: number, gy: number) => {
    const k = `${gx},${gy}`;
    let n = nodes.get(k);
    if (!n) {
      n = new RoadNode(gx, gy, salt);
      nodes.set(k, n);
    }
    return n;
  };

  const add = (a: RoadNode, b: RoadNode, type: RoadType) => {
    const permission = roadPermission(river, a, b, type);
    if (!permission) return;
    const style = DISTRICTS[districtAt((a.x + b.x) / 2, (a.y + b.y) / 2, salt)];
    const road = new Road(a, b, type, salt, rng, style.curve);
    road.isBridge = permission === "bridge";
    roads.push(road);
  };

  const { cols, rows } = gridSize(width, height);

  for (let gy = -1; gy < rows; gy++) {
    for (let gx = -1; gx < cols; gx++) {
      const seed = cellSeed(gx, gy, salt);
      const n = node(gx, gy);
      const style = DISTRICTS[districtAt(n.x, n.y, salt)];
      const major = isMajorCell(gx, gy);
      const prob = major ? CFG.majorProb : style.minorProb;
      const type: RoadType = major ? "major" : "minor";

      if (prand(seed) < prob) add(n, node(gx + 1, gy), type);
      if (prand(seed + 500) < prob) add(n, node(gx, gy + 1), type);

      if (!major && prand(seed + 1000) < style.minorDiagProb) {
        const dx = prand(seed + 1500) > 0.5 ? 1 : -1;
        const dy = prand(seed + 2000) > 0.5 ? 1 : -1;
        add(n, node(gx + dx, gy + dy), "minor");
      }
    }
  }

  return roads;
}

/** A grid of windows inside a building, about half of them lit. */
function litWindows(w: number, h: number, rng: Rng): Point[] {
  const windows: Point[] = [];
  const cols = Math.max(1, Math.floor((w - 3) / 5));
  const rows = Math.max(1, Math.floor((h - 3) / 6));
  // Window centres span the building minus a 3 px margin; one column/row sits in the middle.
  const pos = (i: number, n: number, size: number) =>
    n > 1 ? -size / 2 + 3 + (i * (size - 6)) / (n - 1) : 0;
  for (let c = 0; c < cols; c++) {
    for (let r = 0; r < rows; r++) {
      if (rng() < 0.5) windows.push({ x: pos(c, cols, w), y: pos(r, rows, h) });
    }
  }
  return windows;
}

function generateBuildings(
  roads: Road[],
  river: River,
  salt: number,
  rng: Rng,
): Building[] {
  const buildings: Building[] = [];

  roads.forEach((road, roadIdx) => {
    const start = road.path[0];
    const end = road.path[road.path.length - 1];
    const angle = Math.atan2(end.y - start.y, end.x - start.x);
    const perp = angle + Math.PI / 2;
    const district = districtAt((start.x + end.x) / 2, (start.y + end.y) / 2, salt);
    const style = DISTRICTS[district];

    const count = Math.floor(road.path.length / style.buildingEvery);
    for (let i = 0; i < count; i++) {
      const idx = Math.floor((i / Math.max(1, count)) * (road.path.length - 1));
      const p = road.path[idx];

      const seed = roadIdx * 1000 + i * 100;
      const side = prand(seed) > 0.5 ? 1 : -1;
      const offset = style.buildingOffset[0] + prand(seed + 10) * style.buildingOffset[1];
      const w = style.buildingW[0] + prand(seed + 20) * style.buildingW[1];
      const h = style.buildingH[0] + prand(seed + 30) * style.buildingH[1];

      const b = new Building(
        p.x + Math.cos(perp) * offset * side,
        p.y + Math.sin(perp) * offset * side,
        w,
        h,
        angle + (prand(seed + 40) > 0.5 ? 0 : Math.PI / 2),
        0.06 + rng() * 0.08,
      );

      if (b.overlapsRoad(roads)) continue;
      if (b.overlapsRiver(river)) continue;
      if (buildings.some((other) => b.overlaps(other, 2))) continue;

      b.district = district;
      if (rng() < style.litShare) b.windows = litWindows(w, h, rng);
      buildings.push(b);
    }
  });

  return buildings;
}

function generateParks(
  width: number,
  height: number,
  roads: Road[],
  river: River,
  buildings: Building[],
  salt: number,
  rng: Rng,
): Park[] {
  const parks: Park[] = [];
  const { cols, rows } = gridSize(width, height);

  for (let gy = -1; gy < rows; gy++) {
    for (let gx = -1; gx < cols; gx++) {
      const seed = cellSeed(gx, gy, salt);
      const cx = gx * CFG.gridSize;
      const cy = gy * CFG.gridSize;

      const district = districtAt(cx, cy, salt);
      const parkCount = Math.floor(prand(seed + 3000) * 4) + 2;
      for (let p = 0; p < parkCount; p++) {
        const s = seed + 3000 + p * 500;
        if (prand(s) <= DISTRICTS[district].parkSkip) continue;

        const x = cx + prand(s + 100) * 110 - 55;
        const y = cy + prand(s + 200) * 110 - 55;
        const w = 28 + prand(s + 300) * 46;
        const h = 24 + prand(s + 400) * 46;
        const a = (Math.floor(prand(s + 500) * 4) * Math.PI) / 2;

        const park = new Park(x, y, w, h, a, 0.07 + rng() * 0.06);

        if (!(x > -w && x < width + w && y > -h && y < height + h)) continue;
        if (park.overlapsRoad(roads)) continue;
        if (park.overlapsRiver(river)) continue;
        if (park.overlapsBuildings(buildings)) continue;
        if (parks.some((other) => park.overlaps(other, 3))) continue;

        park.district = district;
        parks.push(park);
      }
    }
  }

  return parks;
}

/** Street lamps every ~70 px along major roads, alternating sides. */
function generateLamps(roads: Road[]): Point[] {
  const lamps: Point[] = [];
  const spacing = 70;
  const sideOffset = 7;

  for (const road of roads) {
    if (road.type !== "major") continue;
    const a = road.path[0];
    const b = road.path[road.path.length - 1];
    const len = Math.hypot(b.x - a.x, b.y - a.y);
    if (len < spacing) continue;
    const nx = -(b.y - a.y) / len;
    const ny = (b.x - a.x) / len;
    const count = Math.floor(len / spacing);
    for (let i = 1; i <= count; i++) {
      const t = i / (count + 1);
      const side = i % 2 === 0 ? 1 : -1;
      lamps.push({
        x: a.x + (b.x - a.x) * t + nx * sideOffset * side,
        y: a.y + (b.y - a.y) * t + ny * sideOffset * side,
      });
    }
  }
  return lamps;
}
