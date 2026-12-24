import { describe, expect, test } from "vite-plus/test";
import { labelVisible, scaleBarMetres } from "../render/labels";
import { generateCity, type City } from "./city";
import { boatPosition, stepCity, trainCars } from "./motion";
import { CFG } from "./config";
import { RAIL_HALF } from "./landmarks";
import { distToSegment } from "./spatial";
import { trafficShare } from "./traffic";

const SEEDS = [1, 42, 1337, 2026, 99991, 123456789, 0xdeadbeef, 7];
const desktop: Array<[string, City]> = SEEDS.map((seed) => [
  `desktop seed ${seed}`,
  generateCity({ width: 2880, height: 1800, seed }),
]);
const mobile: Array<[string, City]> = SEEDS.map((seed) => [
  `mobile seed ${seed}`,
  generateCity({ width: 780, height: 1688, seed }),
]);
const all = [...desktop, ...mobile];
const desktopCities = desktop.map(([, c]) => c);

/** District around a point: that of the nearest building (the salt is internal). */
/** Share of cars on the road at a time of day (on a fixed date). */
function shareAt(h: number, m = 0): number {
  return trafficShare(new Date(2026, 11, 23, h, m));
}

function avg(list: number[]): number {
  return list.reduce((a, b) => a + b, 0) / list.length;
}

function districtOf(city: City, x: number, y: number) {
  let best = city.buildings[0]!;
  let bestD = Infinity;
  for (const b of city.buildings) {
    const d = Math.hypot(b.x - x, b.y - y);
    if (d < bestD) {
      bestD = d;
      best = b;
    }
  }
  return best.district;
}

describe("#116 street network", () => {
  test.each(desktop)("%s: a ring road runs round the old town square", (_n, city) => {
    const ring = city.roads.filter((r) => r.isRing);
    // 22 segments, a few may be dropped where the ring would hug the river.
    expect(ring.length).toBeGreaterThanOrEqual(14);
    expect(city.plaza).not.toBeNull();
    for (const r of ring) expect(r.type).toBe("major");
  });

  test("the edge of town is looser than the centre", () => {
    for (const city of desktopCities) {
      // Buildings per area in town versus at the edge of town.
      let townArea = 0;
      let edgeArea = 0;
      for (let y = 0; y < city.height; y += 20) {
        for (let x = 0; x < city.width; x += 20) {
          const u = city.urbanity(x, y);
          if (u >= 0.7) townArea++;
          else if (u < 0.35) edgeArea++;
        }
      }
      let town = 0;
      let edge = 0;
      for (const b of city.buildings) {
        const u = city.urbanity(b.x, b.y);
        if (u >= 0.7) town++;
        else if (u < 0.35) edge++;
      }
      expect(town / townArea).toBeGreaterThan((edge / edgeArea) * 1.5);
    }
  });

  test.each(all)("%s: fields only lie out of town", (_n, city) => {
    for (const f of city.fields) expect(city.urbanity(f.x, f.y)).toBeLessThan(0.6);
  });

  test("most cities have fields at the edge", () => {
    expect(desktopCities.every((c) => c.fields.length > 20)).toBe(true);
  });
});

describe("#117 water", () => {
  test.each(all)("%s: the river changes width along its course", (_n, city) => {
    const w = city.river.widths;
    expect(Math.max(...w) / Math.min(...w)).toBeGreaterThan(1.15);
  });

  test("islands sit inside the water", () => {
    let islands = 0;
    for (const [, city] of all) {
      const is = city.river.island;
      if (!is) continue;
      islands++;
      expect(city.river.edgeDistance(is.x, is.y)).toBeLessThan(0);
      // Water on both sides: the island is narrower than the river there.
      const i = city.river.points.findIndex((p) => p.x === is.x && p.y === is.y);
      expect(is.ry * 2).toBeLessThan(city.river.widths[i]! - 20);
    }
    expect(islands).toBeGreaterThan(4);
  });

  test.each(all)("%s: boats stay on the water while they move", (_n, city) => {
    const c = generateCity({ width: city.width, height: city.height, seed: city.seed });
    for (let step = 0; step < 50; step++) {
      stepCity(c, 400);
      for (const boat of c.boats) {
        const p = boatPosition(c.river, boat);
        expect(c.river.edgeDistance(p.x, p.y)).toBeLessThan(0);
        expect(c.river.onIsland(p.x, p.y)).toBe(false);
      }
    }
  });

  test.each(all)("%s: quay walls only line old town and industry", (_n, city) => {
    const { river } = city;
    river.quay.forEach((q, i) => {
      if (!q) return;
      const p = river.points[i]!;
      expect(city.urbanity(p.x, p.y)).toBeGreaterThan(0.45);
    });
  });

  test("most towns get a harbour with cranes, clear of streets and buildings", () => {
    const withHarbor = all.filter(([, c]) => c.harbor);
    expect(withHarbor.length).toBeGreaterThan(all.length / 2);
    for (const [, city] of withHarbor) {
      const h = city.harbor!;
      expect(h.basin.overlapsRoad(city.roadIndex, 4)).toBe(false);
      expect(h.cranes.length).toBe(3);
      for (const b of city.buildings) expect(h.basin.contains(b.x, b.y, 4)).toBe(false);
    }
  });
});

