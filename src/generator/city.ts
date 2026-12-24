/**
 * Procedural city generation. Order is enforced:
 *   River -> Roads -> Railway -> Square, harbour, stadium
 *   -> Parks -> Buildings -> Fields -> Trees -> Lamps -> Names
 * Pure: no DOM access, all randomness comes from the seed.
 */
import { CFG } from "./config";
import { DISTRICTS, districtAt, type District } from "./districts";
import type { Point } from "./geometry";
import {
  buildRailway,
  placeHarbor,
  placePlaza,
  placeStadium,
  RAIL_HALF,
  type Harbor,
  type Plaza,
  type Railway,
  type Stadium,
} from "./landmarks";
import { Building, Field, LotIndex, Park, type BuildingKind } from "./lots";
import { Namer } from "./names";
import { River } from "./river";
import { Road, RoadNode, type RoadType } from "./roads";
import { cellSeed, mulberry32, prand, smoothNoise, type Rng } from "./rng";
import { PointIndex, samplePolyline } from "./spatial";
import { Traffic } from "./traffic";
import { makeUrbanity, smoothstep, type Urbanity } from "./urban";

export interface Tree extends Point {
  r: number;
}

export interface Label extends Point {
  text: string;
  /** Rotation in radians, kept readable (never upside down). */
  angle: number;
  kind: "street" | "district" | "river";
}

/** A boat on the river: distance along it, speed (px/ms, sign = direction), lane. */
export interface Boat {
  s: number;
  v: number;
  lane: number;
}

/** The train: distance of its head along the track, speed, time left at the station. */
export interface Train {
  s: number;
  v: number;
  dwell: number;
  cars: number;
  /** True once it has stopped at the station on the current run. */
  served: boolean;
}

export interface City {
  seed: number;
  width: number;
  height: number;
  river: River;
  roads: Road[];
  buildings: Building[];
  parks: Park[];
  fields: Field[];
  /** Trees along main streets and on the island. */
  trees: Tree[];
  /** Street lamps along major roads, lit at night. */
  lamps: Point[];
  railway: Railway;
  plaza: Plaza | null;
  harbor: Harbor | null;
  stadium: Stadium | null;
  labels: Label[];
  traffic: Traffic;
  train: Train;
  boats: Boat[];
  /** Points sampled densely along every street, for clearance checks. */
  roadIndex: PointIndex;
  /** How built-up each spot is, 0..1. */
  urbanity: Urbanity;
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
  const urbanity = makeUrbanity(width, height, salt);

  const river = new River(width, height, rng);
  const { roads, nodes } = generateRoads(width, height, river, urbanity, salt);
  const railway = buildRailway(width, height, river, rng);
  const plaza = placePlaza(nodes, width, height, river, railway, salt, rng);
  if (plaza) roads.push(...ringRoad(plaza, width, height, river, salt));
  const roadIndex = buildRoadIndex(roads);

  const harbor = placeHarbor(river, roadIndex, railway, plaza, width, height, salt, rng);
  const stadium = placeStadium(
    width,
    height,
    CFG.gridSize,
    roadIndex,
    river,
    railway,
    harbor,
    plaza,
    urbanity,
    rng,
  );
  const blocked = makeBlockedTest(railway, plaza, harbor, stadium);
  markQuays(river, urbanity, salt);

  const lots = new LotIndex();
  const parks = generateParks(width, height, roadIndex, river, lots, blocked, urbanity, salt, rng);
  const buildings = generateBuildings(roads, roadIndex, river, lots, blocked, urbanity, salt, rng);
  const fields = generateFields(width, height, roadIndex, river, lots, blocked, urbanity, salt);
  const trees = generateTrees(roads, roadIndex, river, lots, blocked, urbanity, salt);
  const lamps = generateLamps(roads);
  const labels = generateLabels(
    width,
    height,
    roads,
    river,
    plaza,
    urbanity,
    salt,
    new Namer(mulberry32(seed ^ 0x51ed270b)),
  );

