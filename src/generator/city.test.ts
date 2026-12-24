import { describe, expect, test } from "vite-plus/test";
import { generateCity, type City } from "./city";
import { roadPermission } from "./network";
import { CFG } from "./config";
import { dist } from "./geometry";
import { placeMarkerPositions } from "./markers";
import { mulberry32 } from "./rng";

const SEEDS = [1, 42, 1337, 2026, 99991, 123456789, 0xdeadbeef, 7];
const SIZES = [
  { name: "desktop", width: 2880, height: 1800 },
  { name: "mobile", width: 780, height: 1688 },
];

const cities: Array<[string, City]> = [];
for (const size of SIZES) {
  for (const seed of SEEDS) {
    cities.push([
      `${size.name} seed ${seed}`,
      generateCity({ width: size.width, height: size.height, seed }),
    ]);
  }
}

/** Plain-data snapshot of a city, for comparisons. */
function snapshot(city: City) {
  return JSON.stringify({
    river: city.river.points,
    roads: city.roads.map((r) => [r.type, r.path]),
    buildings: city.buildings,
    parks: city.parks,
    fields: city.fields,
    trees: city.trees,
    railway: city.railway.points,
    landmarks: [city.plaza, city.harbor, city.stadium],
    labels: city.labels,
    traffic: city.traffic.vehicles,
  });
}

describe("determinism", () => {
  test("the same seed yields the same city", () => {
    const a = generateCity({ width: 2000, height: 1400, seed: 42 });
    const b = generateCity({ width: 2000, height: 1400, seed: 42 });
    expect(snapshot(a)).toBe(snapshot(b));
  });

  test("different seeds yield different cities", () => {
    const a = generateCity({ width: 2000, height: 1400, seed: 42 });
    const b = generateCity({ width: 2000, height: 1400, seed: 43 });
    expect(snapshot(a)).not.toBe(snapshot(b));
  });
});

describe.each(cities)("%s", (_name, city) => {
  test("has a river, roads, buildings and parks", () => {
    expect(city.river.points.length).toBeGreaterThan(10);
    expect(city.roads.length).toBeGreaterThan(10);
    expect(city.buildings.length).toBeGreaterThan(10);
    expect(city.parks.length).toBeGreaterThan(0);
  });

  test("roads only cross the river as major-road bridges", () => {
    const { river } = city;
    for (const road of city.roads) {
      const crosses = river.doesLineCross(road.a.x, road.a.y, road.b.x, road.b.y);
      expect(crosses).toBe(road.isBridge);
      if (road.isBridge) {
        expect(road.type).toBe("major");
        expect(river.isNear(road.a.x, road.a.y, CFG.riverRoadClearance)).toBe(false);
        expect(river.isNear(road.b.x, road.b.y, CFG.riverRoadClearance)).toBe(false);
      }
      expect(roadPermission(river, road.a, road.b, road.type)).not.toBeNull();
    }
  });

  test("buildings keep clear of roads, the river and each other", () => {
    // Collect every violation and compare once: one expect per pair would
    // mean millions of calls.
    const bad: string[] = [];
    city.buildings.forEach((b, i) => {
      if (b.overlapsRoad(city.roadIndex)) bad.push(`building ${i} on a road`);
      if (b.overlapsRiver(city.river)) bad.push(`building ${i} in the river`);
      city.buildings.forEach((other, j) => {
        if (j > i && b.overlaps(other, 2)) bad.push(`buildings ${i} and ${j} overlap`);
      });
    });
    expect(bad).toEqual([]);
  });

  test("parks keep clear of roads, the river, buildings and each other", () => {
    const bad: string[] = [];
    city.parks.forEach((p, i) => {
      if (p.overlapsRoad(city.roadIndex)) bad.push(`park ${i} on a road`);
      if (p.overlapsRiver(city.river)) bad.push(`park ${i} in the river`);
      if (p.overlapsBuildings(city.buildings, 2)) bad.push(`park ${i} on a building`);
      city.parks.forEach((other, j) => {
        if (j > i && p.overlaps(other, 3)) bad.push(`parks ${i} and ${j} overlap`);
      });
    });
    expect(bad).toEqual([]);
  });
});

