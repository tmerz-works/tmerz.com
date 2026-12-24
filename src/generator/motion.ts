/**
 * Moving parts of a city: the train, boats and (via Traffic) cars.
 */
import type { Boat, City, Train } from "./city";
import type { River } from "./river";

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