  const traffic = new Traffic(roads, rng);
  const train: Train = {
    s: rng() * railway.measure.total,
    v: 0.075,
    dwell: 0,
    cars: 5,
    served: false,
  };
  const boats: Boat[] = [];
  const boatCount = Math.max(2, Math.floor(river.measure.total / 520));
  for (let i = 0; i < boatCount; i++) {
    const down = rng() < 0.5;
    boats.push({
      s: rng() * river.measure.total,
      v: (0.012 + rng() * 0.012) * (down ? 1 : -1),
      lane: down ? 0.42 : -0.42,
    });
  }

  return {
    seed,
    width,
    height,
    river,
    roads,
    buildings,
    parks,
    fields,
    trees,
    lamps,
    railway,
    plaza,
    harbor,
    stadium,
    labels,
    traffic,
    train,
    boats,
    roadIndex,
    urbanity,
  };
}

/** Points every 6 px along every street. */
export function buildRoadIndex(roads: Road[]): PointIndex {
  const index = new PointIndex(40);
  for (const r of roads) for (const p of samplePolyline(r.path, 6)) index.add(p);
  return index;
}

function gridSize(width: number, height: number) {
  return {
    cols: Math.ceil(width / CFG.gridSize) + 2,
    rows: Math.ceil(height / CFG.gridSize) + 2,
  };
}

function isMajorCell(gx: number, gy: number) {
  return Math.abs(gx % CFG.majorSpacing) === 0 || Math.abs(gy % CFG.majorSpacing) === 0;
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

  const clear = CFG.riverRoadClearance;
  const midNear = river.isNear((a.x + b.x) / 2, (a.y + b.y) / 2, clear);
  const aNear = river.isNear(a.x, a.y, clear);
  const bNear = river.isNear(b.x, b.y, clear);

  return midNear && !aNear && !bNear ? "bridge" : null;
}

function generateRoads(
  width: number,
  height: number,
  river: River,
  urbanity: Urbanity,
  salt: number,
): { roads: Road[]; nodes: RoadNode[] } {
  const roads: Road[] = [];
  const nodes = new Map<string, RoadNode>();
  const node = (gx: number, gy: number) => {
    const k = `${gx},${gy}`;
    let n = nodes.get(k);
    if (!n) {
      n = RoadNode.grid(gx, gy, salt);
      nodes.set(k, n);
    }
    return n;
  };

  const add = (a: RoadNode, b: RoadNode, type: RoadType) => {
    const permission = roadPermission(river, a, b, type);
    if (!permission) return;
    const style = DISTRICTS[districtAt((a.x + b.x) / 2, (a.y + b.y) / 2, salt)];
    const road = new Road(a, b, type, salt, style.curve);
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
      // Out of town: country roads stay, side streets thin out.
      const u = urbanity(n.x, n.y);
      const prob = major
        ? CFG.majorProb * (0.6 + 0.4 * smoothstep(0, 0.5, u))
        : style.minorProb * smoothstep(0.12, 0.6, u);
      const type: RoadType = major ? "major" : "minor";

      if (prand(seed) < prob) add(n, node(gx + 1, gy), type);
      if (prand(seed + 500) < prob) add(n, node(gx, gy + 1), type);

      if (!major && prand(seed + 1000) < style.minorDiagProb * smoothstep(0.3, 0.7, u)) {
        const dx = prand(seed + 1500) > 0.5 ? 1 : -1;
        const dy = prand(seed + 2000) > 0.5 ? 1 : -1;
        add(n, node(gx + dx, gy + dy), "minor");
      }
    }
  }

  return { roads, nodes: [...nodes.values()] };
}

/** Grid steps to the four neighbouring cells. */
const NEIGHBOURS: ReadonlyArray<readonly [number, number]> = [
  [1, 0],
  [-1, 0],
  [0, 1],
  [0, -1],
];

/** A ring road around the old town, broken where it would run along the river. */
function ringRoad(plaza: Plaza, width: number, height: number, river: River, salt: number): Road[] {
  const R = Math.max(200, Math.min(420, Math.min(width, height) * 0.28));
  const count = 22;
  const ring: RoadNode[] = [];
  for (let i = 0; i < count; i++) {
    const a = (i / count) * Math.PI * 2;
    const r = R * (0.9 + 0.2 * smoothNoise(i / 3, 9.5, salt ^ 0x3c6ef372));
    ring.push(RoadNode.at(plaza.x + Math.cos(a) * r * 1.15, plaza.y + Math.sin(a) * r, i));
  }
  const roads: Road[] = [];
  for (let i = 0; i < count; i++) {
    const a = ring[i]!;
    const b = ring[(i + 1) % count]!;
    const permission = roadPermission(river, a, b, "major");
    if (!permission) continue;
    const road = new Road(a, b, "major", salt);
    road.isBridge = permission === "bridge";
    road.isRing = true;
    roads.push(road);
  }
  return roads;
}

