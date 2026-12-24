import type { Point } from "./geometry";
import type { Rng } from "./rng";
import type { Road, RoadNode } from "./roads";

/** A car driving through the street network. */
export interface Vehicle {
  /** Index of the road it is on. */
  road: number;
  /** Driving from road.a to road.b (true) or back. */
  forward: boolean;
  /** Position along the road, 0..1 in driving direction. */
  t: number;
  /** Speed in map pixels per millisecond. */
  speed: number;
  /** Milliseconds left to wait at a junction. */
  wait: number;
  /** Size when drawn. */
  r: number;
}

/** Junctions with this many streets make cars stop briefly. */
const STOP_DEGREE = 3;

/**
 * Traffic: cars follow routes over connected streets, turn at random at
 * each junction and stop briefly at real crossings. Only the first
 * `share` of the fleet is on the road, so the density can follow the time of
 * day without cars popping up all over the map at once.
 */
export class Traffic {
  vehicles: Vehicle[] = [];
  /** Share of the fleet that is driving, 0..1. */
  share = 1;
  private readonly links = new Map<RoadNode, number[]>();

  private readonly roads: Road[];
  private readonly rng: Rng;

  constructor(roads: Road[], rng: Rng) {
    this.roads = roads;
    this.rng = rng;
    roads.forEach((r, i) => {
      this.link(r.a, i);
      this.link(r.b, i);
    });

    const fleet = Math.min(700, Math.round(roads.length * 1.3));
    for (let k = 0; k < fleet && roads.length; k++) {
      // Main roads carry more traffic: pick them twice as often.
      let i = Math.floor(rng() * roads.length);
      if (roads[i]!.type !== "major" && rng() < 0.5) i = Math.floor(rng() * roads.length);
      this.vehicles.push({
        road: i,
        forward: rng() < 0.5,
        t: rng(),
        speed: 0.012 + rng() * 0.02,
        wait: 0,
        r: rng() * 1.5 + 0.8,
      });
    }
  }

  private link(node: RoadNode, road: number) {
    let list = this.links.get(node);
    if (!list) this.links.set(node, (list = []));
    list.push(road);
  }

  /** Number of vehicles currently driving. */
  get active(): number {
    return Math.round(this.vehicles.length * Math.max(0, Math.min(1, this.share)));
  }

  /** Streets meeting at a node. */
  roadsAt(node: RoadNode): number[] {
    return this.links.get(node) ?? [];
  }

  step(ms: number) {
    const n = this.active;
    for (let k = 0; k < n; k++) this.move(this.vehicles[k]!, ms);
  }

  private move(v: Vehicle, ms: number) {
    let left = ms;
    // A car may pass a short street within one step; a few hops are enough.
    for (let hop = 0; hop < 4 && left > 0; hop++) {
      if (v.wait > 0) {
        const w = Math.min(v.wait, left);
        v.wait -= w;
        left -= w;
        if (left <= 0) return;
      }
      const road = this.roads[v.road]!;
      const dt = (v.speed * left) / Math.max(1, road.length);
      if (v.t + dt < 1) {
        v.t += dt;
        return;
      }
      // Reached the end: time used to get there, then pick the next street.
      left -= ((1 - v.t) * road.length) / v.speed;
      const node = v.forward ? road.b : road.a;
      const options = this.roadsAt(node);
      const onward = options.filter((i) => i !== v.road);
      const next = onward.length
        ? onward[Math.floor(this.rng() * onward.length)]!
        : v.road; // dead end: turn around
      const nr = this.roads[next]!;
      v.road = next;
      v.forward = nr.a === node;
      v.t = 0;
      if (options.length >= STOP_DEGREE) v.wait = 250 + this.rng() * 650;
    }
  }

  /** Map position of a vehicle. */
  position(v: Vehicle): Point {
    const road = this.roads[v.road]!;
    return road.pointAt(v.forward ? v.t : 1 - v.t);
  }
}

/**
 * Share of cars on the road by local time: rush hours in the morning and
 * evening, a calm midday and quiet nights. Linear between the hours listed.
 */
const DENSITY: Array<[number, number]> = [
  [0, 0.12],
  [5, 0.1],
  [6, 0.35],
  [7, 0.85],
  [8, 1],
  [9, 0.7],
  [11, 0.55],
  [13, 0.6],
  [16, 0.8],
  [17, 1],
  [18, 0.9],
  [19, 0.6],
  [21, 0.35],
  [23, 0.18],
  [24, 0.12],
];

export function trafficShare(date = new Date()): number {
  const h = date.getHours() + date.getMinutes() / 60;
  for (let i = 1; i < DENSITY.length; i++) {
    const [h1, v1] = DENSITY[i]!;
    if (h <= h1) {
      const [h0, v0] = DENSITY[i - 1]!;
      return v0 + ((v1 - v0) * (h - h0)) / (h1 - h0);
    }
  }
  return DENSITY[0]![1];
}