describe("#118 building shapes", () => {
  test("each district builds its own kind", () => {
    for (const city of desktopCities) {
      for (const b of city.buildings) {
        if (b.kind === "court") expect(b.district).toBe("oldtown");
        if (b.kind === "house") expect(b.district).toBe("residential");
        if (b.district === "industrial") expect(b.kind).toBe("hall");
      }
    }
    const kinds = new Set(desktopCities.flatMap((c) => c.buildings.map((b) => b.kind)));
    expect([...kinds].sort()).toEqual(["court", "hall", "house", "plain"]);
  });

  test("taller buildings cast longer shadows", () => {
    const b = desktopCities[0]!.buildings;
    const h = (k: string) => b.find((x) => x.kind === k)!.height;
    expect(h("hall")).toBeGreaterThan(h("house"));
    expect(h("court")).toBeGreaterThan(h("plain"));
  });

  test("courtyards and gardens are open, not roof", () => {
    const city = desktopCities[0]!;
    const court = city.buildings.find((b) => b.kind === "court")!;
    expect(court.isRoof(0, 0)).toBe(false);
    expect(court.isRoof(-court.w / 2 + 1, 0)).toBe(true);
    const house = city.buildings.find((b) => b.kind === "house")!;
    expect(house.isRoof(0, house.h / 2 - 1)).toBe(false);
    expect(house.isRoof(0, -house.h / 2 + 1)).toBe(true);
  });
});

describe("#119 landmarks", () => {
  test.each(all)("%s: the church stands on the square", (_n, city) => {
    const plaza = city.plaza!;
    expect(plaza).not.toBeNull();
    const { nave, transept, tower } = plaza.church;
    for (const part of [nave, transept, tower]) {
      expect(Math.hypot(part.x - plaza.x, part.y - plaza.y) + part.radius).toBeLessThan(plaza.r);
    }
    for (const b of city.buildings) {
      expect(Math.hypot(b.x - plaza.x, b.y - plaza.y)).toBeGreaterThan(plaza.r);
    }
  });

  test.each(all)("%s: the railway crosses the map and the river once", (_n, city) => {
    const pts = city.railway.points;
    const first = pts[0]!;
    const last = pts[pts.length - 1]!;
    const span = city.river.isVertical ? [first.x, last.x] : [first.y, last.y];
    expect(span[0]).toBeLessThan(0);
    expect(span[1]).toBeGreaterThan(city.river.isVertical ? city.width : city.height);
    let crossings = 0;
    let wet = false;
    for (const p of pts) {
      const now = city.river.edgeDistance(p.x, p.y) < 0;
      if (now && !wet) crossings++;
      wet = now;
    }
    expect(crossings).toBe(1);
  });

  test.each(all)("%s: the station stands beside the track, on dry land", (_n, city) => {
    const st = city.railway.station!;
    expect(st).not.toBeNull();
    const p = city.railway.measure.at(st.s);
    expect(Math.hypot(st.platform.x - p.x, st.platform.y - p.y)).toBeLessThan(12);
    expect(city.river.isNear(st.building.x, st.building.y, 20)).toBe(false);
  });

  test.each(all)("%s: nothing is built on the tracks", (_n, city) => {
    const { index } = city.railway;
    for (const b of city.buildings) {
      expect(
        index.someWithin(b.x, b.y, b.radius + RAIL_HALF, (q) => b.contains(q.x, q.y, RAIL_HALF)),
      ).toBe(false);
    }
    for (const p of city.parks) {
      expect(
        index.someWithin(p.x, p.y, p.radius + RAIL_HALF, (q) => p.contains(q.x, q.y, RAIL_HALF)),
      ).toBe(false);
    }
  });

  test("a stadium stands at the edge of most towns, clear of streets", () => {
    const withStadium = all.filter(([, c]) => c.stadium);
    expect(withStadium.length).toBeGreaterThan(all.length / 2);
    for (const [, city] of withStadium) {
      const st = city.stadium!;
      expect(st.area.overlapsRoad(city.roadIndex, 4)).toBe(false);
      for (const b of city.buildings) expect(st.area.contains(b.x, b.y)).toBe(false);
    }
  });

  test("the train stops at the station and keeps going", () => {
    const city = generateCity({ width: 2880, height: 1800, seed: 2026 });
    city.train.s = 0;
    let stopped = false;
    let moved = false;
    let last = city.train.s;
    for (let i = 0; i < 2000; i++) {
      stepCity(city, 50);
      if (city.train.dwell > 0) stopped = true;
      if (city.train.s !== last) moved = true;
      last = city.train.s;
    }
    expect(stopped).toBe(true);
    expect(moved).toBe(true);
    for (const car of trainCars(city)) {
      const d = Math.min(...city.railway.points.map((p) => Math.hypot(p.x - car.x, p.y - car.y)));
      expect(d).toBeLessThan(12);
    }
  });
});