/** Areas reserved for landmarks: nothing else is built there. */
type BlockedTest = (x: number, y: number, r: number) => boolean;

function makeBlockedTest(
  railway: Railway,
  plaza: Plaza | null,
  harbor: Harbor | null,
  stadium: Stadium | null,
): BlockedTest {
  const station = railway.station;
  return (x, y, r) => {
    if (railway.index.anyWithin(x, y, r + RAIL_HALF + 3)) return true;
    if (plaza && Math.hypot(x - plaza.x, y - plaza.y) < plaza.r + r + 3) return true;
    if (
      station &&
      (station.building.contains(x, y, r + 3) || station.platform.contains(x, y, r + 3))
    )
      return true;
    if (harbor?.basin.contains(x, y, r + 12)) return true;
    if (stadium?.area.contains(x, y, r + 3)) return true;
    return false;
  };
}

/** Quay walls line the river where it runs through old town or industry. */
function markQuays(river: River, urbanity: Urbanity, salt: number) {
  river.quay = river.points.map((p) => {
    const d = districtAt(p.x, p.y, salt);
    return d !== "residential" && urbanity(p.x, p.y) > 0.45;
  });
}

/**
 * Centre of window i of n across a building side of the given size: the
 * windows span the side minus a 3 px margin; a single one sits in the middle.
 */
function windowOffset(i: number, n: number, size: number): number {
  return n > 1 ? -size / 2 + 3 + (i * (size - 6)) / (n - 1) : 0;
}

/** A grid of windows inside a building, about half of them lit. */
function litWindows(b: Building, rng: Rng): Point[] {
  const { w, h } = b;
  const windows: Point[] = [];
  const cols = Math.max(1, Math.floor((w - 3) / 5));
  const rows = Math.max(1, Math.floor((h - 3) / 6));
  for (let c = 0; c < cols; c++) {
    for (let r = 0; r < rows; r++) {
      const x = windowOffset(c, cols, w);
      const y = windowOffset(r, rows, h);
      // No windows in a courtyard or a garden.
      if (
        rng() < 0.5 &&
        b.isRoof(x, y) &&
        b.isRoof(x + 1.5, y + 1.5) &&
        b.isRoof(x - 1.5, y - 1.5)
      ) {
        windows.push({ x, y });
      }
    }
  }
  return windows;
}

const SHADOW_HEIGHT: Record<BuildingKind, number> = { plain: 2, court: 3, house: 1.5, hall: 3.5 };

