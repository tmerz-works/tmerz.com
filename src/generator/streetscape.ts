/**
 * Street furniture: trees along main streets and on the island, street lamps.
 */
import { districtAt } from "./districts";
import type { Point } from "./geometry";
import type { BlockedTest } from "./landuse";
import type { LotIndex } from "./lots";
import type { River } from "./river";
import { prand } from "./rng";
import type { Road } from "./roads";
import type { PointIndex } from "./spatial";
import { type Urbanity } from "./urban";

export interface Tree extends Point {
  r: number;
}

/** Rows of trees along main streets in town, plus a few on the island. */
export function generateTrees(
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
export function generateLamps(roads: Road[]): Point[] {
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
