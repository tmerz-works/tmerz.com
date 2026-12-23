import { CFG } from "./config";
import {
  boundsOverlap,
  dist,
  rotatedRectBounds,
  type Bounds,
  type Point,
} from "./geometry";
import type { District } from "./districts";
import type { River } from "./river";
import type { Road } from "./roads";

/** A rotated rectangle on the map: the shape of buildings and parks. */
abstract class Lot {
  x: number;
  y: number;
  w: number;
  h: number;
  a: number;
  /** Opacity used when drawing. */
  o: number;
  district: District = "residential";

  constructor(x: number, y: number, w: number, h: number, a: number, o: number) {
    this.x = x;
    this.y = y;
    this.w = w;
    this.h = h;
    this.a = a;
    this.o = o;
  }

  bounds(): Bounds {
    return rotatedRectBounds(this.x, this.y, this.w, this.h, this.a);
  }

  overlaps(other: Lot, buffer: number): boolean {
    return boundsOverlap(this.bounds(), other.bounds(), buffer);
  }

  /** True if any road path point lies within the lot's radius plus buffer. */
  overlapsRoad(roads: Road[], buffer: number): boolean {
    const r = buffer + Math.max(this.w, this.h) / 2;
    for (const road of roads) {
      for (const p of road.path) {
        if (dist(p.x, p.y, this.x, this.y) < r) return true;
      }
    }
    return false;
  }
}

export class Building extends Lot {
  /** Lit window positions (relative to the centre, unrotated) at night. */
  windows: Point[] = [];

  overlapsRoad(roads: Road[], buffer = CFG.buildingRoadBuffer): boolean {
    return super.overlapsRoad(roads, buffer);
  }

  overlapsRiver(river: River, buffer = 10): boolean {
    return river.isNear(this.x, this.y, buffer + this.w);
  }
}

export class Park extends Lot {
  overlapsRoad(roads: Road[], buffer = CFG.parkRoadBuffer): boolean {
    return super.overlapsRoad(roads, buffer);
  }

  overlapsRiver(river: River, buffer = 18): boolean {
    const b = this.bounds();
    const cx = (b.minX + b.maxX) / 2;
    const cy = (b.minY + b.maxY) / 2;
    return river.isNear(cx, cy, buffer + Math.max(this.w, this.h));
  }

  overlapsBuildings(buildings: Building[], buffer = 3): boolean {
    return buildings.some((b) => this.overlaps(b, buffer));
  }
}
