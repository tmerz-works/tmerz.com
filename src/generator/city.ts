/**
 * Procedural city generation. Order is enforced:
 *   River -> Roads -> Buildings -> Parks
 * Pure: no DOM access, all randomness comes from the seed.
 */
import { CFG } from "./config";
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
  const buildings = generateBuildings(roads, river, rng);
  const parks = generateParks(width, height, roads, river, buildings, salt, rng);

  return { seed, width, height, river, roads, buildings, parks };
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
    const road = new Road(a, b, type, salt, rng);
    road.isBridge = permission === "bridge";
    roads.push(road);
  };

  const { cols, rows } = gridSize(width, height);

  for (let gy = -1; gy < rows; gy++) {
    for (let gx = -1; gx < cols; gx++) {
      const seed = cellSeed(gx, gy, salt);
      const n = node(gx, gy);
      const major = isMajorCell(gx, gy);
      const prob = major ? CFG.majorProb : CFG.minorProb;
      const type: RoadType = major ? "major" : "minor";

      if (prand(seed) < prob) add(n, node(gx + 1, gy), type);
      if (prand(seed + 500) < prob) add(n, node(gx, gy + 1), type);

      if (!major && prand(seed + 1000) < CFG.minorDiagProb) {
        const dx = prand(seed + 1500) > 0.5 ? 1 : -1;
        const dy = prand(seed + 2000) > 0.5 ? 1 : -1;
        add(n, node(gx + dx, gy + dy), "minor");
      }
    }
  }

  return roads;
}

function generateBuildings(roads: Road[], river: River, rng: Rng): Building[] {
  const buildings: Building[] = [];

  roads.forEach((road, roadIdx) => {
    const start = road.path[0];
    const end = road.path[road.path.length - 1];
    const angle = Math.atan2(end.y - start.y, end.x - start.x);
    const perp = angle + Math.PI / 2;

    const count = Math.floor(road.path.length / 3);
    for (let i = 0; i < count; i++) {
      const idx = Math.floor((i / Math.max(1, count)) * (road.path.length - 1));
      const p = road.path[idx];

      const seed = roadIdx * 1000 + i * 100;
      const side = prand(seed) > 0.5 ? 1 : -1;
      const offset = 18 + prand(seed + 10) * 8;
      const w = 12 + prand(seed + 20) * 9;
      const h = 18 + prand(seed + 30) * 14;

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

      const parkCount = Math.floor(prand(seed + 3000) * 4) + 2;
      for (let p = 0; p < parkCount; p++) {
        const s = seed + 3000 + p * 500;
        if (prand(s) <= 0.2) continue;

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

        parks.push(park);
      }
    }
  }

  return parks;
}