function generateBuildings(
  roads: Road[],
  roadIndex: PointIndex,
  river: River,
  lots: LotIndex,
  blocked: BlockedTest,
  urbanity: Urbanity,
  salt: number,
  rng: Rng,
): Building[] {
  const buildings: Building[] = [];

  roads.forEach((road, roadIdx) => {
    // A road's path runs from node a to node b.
    const start = road.a;
    const end = road.b;
    const district = districtAt((start.x + end.x) / 2, (start.y + end.y) / 2, salt);
    const style = DISTRICTS[district];
    const margin = 12;
    const count = Math.floor((road.length - 2 * margin) / style.buildingSpacing);

    for (let i = 0; i < count; i++) {
      const t = (margin + (i + 0.5) * style.buildingSpacing) / road.length;
      const p = road.pointAt(t);
      const q = road.pointAt(Math.min(1, t + 0.02));
      const o = road.pointAt(Math.max(0, t - 0.02));
      const angle = Math.atan2(q.y - o.y, q.x - o.x);
      const perp = angle + Math.PI / 2;

      const seed = roadIdx * 1000 + i * 100;
      // Fewer buildings towards the edge of town.
      if (prand(seed + 50) > smoothstep(0.1, 0.7, urbanity(p.x, p.y))) continue;

      const first = prand(seed) > 0.5 ? 1 : -1;
      const along = angle + (prand(seed + 40) > 0.5 ? 0 : Math.PI / 2);
      const kind = pickKind(district, prand(seed + 60));
      const shapes = shapesFor(kind, style, seed);

      for (const side of [first, -first]) {
        let built = false;
        for (const shape of shapes) {
          const b = new Building(
            p.x + Math.cos(perp) * shape.offset * side,
            p.y + Math.sin(perp) * shape.offset * side,
            shape.w,
            shape.h,
            shape.kind === "house" ? perp + (side > 0 ? 0 : Math.PI) - Math.PI / 2 : along,
            0.06 + prand(seed + 90 + side) * 0.08,
          );
          b.kind = shape.kind;
          b.height = SHADOW_HEIGHT[shape.kind];

          if (b.overlapsRoad(roadIndex)) continue;
          if (b.overlapsRiver(river)) continue;
          if (blocked(b.x, b.y, b.radius)) continue;
          if (lots.overlaps(b, 2)) continue;

          b.district = district;
          if (rng() < style.litShare) b.windows = litWindows(b, rng);
          buildings.push(b);
          lots.add(b);
          built = true;
          break;
        }
        // Old town and industry fill both sides of the street.
        if (built && district === "residential") break;
      }
    }
  });

  return buildings;
}

function pickKind(district: District, r: number): BuildingKind {
  if (district === "oldtown") return r < 0.4 ? "court" : "plain";
  if (district === "industrial") return "hall";
  return r < 0.6 ? "house" : "plain";
}

/** Candidate shapes for a building, largest first; the first that fits is built. */
function shapesFor(
  kind: BuildingKind,
  style: (typeof DISTRICTS)[District],
  seed: number,
): Array<{ kind: BuildingKind; w: number; h: number; offset: number }> {
  const plain = {
    kind: (kind === "hall" ? "hall" : "plain") as BuildingKind,
    w: style.buildingW[0] + prand(seed + 20) * style.buildingW[1],
    h: style.buildingH[0] + prand(seed + 30) * style.buildingH[1],
    offset: style.buildingOffset[0] + prand(seed + 10) * style.buildingOffset[1],
  };
  if (kind === "court") {
    const s = 24 + prand(seed + 70) * 10;
    const w = s + prand(seed + 80) * 6;
    return [{ kind, w, h: s, offset: 11 + w / 2 + prand(seed + 10) * 4 }, plain];
  }
  if (kind === "house") {
    // The garden lies behind the house, away from the street.
    const w = 10 + prand(seed + 20) * 6;
    const h = 22 + prand(seed + 30) * 10;
    return [{ kind, w, h, offset: 9 + h / 2 + prand(seed + 10) * 4 }, plain];
  }
  return [plain];
}

function generateParks(
  width: number,
  height: number,
  roadIndex: PointIndex,
  river: River,
  lots: LotIndex,
  blocked: BlockedTest,
  urbanity: Urbanity,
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

      // Out of town the open land is farmland instead.
      if (urbanity(cx, cy) < 0.3) continue;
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
        if (park.overlapsRoad(roadIndex)) continue;
        if (park.overlapsRiver(river)) continue;
        if (blocked(x, y, park.radius)) continue;
        if (lots.overlaps(park, 3)) continue;

        park.district = district;
        park.trees = parkTrees(w, h, s);
        parks.push(park);
        lots.add(park);
      }
    }
  }

  return parks;
}

/** Scattered trees in a park, kept off its border. */
function parkTrees(w: number, h: number, seed: number): Park["trees"] {
  const trees: Park["trees"] = [];
  const count = Math.min(16, Math.floor((w * h) / 230));
  for (let i = 0; i < count; i++) {
    const r = 1.8 + prand(seed + 7000 + i) * 1.8;
    const x = (prand(seed + 7100 + i * 3) - 0.5) * (w - 2 * r - 6);
    const y = (prand(seed + 7200 + i * 5) - 0.5) * (h - 2 * r - 6);
    if (trees.some((t) => Math.hypot(t.x - x, t.y - y) < t.r + r)) continue;
    trees.push({ x, y, r });
  }
  return trees;
}