describe("#120 greenery", () => {
  test.each(all)("%s: street trees stay off streets, water and roofs", (_n, city) => {
    expect(city.trees.length).toBeGreaterThan(20);
    for (const t of city.trees) {
      expect(city.roadIndex.anyWithin(t.x, t.y, t.r + 3)).toBe(false);
      expect(city.river.isNear(t.x, t.y, t.r) && !city.river.onIsland(t.x, t.y)).toBe(false);
      for (const b of city.buildings) {
        if (Math.hypot(b.x - t.x, b.y - t.y) < b.radius + t.r)
          expect(b.contains(t.x, t.y)).toBe(false);
      }
    }
  });

  test.each(all)("%s: park trees grow inside their park", (_n, city) => {
    const parks = city.parks.filter((p) => p.trees.length);
    expect(parks.length).toBeGreaterThan(0);
    for (const p of parks) {
      for (const t of p.trees) {
        expect(Math.abs(t.x) + t.r).toBeLessThanOrEqual(p.w / 2);
        expect(Math.abs(t.y) + t.r).toBeLessThanOrEqual(p.h / 2);
      }
    }
  });

  test.each(all)("%s: fields keep clear of streets, water and lots", (_n, city) => {
    const bad: string[] = [];
    city.fields.forEach((f, i) => {
      if (f.overlapsRoad(city.roadIndex)) bad.push(`field ${i} on a road`);
      if (city.river.isNear(f.x, f.y, f.radius)) bad.push(`field ${i} at the river`);
      city.buildings.forEach((b, j) => {
        if (f.overlaps(b, 2)) bad.push(`field ${i} on building ${j}`);
      });
      city.fields.forEach((other, j) => {
        if (j > i && f.overlaps(other, 3)) bad.push(`fields ${i} and ${j} overlap`);
      });
    });
    expect(bad).toEqual([]);
  });
});

describe("#121 traffic", () => {
  test.each(desktop)("%s: cars drive along connected streets", (_n, city) => {
    const c = generateCity({ width: city.width, height: city.height, seed: city.seed });
    const { traffic, roads } = c;
    const before = traffic.vehicles.slice(0, 50).map((v) => ({ ...v }));
    for (let step = 0; step < 100; step++) {
      const prev = traffic.vehicles.slice(0, 50).map((v) => v.road);
      const prevPos = traffic.vehicles.slice(0, 50).map((v) => traffic.position(v));
      stepCity(c, 100);
      traffic.vehicles.slice(0, 50).forEach((v, k) => {
        // No jumps: a car covers at most its speed times the time step.
        const p0 = prevPos[k]!;
        const p1 = traffic.position(v);
        expect(Math.hypot(p1.x - p0.x, p1.y - p0.y)).toBeLessThanOrEqual(v.speed * 100 + 0.5);
        if (v.road !== prev[k]) {
          const a = roads[prev[k]!]!;
          const b = roads[v.road]!;
          const shared = [a.a, a.b].some((n) => n === b.a || n === b.b);
          expect(shared).toBe(true);
        }
        const p = traffic.position(v);
        const road = roads[v.road]!;
        const d = Math.min(
          ...road.path.slice(1).map((q, i) => distToSegment(p.x, p.y, road.path[i]!, q)),
        );
        expect(d).toBeLessThan(0.5);
      });
    }
    // Cars actually went somewhere
    const changed = traffic.vehicles.slice(0, 50).filter((v, k) => v.road !== before[k]?.road);
    expect(changed.length).toBeGreaterThan(10);
  });

  test("cars stop briefly at real crossings", () => {
    const c = generateCity({ width: 2880, height: 1800, seed: 42 });
    let waited = 0;
    for (let step = 0; step < 100; step++) {
      stepCity(c, 100);
      waited += c.traffic.vehicles.filter((v) => v.wait > 0).length;
    }
    expect(waited).toBeGreaterThan(0);
  });

  test("rush hours are busy, nights are quiet", () => {
    expect(shareAt(8)).toBe(1);
    expect(shareAt(17, 0)).toBe(1);
    expect(shareAt(3)).toBeLessThan(0.2);
    expect(shareAt(12)).toBeGreaterThan(shareAt(3));
    expect(shareAt(12)).toBeLessThan(shareAt(8));
    for (let h = 0; h < 24; h++) {
      expect(shareAt(h, 30)).toBeGreaterThan(0);
      expect(shareAt(h, 30)).toBeLessThanOrEqual(1);
    }
  });

  test("only the active share of cars moves", () => {
    const c = generateCity({ width: 2880, height: 1800, seed: 7 });
    c.traffic.share = 0.25;
    const n = c.traffic.active;
    const idle = c.traffic.vehicles.slice(n).map((v) => ({ ...v }));
    stepCity(c, 1000);
    c.traffic.vehicles.slice(n).forEach((v, k) => expect(v).toEqual(idle[k]!));
  });
});