describe("marker placement", () => {
  const city = generateCity({ width: 2880, height: 1800, seed: 2026 });
  const viewport = { minX: 720, maxX: 2160, minY: 450, maxY: 1350 };
  const anchor = { x: 1440, y: 900 };
  const cardRadius = 340;
  // A legend-like box in the bottom-left corner of the viewport.
  const legend = { minX: 720, maxX: 920, minY: 1250, maxY: 1350 };
  const isExcluded = (x: number, y: number) =>
    dist(x, y, anchor.x, anchor.y) < cardRadius ||
    (x >= legend.minX && x <= legend.maxX && y >= legend.minY && y <= legend.maxY);

  for (const seed of SEEDS) {
    test(`seed ${seed}: markers keep distance and avoid the UI`, () => {
      const positions = placeMarkerPositions({
        roads: city.roads,
        count: 4,
        viewport,
        padding: CFG.markerPadding,
        minDistance: CFG.markerMinDistance,
        anchors: [anchor],
        isExcluded,
        rng: mulberry32(seed),
      });

      const placed = positions.filter((p) => p !== null);
      expect(placed.length).toBeGreaterThanOrEqual(3);

      const all = [anchor, ...placed];
      for (const [i, p] of all.entries()) {
        for (const q of all.slice(i + 1)) {
          // A crowded marker may shrink the distance (DISTANCE_STEPS).
          expect(dist(p.x, p.y, q.x, q.y)).toBeGreaterThanOrEqual(CFG.markerMinDistance * 0.35);
        }
      }
      for (const p of placed) {
        expect(isExcluded(p.x, p.y)).toBe(false);
        expect(p.x).toBeGreaterThanOrEqual(viewport.minX - CFG.markerPadding);
        expect(p.x).toBeLessThanOrEqual(viewport.maxX + CFG.markerPadding);
        expect(p.y).toBeGreaterThanOrEqual(viewport.minY - CFG.markerPadding);
        expect(p.y).toBeLessThanOrEqual(viewport.maxY + CFG.markerPadding);
      }
    });
  }
});

describe("marker placement on a small phone", () => {
  // 360 x 640 screen, the world twice as large, the compact card in the middle.
  const city = generateCity({ width: 720, height: 1280, seed: 2026 });
  const viewport = { minX: 180, maxX: 540, minY: 320, maxY: 960 };
  const anchor = { x: 360, y: 640 };
  const card = { minX: 170, maxX: 550, minY: 515, maxY: 790 };
  const isExcluded = (x: number, y: number) =>
    x > card.minX && x < card.maxX && y > card.minY && y < card.maxY;

  for (const seed of SEEDS) {
    test(`seed ${seed}: all four markers are on screen`, () => {
      const positions = placeMarkerPositions({
        roads: city.roads,
        count: 4,
        viewport,
        padding: -48,
        minDistance: CFG.markerMinDistance,
        anchors: [anchor],
        isExcluded,
        rng: mulberry32(seed),
      });

      expect(positions.every((p) => p !== null)).toBe(true);
      for (const p of positions) {
        if (!p) continue;
        expect(isExcluded(p.x, p.y)).toBe(false);
        expect(p.x).toBeGreaterThanOrEqual(viewport.minX + 48);
        expect(p.y).toBeLessThanOrEqual(viewport.maxY - 48);
      }
    });
  }
});

describe("districts", () => {
  const desktop = cities.filter(([name]) => name.startsWith("desktop")).map(([, c]) => c);

  test("all three districts appear", () => {
    const seen = new Set(desktop.flatMap((c) => c.buildings.map((b) => b.district)));
    expect([...seen].sort()).toEqual(["industrial", "oldtown", "residential"]);
  });

  test("industrial halls are larger than homes, old-town houses smaller", () => {
    // Compare simple blocks; courtyard blocks and houses with gardens have their own sizes.
    const area: Record<string, number[]> = {};
    for (const c of desktop) {
      for (const b of c.buildings) {
        if (b.kind === "plain" || b.kind === "hall") (area[b.district] ??= []).push(b.w * b.h);
      }
    }
    const avg = (k: string) => {
      const list = area[k] ?? [];
      return list.reduce((a, b) => a + b, 0) / list.length;
    };
    expect(avg("industrial")).toBeGreaterThan(avg("residential"));
    expect(avg("residential")).toBeGreaterThan(avg("oldtown"));
  });
});

describe.each(cities)("night details: %s", (_name, city) => {
  test("street lamps stand next to major roads", () => {
    expect(city.lamps.length).toBeGreaterThan(0);
    const majors = city.roads.filter((r) => r.type === "major");
    for (const lamp of city.lamps) {
      const nearest = Math.min(
        ...majors.map((r) => {
          const { a, b } = r;
          const len2 = (b.x - a.x) ** 2 + (b.y - a.y) ** 2;
          const t = Math.max(
            0,
            Math.min(1, ((lamp.x - a.x) * (b.x - a.x) + (lamp.y - a.y) * (b.y - a.y)) / len2),
          );
          return dist(lamp.x, lamp.y, a.x + t * (b.x - a.x), a.y + t * (b.y - a.y));
        }),
      );
      expect(nearest).toBeLessThan(8);
    }
  });

  test("lit windows sit inside their building", () => {
    const lit = city.buildings.filter((b) => b.windows.length);
    expect(lit.length).toBeGreaterThan(0);
    for (const b of lit) {
      for (const w of b.windows) {
        expect(Math.abs(w.x)).toBeLessThanOrEqual(b.w / 2);
        expect(Math.abs(w.y)).toBeLessThanOrEqual(b.h / 2);
        // Not in a courtyard or a garden
        expect(b.isRoof(w.x, w.y)).toBe(true);
      }
    }
  });
});