/** Fields fill the open land beyond the edge of town. */
function generateFields(
  width: number,
  height: number,
  roadIndex: PointIndex,
  river: River,
  lots: LotIndex,
  blocked: BlockedTest,
  urbanity: Urbanity,
  salt: number,
): Field[] {
  const fields: Field[] = [];
  const { cols, rows } = gridSize(width, height);
  for (let gy = -1; gy < rows; gy++) {
    for (let gx = -1; gx < cols; gx++) {
      const cx = gx * CFG.gridSize + CFG.gridSize / 2;
      const cy = gy * CFG.gridSize + CFG.gridSize / 2;
      if (urbanity(cx, cy) > 0.42) continue;
      const seed = cellSeed(gx, gy, salt) + 9000;
      for (let k = 0; k < 4; k++) {
        const s = seed + k * 311;
        const w = 50 + prand(s) * 70;
        const h = 40 + prand(s + 1) * 55;
        const x = cx + (prand(s + 2) - 0.5) * 90;
        const y = cy + (prand(s + 3) - 0.5) * 90;
        const a = (prand(s + 4) < 0.5 ? 0 : Math.PI / 2) + (prand(s + 5) - 0.5) * 0.25;
        const f = new Field(x, y, w, h, a, 1);
        if (f.overlapsRoad(roadIndex)) continue;
        if (river.isNear(x, y, f.radius + 4)) continue;
        if (blocked(x, y, f.radius)) continue;
        if (lots.overlaps(f, 5)) continue;
        f.crop = Math.floor(prand(s + 6) * 3);
        f.furrow = prand(s + 7) < 0.5 ? 0 : Math.PI / 2;
        fields.push(f);
        lots.add(f);
      }
    }
  }
  return fields;
}

/** Rows of trees along main streets in town, plus a few on the island. */
function generateTrees(
  roads: Road[],
  roadIndex: PointIndex,
  river: River,
  lots: LotIndex,
  blocked: BlockedTest,
  urbanity: Urbanity,
  salt: number,
): Tree[] {
  const trees: Tree[] = [];
  const spacing = 24;
  const offset = 13;

  roads.forEach((road, i) => {
    if (road.type !== "major" || road.isBridge) return;
    const { a, b } = road;
    const mx = (a.x + b.x) / 2;
    const my = (a.y + b.y) / 2;
    if (urbanity(mx, my) < 0.3 || districtAt(mx, my, salt) === "industrial") return;
    const len = Math.hypot(b.x - a.x, b.y - a.y);
    const nx = -(b.y - a.y) / len;
    const ny = (b.x - a.x) / len;
    const count = Math.floor((len - 32) / spacing);
    for (let k = 0; k <= count; k++) {
      const t = (16 + k * spacing) / len;
      for (const side of [1, -1]) {
        const x = a.x + (b.x - a.x) * t + nx * offset * side;
        const y = a.y + (b.y - a.y) * t + ny * offset * side;
        const r = 2.2 + prand(i * 977 + k * 13 + side) * 1.2;
        if (roadIndex.anyWithin(x, y, r + 5)) continue;
        if (river.isNear(x, y, r + 3)) continue;
        if (blocked(x, y, r)) continue;
        if (lots.covers(x, y, r + 1)) continue;
        trees.push({ x, y, r });
      }
    }
  });

  const island = river.island;
  if (island) {
    for (let k = 0; k < 14; k++) {
      const x = island.x + (prand(salt + k * 31) - 0.5) * island.rx * 2;
      const y = island.y + (prand(salt + k * 37 + 5) - 0.5) * island.rx * 2;
      const r = 1.8 + prand(salt + k * 41) * 1.4;
      if (!river.onIsland(x, y, r + 2)) continue;
      if (roadIndex.anyWithin(x, y, r + 4)) continue;
      if (blocked(x, y, r)) continue;
      trees.push({ x, y, r });
    }
  }
  return trees;
}

