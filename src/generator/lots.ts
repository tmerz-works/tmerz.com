import { CFG } from "./config";
import {
  boundsOverlap,
  rotatedRectBounds,
  type Bounds,
  type Point,
} from "./geometry";
import type { District } from "./districts";
import type { River } from "./river";
import { PointIndex } from "./spatial";

/** A rotated rectangle on the map: the shape of buildings, parks and fields. */
export abstract class Lot {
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

  /** Radius of the circle around the lot. */
  get radius(): number {
    return Math.hypot(this.w, this.h) / 2;
  }

  overlaps(other: Lot, buffer: number): boolean {
    return boundsOverlap(this.bounds(), other.bounds(), buffer);
  }

  /** Map point -> lot coordinates (centred, unrotated). */
  toLocal(px: number, py: number): Point {
    const c = Math.cos(-this.a);
    const s = Math.sin(-this.a);
    const dx = px - this.x;
    const dy = py - this.y;
    return { x: dx * c - dy * s, y: dx * s + dy * c };
  }

  /** True if (px, py) lies inside the rectangle grown by margin. */
  contains(px: number, py: number, margin = 0): boolean {
    const l = this.toLocal(px, py);
    return Math.abs(l.x) <= this.w / 2 + margin && Math.abs(l.y) <= this.h / 2 + margin;
  }

  /**
   * True if a road lies within buffer of the rectangle. Roads are given as
   * points sampled densely along every street (see buildRoadIndex).
   */
  overlapsRoad(roads: PointIndex, buffer: number): boolean {
    return roads.someWithin(this.x, this.y, this.radius + buffer, (p) =>
      this.contains(p.x, p.y, buffer),
    );
  }
}

/**
 * plain: a simple block. court: a perimeter block around an inner courtyard
 * (old town). house: a house with its garden (residential). hall: a large
 * shed with a saw-tooth roof (industrial).
 */
export type BuildingKind = "plain" | "court" | "house" | "hall";

export class Building extends Lot {
  kind: BuildingKind = "plain";
  /** Height in map pixels, for the shadow. */
  height = 2;
  /** Lit window positions (relative to the centre, unrotated) at night. */
  windows: Point[] = [];

  override overlapsRoad(roads: PointIndex, buffer = CFG.buildingRoadBuffer): boolean {
    return super.overlapsRoad(roads, buffer);
  }

  overlapsRiver(river: River, buffer = 6): boolean {
    return river.isNear(this.x, this.y, buffer + this.radius);
  }

  /** Inner courtyard of a court block (relative, unrotated): half sizes. */
  get courtyard(): { hw: number; hh: number } | null {
    if (this.kind !== "court") return null;
    const ring = Math.min(7, Math.min(this.w, this.h) * 0.28);
    return { hw: this.w / 2 - ring, hh: this.h / 2 - ring };
  }

  /** The house part of a house with garden: the side away from +h. */
  get houseShare(): number {
    return this.kind === "house" ? 0.55 : 1;
  }

  /** True if a local point lies on the roof (not in a courtyard or garden). */
  isRoof(lx: number, ly: number): boolean {
    if (Math.abs(lx) > this.w / 2 || Math.abs(ly) > this.h / 2) return false;
    const yard = this.courtyard;
    if (yard && Math.abs(lx) < yard.hw && Math.abs(ly) < yard.hh) return false;
    if (this.kind === "house" && ly > -this.h / 2 + this.h * this.houseShare) return false;
    return true;
  }
}

export class Park extends Lot {
  /** Trees (relative to the centre, unrotated) with their radius. */
  trees: Array<Point & { r: number }> = [];

  override overlapsRoad(roads: PointIndex, buffer = CFG.parkRoadBuffer): boolean {
    return super.overlapsRoad(roads, buffer);
  }

  overlapsRiver(river: River, buffer = 8): boolean {
    return river.isNear(this.x, this.y, buffer + this.radius);
  }

  overlapsBuildings(buildings: Building[], buffer = 3): boolean {
    return buildings.some((b) => this.overlaps(b, buffer));
  }
}

/** Farmland at the edge of town, ploughed in stripes. */
export class Field extends Lot {
  /** Crop colour variant. */
  crop = 0;
  /** Direction of the furrows, relative to the field. */
  furrow = 0;

  override overlapsRoad(roads: PointIndex, buffer = 6): boolean {
    return super.overlapsRoad(roads, buffer);
  }
}

/** Lots bucketed by position, for fast overlap tests. */
export class LotIndex<T extends Lot = Lot> {
  private readonly index = new PointIndex<Point & { lot: T }>(60);
  private maxRadius = 0;
  readonly all: T[] = [];

  add(lot: T) {
    this.index.add({ x: lot.x, y: lot.y, lot });
    this.maxRadius = Math.max(this.maxRadius, lot.radius);
    this.all.push(lot);
  }

  /** True if lot's bounds come within buffer of any indexed lot. */
  overlaps(lot: Lot, buffer: number): boolean {
    // Bounds are axis-aligned boxes: their corners reach up to √2 · radius.
    const reach = (lot.radius + this.maxRadius) * Math.SQRT2 + buffer;
    return this.index.someWithin(lot.x, lot.y, reach, (o) =>
      lot.overlaps(o.lot, buffer),
    );
  }

  /** True if (x, y) lies inside an indexed lot grown by margin. */
  covers(x: number, y: number, margin: number): boolean {
    return this.index.someWithin(x, y, this.maxRadius + margin, (o) => o.lot.contains(x, y, margin));
  }
}
