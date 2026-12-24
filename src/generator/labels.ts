/**
 * Map labels: made-up names for streets, districts and the river.
 */
import { CFG } from "./config";
import { districtAt, type District } from "./districts";
import type { Point } from "./geometry";
import { type Plaza } from "./landmarks";
import type { Namer } from "./names";
import type { River } from "./river";
import type { Road } from "./roads";
import { type Urbanity } from "./urban";

export interface Label extends Point {
  text: string;
  /** Rotation in radians, kept readable (never upside down). */
  angle: number;
  kind: "street" | "district" | "river";
}

/** Grid steps to the four neighbouring cells. */
const NEIGHBOURS: ReadonlyArray<readonly [number, number]> = [
  [1, 0],
  [-1, 0],
  [0, 1],
  [0, -1],
];

/** Keeps text upright: angles end up within (-90°, 90°]. */
function readable(angle: number): number {
  let a = angle;
  while (a > Math.PI / 2) a -= Math.PI;
  while (a <= -Math.PI / 2) a += Math.PI;
  return a;
}

/** Street, district and river names, at positions the renderer may show. */
export function generateLabels(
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