/** Street lamps every ~70 px along major roads, alternating sides. */
function generateLamps(roads: Road[]): Point[] {
  const lamps: Point[] = [];
  const spacing = 70;
  const sideOffset = 7;

  for (const road of roads) {
    if (road.type !== "major") continue;
    const { a, b } = road;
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

/** Keeps text upright: angles end up within (-90°, 90°]. */
function readable(angle: number): number {
  let a = angle;
  while (a > Math.PI / 2) a -= Math.PI;
  while (a <= -Math.PI / 2) a += Math.PI;
  return a;
}

/** Street, district and river names, at positions the renderer may show. */
function generateLabels(
  width: number,
  height: number,
  roads: Road[],
  river: River,
  plaza: Plaza | null,
  urbanity: Urbanity,
  salt: number,
  namer: Namer,
): Label[] {
  const labels: Label[] = [];

  // Main streets: every straight run of the major grid is one named street.
  const lines = new Map<string, Road[]>();
  const ring: Road[] = [];
  for (const r of roads) {
    if (r.type !== "major") continue;
    if (r.isRing) {
      ring.push(r);
      continue;
    }
    const key =
      r.a.gridY === r.b.gridY ? `h${r.a.gridY}` : r.a.gridX === r.b.gridX ? `v${r.a.gridX}` : null;
    if (!key) continue;
    let list = lines.get(key);
    if (!list) lines.set(key, (list = []));
    list.push(r);
  }
  const keys = [...lines.keys()].sort();
  for (const key of keys) {
    const list = lines.get(key)!;
    list.sort((p, q) => p.a.x + p.a.y - (q.a.x + q.a.y));
    const mid = list[Math.floor(list.length / 2)]!;
    const name = namer.street(districtAt(mid.a.x, mid.a.y, salt));
    list.forEach((r, i) => {
      if (i % 3 !== 1 || r.isBridge || r.length < 100) return;
      const x = (r.a.x + r.b.x) / 2;
      const y = (r.a.y + r.b.y) / 2;
      if (x < 0 || y < 0 || x > width || y > height) return;
      if (river.isNear(x, y, 20)) return;
      labels.push({
        x,
        y,
        text: name,
        angle: readable(Math.atan2(r.b.y - r.a.y, r.b.x - r.a.x)),
        kind: "street",
      });
    });
  }
  if (ring.length) {
    const name = namer.ring();
    for (const k of [0.15, 0.65]) {
      const r = ring[Math.floor(k * ring.length)];
      if (!r || r.isBridge) continue;
      labels.push({
        x: (r.a.x + r.b.x) / 2,
        y: (r.a.y + r.b.y) / 2,
        text: name,
        angle: readable(Math.atan2(r.b.y - r.a.y, r.b.x - r.a.x)),
        kind: "street",
      });
    }
  }

  // Districts: connected areas of one district type on a coarse grid.
  const cell = CFG.gridSize;
  const cols = Math.ceil(width / cell);
  const rows = Math.ceil(height / cell);
  const type: District[] = [];
  for (let gy = 0; gy < rows; gy++) {
    for (let gx = 0; gx < cols; gx++) {
      type.push(districtAt((gx + 0.5) * cell, (gy + 0.5) * cell, salt));
    }
  }
  const seen = new Uint8Array(cols * rows);
  for (let start = 0; start < type.length; start++) {
    if (seen[start]) continue;
    const members: number[] = [];
    const stack = [start];
    seen[start] = 1;
    while (stack.length) {
      const c = stack.pop()!;
      members.push(c);
      const gx = c % cols;
      const gy = Math.floor(c / cols);
      for (const [dx, dy] of NEIGHBOURS) {
        const nx = gx + dx;
        const ny = gy + dy;
        if (nx < 0 || ny < 0 || nx >= cols || ny >= rows) continue;
        const nc = ny * cols + nx;
        if (seen[nc] || type[nc] !== type[start]) continue;
        seen[nc] = 1;
        stack.push(nc);
      }
    }
    if (members.length < 5) continue;
    let sx = 0;
    let sy = 0;
    for (const c of members) {
      sx += (c % cols) + 0.5;
      sy += Math.floor(c / cols) + 0.5;
    }
    sx /= members.length;
    sy /= members.length;
    // Label at the member cell closest to the centroid (stays inside the area).
    let best = start;
    let bestD = Infinity;
    for (const c of members) {
      const d = Math.hypot((c % cols) + 0.5 - sx, Math.floor(c / cols) + 0.5 - sy);
      if (d < bestD) {
        bestD = d;
        best = c;
      }
    }
    const x = ((best % cols) + 0.5) * cell;
    const y = (Math.floor(best / cols) + 0.5) * cell;
    if (urbanity(x, y) < 0.2) continue;
    const district = type[start]!;
    const isCentre =
      !!plaza &&
      district === "oldtown" &&
      members.includes(Math.floor(plaza.y / cell) * cols + Math.floor(plaza.x / cell));
    labels.push({ x, y, text: namer.district(district, isCentre), angle: 0, kind: "district" });
  }

  // The river, twice along its course.
  const riverName = namer.river();
  for (const f of [0.28, 0.72]) {
    const p = river.measure.at(river.measure.total * f);
    labels.push({ x: p.x, y: p.y, text: riverName, angle: readable(p.angle), kind: "river" });
  }

  return labels;
}

// ---------------------------------------------------------------- motion

/** How long the train waits at the station, in ms. */
const TRAIN_DWELL = 3500;
const TRAIN_CAR = 15;
const TRAIN_GAP = 2;

export function trainLength(train: Train): number {
  return train.cars * (TRAIN_CAR + TRAIN_GAP);
}

/** Positions and headings of the train cars, head first. */
export function trainCars(city: City): Array<{ x: number; y: number; angle: number }> {
  const { train, railway } = city;
  const cars = [];
  for (let i = 0; i < train.cars; i++) {
    const s = train.s - i * (TRAIN_CAR + TRAIN_GAP) - TRAIN_CAR / 2;
    if (s < 0 || s > railway.measure.total) continue;
    cars.push(railway.measure.at(s));
  }
  return cars;
}

export const TRAIN_CAR_LENGTH = TRAIN_CAR;

/** Map position and heading of a boat. */
export function boatPosition(river: River, boat: Boat): { x: number; y: number; angle: number } {
  const m = river.measure;
  const p = m.at(boat.s);
  // Index of the nearest river point, for the local width and normal.
  const i = Math.min(
    river.points.length - 1,
    Math.round((boat.s / m.total) * (river.points.length - 1)),
  );
  const half = river.widths[i]! / 2;
  const normal = river.normals[i]!;
  let off = half * boat.lane;
  const is = river.island;
  if (is) {
    // Pass the island in the middle of the channel beside it.
    const c = Math.cos(-is.angle);
    const s = Math.sin(-is.angle);
    const lx = (p.x - is.x) * c - (p.y - is.y) * s;
    if (Math.abs(lx) < is.rx + 6) {
      const u = Math.min(1, Math.abs(lx) / (is.rx + 6));
      const islandHalf = (is.ry + 4) * Math.sqrt(1 - u * u);
      off = Math.sign(boat.lane) * Math.max(Math.abs(off), (islandHalf + half) / 2);
    }
  }
  return {
    x: p.x + normal.x * off,
    y: p.y + normal.y * off,
    angle: p.angle + (boat.v < 0 ? Math.PI : 0),
  };
}

/** Advances traffic, train and boats by elapsed milliseconds. */
export function stepCity(city: City, ms: number) {
  city.traffic.step(ms);

  const train = city.train;
  const total = city.railway.measure.total;
  const station = city.railway.station;
  if (train.dwell > 0) {
    train.dwell = Math.max(0, train.dwell - ms);
  } else {
    const before = train.s;
    train.s += train.v * ms;
    // Stop with the middle of the train at the platform.
    const stopAt = station ? station.s + trainLength(train) / 2 : NaN;
    if (!train.served && before < stopAt && train.s >= stopAt) {
      train.s = stopAt;
      train.dwell = TRAIN_DWELL;
      train.served = true;
    }
    if (train.s - trainLength(train) > total) {
      train.s = 0;
      train.served = false;
    }
  }

  const riverLen = city.river.measure.total;
  for (const boat of city.boats) {
    boat.s += boat.v * ms;
    if (boat.s > riverLen) boat.s -= riverLen;
    if (boat.s < 0) boat.s += riverLen;
  }
}
