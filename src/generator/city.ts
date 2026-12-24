/**
 * Procedural city generation. Order is enforced:
 *   River -> Roads -> Railway -> Square, harbour, stadium
 *   -> Parks -> Buildings -> Fields -> Trees -> Lamps -> Names
 * Pure: no DOM access, all randomness comes from the seed.
 *
 * The steps live in their own modules: network (streets), landmarks,
 * landuse (parks, buildings, fields), streetscape (trees, lamps), labels
 * (names) and motion (train, boats, stepCity).
 */
import { CFG } from "./config";
import type { Point } from "./geometry";
import { generateLabels, type Label } from "./labels";
import {
  buildRailway,
  placeHarbor,
  placePlaza,
  placeStadium,
  type Harbor,
  type Plaza,
  type Railway,
  type Stadium,
} from "./landmarks";
import {
  generateBuildings,
  generateFields,
  generateParks,
  makeBlockedTest,
  markQuays,
} from "./landuse";
import { LotIndex, type Building, type Field, type Park } from "./lots";
import { Namer } from "./names";
import { buildRoadIndex, generateRoads, ringRoad } from "./network";
import { River } from "./river";
import { mulberry32 } from "./rng";
import type { Road } from "./roads";
import type { PointIndex } from "./spatial";
import { generateLamps, generateTrees, type Tree } from "./streetscape";
import { Traffic } from "./traffic";
import { makeUrbanity, type Urbanity } from "./urban";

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
