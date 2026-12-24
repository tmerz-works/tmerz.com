/**
 * Street network: a noisy grid of major and minor roads that keeps clear of
 * the river except at bridges, plus the ring road around the old town.
 */
import { CFG } from "./config";
import { DISTRICTS, districtAt } from "./districts";
import { type Plaza } from "./landmarks";
import type { River } from "./river";
import { cellSeed, prand, smoothNoise } from "./rng";
import { Road, RoadNode, type RoadType } from "./roads";
import { PointIndex, samplePolyline } from "./spatial";
import { smoothstep, type Urbanity } from "./urban";

/** Points every 6 px along every street. */
export function buildRoadIndex(roads: Road[]): PointIndex {
  const index = new PointIndex(40);
  for (const r of roads) for (const p of samplePolyline(r.path, 6)) index.add(p);
  return index;
}

export function gridSize(width: number, height: number) {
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

export function generateRoads(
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

/** A ring road around the old town, broken where it would run along the river. */
export function ringRoad(
  plaza: Plaza,
  width: number,
  height: number,
  river: River,
  salt: number,
): Road[] {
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