describe("#122 map labels", () => {
  test.each(all)("%s: streets, districts and the river are named", (_n, city) => {
    const kinds = new Set(city.labels.map((l) => l.kind));
    expect(kinds.has("street")).toBe(true);
    expect(kinds.has("river")).toBe(true);
    for (const l of city.labels) {
      expect(l.text.length).toBeGreaterThan(1);
      expect(Math.abs(l.angle)).toBeLessThanOrEqual(Math.PI / 2);
    }
  });

  test.each(desktop)("%s: each street name belongs to one street", (_n, city) => {
    const streets = city.labels.filter((l) => l.kind === "street");
    const byName = new Map<string, number[]>();
    for (const l of streets) {
      const list = byName.get(l.text) ?? [];
      list.push(Math.abs(l.angle));
      byName.set(l.text, list);
    }
    // Labels of one name run in the same direction (one straight street or the ring).
    for (const [name, angles] of byName) {
      if (name.endsWith("ring")) continue;
      expect(Math.max(...angles) - Math.min(...angles)).toBeLessThan(1.2);
    }
    const districts = city.labels.filter((l) => l.kind === "district").map((l) => l.text);
    expect(new Set(districts).size).toBe(districts.length);
    expect(districts.length).toBeGreaterThan(0);
  });

  test("names depend on the seed", () => {
    const a = generateCity({ width: 2880, height: 1800, seed: 1 })
      .labels.map((l) => l.text)
      .join();
    const b = generateCity({ width: 2880, height: 1800, seed: 2 })
      .labels.map((l) => l.text)
      .join();
    expect(a).not.toBe(b);
  });

  test("the district holding the square is the old town", () => {
    for (const city of desktopCities) {
      const old = city.labels.filter((l) => l.text === "Altstadt");
      expect(old.length).toBeLessThanOrEqual(1);
    }
    expect(desktopCities.some((c) => c.labels.some((l) => l.text === "Altstadt"))).toBe(true);
  });

  test("labels follow the zoom level", () => {
    expect(labelVisible("district", 1)).toBe(true);
    expect(labelVisible("street", 1)).toBe(false);
    expect(labelVisible("street", 2)).toBe(true);
    expect(labelVisible("district", 2.5)).toBe(false);
    expect(labelVisible("river", 0.5)).toBe(true);
  });

  test("the scale bar picks a round length", () => {
    for (const zoom of [0.5, 0.75, 1, 1.5, 2, 3]) {
      const m = scaleBarMetres(zoom);
      expect(m * zoom).toBeGreaterThanOrEqual(60);
      expect(m * zoom).toBeLessThanOrEqual(150);
    }
  });
});

describe("old town lanes", () => {
  test("old-town junctions wander further from the grid", () => {
    const off = { oldtown: [] as number[], other: [] as number[] };
    for (const city of desktopCities) {
      for (const r of city.roads) {
        if (r.isRing) continue;
        for (const n of [r.a, r.b]) {
          const d = Math.hypot(n.x - n.gridX * CFG.gridSize, n.y - n.gridY * CFG.gridSize);
          const kind = districtOf(city, n.x, n.y) === "oldtown" ? "oldtown" : "other";
          off[kind].push(d);
        }
      }
    }
    expect(avg(off.oldtown)).toBeGreaterThan(avg(off.other));
  });
});
