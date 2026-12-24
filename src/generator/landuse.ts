/**
 * Land use: quay walls, then parks, buildings along the streets and fields
 * beyond the edge of town, each kept clear of roads, water and landmarks.
 */
import { CFG } from "./config";
import { DISTRICTS, districtAt, type District } from "./districts";
import type { Point } from "./geometry";
import { RAIL_HALF, type Harbor, type Plaza, type Railway, type Stadium } from "./landmarks";
import { Building, Field, Park, type BuildingKind, type LotIndex } from "./lots";
import { gridSize } from "./network";
import type { River } from "./river";
import { cellSeed, prand, type Rng } from "./rng";
import type { Road } from "./roads";
import type { PointIndex } from "./spatial";
import { smoothstep, type Urbanity } from "./urban";

/** Areas reserved for landmarks: nothing else is built there. */
export type BlockedTest = (x: number, y: number, r: number) => boolean;

export function makeBlockedTest(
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
export function markQuays(river: River, urbanity: Urbanity, salt: number) {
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

export function generateBuildings(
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

export function generateParks(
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
export function generateFields(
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
