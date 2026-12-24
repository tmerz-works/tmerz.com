import type { City } from "../generator/city";
import type { Label } from "../generator/labels";
import { boatPosition, trainCars, TRAIN_CAR_LENGTH } from "../generator/motion";
import type { District } from "../generator/districts";
import type { Point } from "../generator/geometry";
import type { Area, Harbor, Plaza, Railway, Stadium } from "../generator/landmarks";
import type { Building, Field, Park } from "../generator/lots";
import type { River } from "../generator/river";
import type { Road } from "../generator/roads";
import { samplePolyline } from "../generator/spatial";
import { context2d } from "../ui/dom";

type Ctx = CanvasRenderingContext2D;

function tracePath(ctx: Ctx, points: Point[]) {
  const first = points[0];
  if (!first) return;
  ctx.moveTo(first.x, first.y);
  for (let i = 1; i < points.length; i++) ctx.lineTo(points[i]!.x, points[i]!.y);
}

function strokePath(ctx: Ctx, points: Point[]) {
  ctx.beginPath();
  tracePath(ctx, points);
  ctx.stroke();
}

/** Adds a rotated rectangle (centre x, y) to the current path. */
function traceRect(ctx: Ctx, x: number, y: number, w: number, h: number, a: number) {
  const c = Math.cos(a);
  const s = Math.sin(a);
  const hw = w / 2;
  const hh = h / 2;
  ctx.moveTo(x - hw * c + hh * s, y - hw * s - hh * c);
  ctx.lineTo(x + hw * c + hh * s, y + hw * s - hh * c);
  ctx.lineTo(x + hw * c - hh * s, y + hw * s + hh * c);
  ctx.lineTo(x - hw * c - hh * s, y - hw * s + hh * c);
  ctx.closePath();
}

function traceArea(ctx: Ctx, a: Area, grow = 0) {
  traceRect(ctx, a.x, a.y, a.w + grow * 2, a.h + grow * 2, a.a);
}

/** Adds circles to the current path (one fill for many trees). */
function traceDots(ctx: Ctx, dots: Array<Point & { r: number }>, scale = 1) {
  for (const d of dots) {
    ctx.moveTo(d.x + d.r * scale, d.y);
    ctx.arc(d.x, d.y, d.r * scale, 0, Math.PI * 2);
  }
}

function drawBackdrop(ctx: Ctx, w: number, h: number) {
  ctx.save();
  ctx.globalCompositeOperation = "screen";
  ctx.strokeStyle = "rgba(255, 255, 255, 0.04)";
  ctx.lineWidth = 1;
  const step = 90;
  for (let x = -h; x < w + h; x += step) {
    ctx.beginPath();
    ctx.moveTo(x, 0);
    ctx.lineTo(x + h, h);
    ctx.stroke();
  }
  ctx.restore();
}

// ------------------------------------------------------------------ land

const CROPS = {
  dark: ["150, 200, 120", "190, 200, 120", "120, 190, 160"],
  light: ["190, 170, 90", "130, 170, 90", "170, 140, 100"],
};

function drawFields(ctx: Ctx, fields: Field[], dark: boolean) {
  ctx.save();
  ctx.lineWidth = 1;
  for (const f of fields) {
    const rgb = CROPS[dark ? "dark" : "light"][f.crop];
    ctx.save();
    ctx.translate(f.x, f.y);
    ctx.rotate(f.a);
    ctx.fillStyle = `rgba(${rgb}, ${dark ? 0.06 : 0.2})`;
    ctx.fillRect(-f.w / 2, -f.h / 2, f.w, f.h);
    // Furrows
    ctx.strokeStyle = `rgba(${rgb}, ${dark ? 0.1 : 0.32})`;
    ctx.beginPath();
    if (f.furrow === 0) {
      for (let x = -f.w / 2 + 3; x < f.w / 2; x += 5) {
        ctx.moveTo(x, -f.h / 2 + 1);
        ctx.lineTo(x, f.h / 2 - 1);
      }
    } else {
      for (let y = -f.h / 2 + 3; y < f.h / 2; y += 5) {
        ctx.moveTo(-f.w / 2 + 1, y);
        ctx.lineTo(f.w / 2 - 1, y);
      }
    }
    ctx.stroke();
    ctx.restore();
  }
  ctx.restore();
}

/** Park trees in map coordinates. */
function parkTreesWorld(p: Park): Array<Point & { r: number }> {
  const c = Math.cos(p.a);
  const s = Math.sin(p.a);
  return p.trees.map((t) => ({ x: p.x + t.x * c - t.y * s, y: p.y + t.x * s + t.y * c, r: t.r }));
}

function drawParks(ctx: Ctx, parks: Park[], dark: boolean) {
  for (const p of parks) {
    ctx.save();
    ctx.translate(p.x, p.y);
    ctx.rotate(p.a);
    if (dark) {
      ctx.fillStyle = `rgba(100, 220, 150, ${p.o * 0.35})`;
      ctx.fillRect(-p.w / 2 - 3, -p.h / 2 - 3, p.w + 6, p.h + 6);
      ctx.fillStyle = `rgba(100, 220, 150, ${p.o * 0.8})`;
    } else {
      ctx.fillStyle = `rgba(100, 180, 120, ${p.o * 0.4})`;
      ctx.fillRect(-p.w / 2 - 3, -p.h / 2 - 3, p.w + 6, p.h + 6);
      ctx.fillStyle = `rgba(80, 160, 100, ${p.o * 1.1})`;
    }
    ctx.fillRect(-p.w / 2, -p.h / 2, p.w, p.h);
    ctx.restore();
  }
  drawTrees(ctx, parks.flatMap(parkTreesWorld), dark);
}

function drawTrees(ctx: Ctx, trees: Array<Point & { r: number }>, dark: boolean) {
  if (!trees.length) return;
  ctx.save();
  ctx.fillStyle = dark ? "rgba(90, 210, 140, 0.2)" : "rgba(60, 130, 70, 0.28)";
  ctx.beginPath();
  traceDots(ctx, trees);
  ctx.fill();
  ctx.fillStyle = dark ? "rgba(140, 240, 180, 0.22)" : "rgba(110, 175, 100, 0.4)";
  ctx.beginPath();
  traceDots(ctx, trees, 0.55);
  ctx.fill();
  ctx.restore();
}

// ------------------------------------------------------------- buildings

/** Building colours per district: [glow, body] as "r, g, b". */
const BUILDING_COLORS: Record<District, { dark: [string, string]; light: [string, string] }> = {
  residential: {
    dark: ["101, 245, 255", "160, 210, 255"],
    light: ["100, 160, 220", "80, 140, 200"],
  },
  oldtown: {
    dark: ["179, 123, 255", "205, 175, 255"],
    light: ["150, 120, 220", "120, 90, 190"],
  },
  industrial: {
    dark: ["140, 160, 190", "175, 185, 205"],
    light: ["120, 130, 150", "95, 105, 125"],
  },
};

/** Landmarks (church, station, stadium, cranes) stand out in a warm tone. */
const LANDMARK = { dark: "255, 196, 130", light: "196, 112, 58" };

/** Shadows fall to the lower right, longer for taller buildings. */
function drawShadows(ctx: Ctx, buildings: Building[], dark: boolean) {
  ctx.save();
  ctx.fillStyle = dark ? "rgba(0, 0, 0, 0.32)" : "rgba(20, 40, 80, 0.12)";
  ctx.beginPath();
  for (const b of buildings) {
    traceRect(ctx, b.x + b.height * 0.9, b.y + b.height * 1.2, b.w, b.h, b.a);
  }
  ctx.fill();
  ctx.restore();
}

function drawBuilding(ctx: Ctx, b: Building, dark: boolean) {
  const [glow, body] = BUILDING_COLORS[b.district][dark ? "dark" : "light"];
  const hw = b.w / 2;
  const hh = b.h / 2;
  ctx.save();
  ctx.translate(b.x, b.y);
  ctx.rotate(b.a);

  if (b.kind === "house") {
    // Garden behind the house
    const houseH = b.h * b.houseShare;
    ctx.fillStyle = dark
      ? `rgba(100, 220, 150, ${b.o * 0.45})`
      : `rgba(90, 170, 100, ${b.o * 0.9})`;
    ctx.fillRect(-hw, -hh + houseH, b.w, b.h - houseH);
    ctx.fillStyle = `rgba(${glow}, ${b.o * (dark ? 0.32 : 0.4)})`;
    ctx.fillRect(-hw - 2, -hh - 2, b.w + 4, houseH + 4);
    ctx.fillStyle = `rgba(${body}, ${b.o * (dark ? 1 : 1.2)})`;
    ctx.fillRect(-hw, -hh, b.w, houseH);
  } else {
    ctx.fillStyle = `rgba(${glow}, ${b.o * (dark ? 0.32 : 0.4)})`;
    ctx.fillRect(-hw - 2, -hh - 2, b.w + 4, b.h + 4);
    ctx.fillStyle = `rgba(${body}, ${b.o * (dark ? 1 : 1.2)})`;
    const yard = b.courtyard;
    if (yard) {
      // Perimeter block: the courtyard stays open.
      ctx.beginPath();
      ctx.rect(-hw, -hh, b.w, b.h);
      ctx.rect(-yard.hw, -yard.hh, yard.hw * 2, yard.hh * 2);
      ctx.fill("evenodd");
    } else {
      ctx.fillRect(-hw, -hh, b.w, b.h);
    }
    if (b.kind === "hall") {
      // Saw-tooth roof
      ctx.strokeStyle = `rgba(${glow}, ${b.o * (dark ? 1.4 : 1.6)})`;
      ctx.lineWidth = 1;
      ctx.beginPath();
      for (let x = -hw + 4; x < hw - 1; x += 5) {
        ctx.moveTo(x, -hh + 1.5);
        ctx.lineTo(x, hh - 1.5);
      }
      ctx.stroke();
    }
  }

  // Night: lit windows
  if (dark && b.windows.length) {
    ctx.fillStyle = "rgba(255, 214, 140, 0.55)";
    for (const w of b.windows) ctx.fillRect(w.x - 1.2, w.y - 1.2, 2.4, 2.4);
  }

  ctx.restore();
}

// ----------------------------------------------------------------- water

const WATER = {
  dark: {
    glow: "rgba(150, 200, 255, 0.10)",
    body: "rgba(150, 200, 255, 0.22)",
    line: "rgba(255, 255, 255, 0.08)",
  },
  light: {
    glow: "rgba(80, 130, 200, 0.25)",
    body: "rgba(60, 110, 180, 0.5)",
    line: "rgba(40, 80, 140, 0.3)",
  },
};

function fillBanks(ctx: Ctx, river: River, grow: number) {
  const left = river.bank(1, grow);
  const right = river.bank(-1, grow);
  ctx.beginPath();
  tracePath(ctx, left);
  for (let i = right.length - 1; i >= 0; i--) ctx.lineTo(right[i]!.x, right[i]!.y);
  ctx.closePath();
  ctx.fill();
}

/** Clears the canvas inside the current path: the page background shows as land. */
function punch(ctx: Ctx, trace: () => void) {
  ctx.save();
  ctx.globalCompositeOperation = "destination-out";
  ctx.fillStyle = "#000";
  ctx.beginPath();
  trace();
  ctx.fill();
  ctx.restore();
}

function drawRiver(ctx: Ctx, river: River, harbor: Harbor | null, dark: boolean) {
  if (river.points.length < 2) return;
  const c = WATER[dark ? "dark" : "light"];

  ctx.save();
  ctx.lineCap = "round";
  ctx.lineJoin = "round";
  ctx.fillStyle = c.glow;
  fillBanks(ctx, river, 11);
  if (harbor) {
    ctx.beginPath();
    traceArea(ctx, harbor.basin, 8);
    ctx.fill();
  }
  ctx.fillStyle = c.body;
  fillBanks(ctx, river, 0);
  if (harbor) {
    ctx.beginPath();
    traceArea(ctx, harbor.basin);
    ctx.fill();
  }
  ctx.strokeStyle = c.line;
  ctx.lineWidth = Math.max(3, river.width * 0.22);
  strokePath(ctx, river.points);

  // Quay walls along built-up banks
  ctx.strokeStyle = dark ? "rgba(170, 210, 255, 0.4)" : "rgba(40, 70, 120, 0.5)";
  ctx.lineWidth = 1.6;
  for (const side of [1, -1] as const) {
    const bank = river.bank(side, 0.5);
    ctx.beginPath();
    let open = false;
    for (const [i, p] of bank.entries()) {
      if (river.quay[i]) {
        if (open) ctx.lineTo(p.x, p.y);
        else ctx.moveTo(p.x, p.y);
        open = true;
      } else {
        open = false;
      }
    }
    ctx.stroke();
  }

  const island = river.island;
  if (island) {
    const trace = () =>
      ctx.ellipse(island.x, island.y, island.rx, island.ry, island.angle, 0, Math.PI * 2);
    punch(ctx, trace);
    ctx.beginPath();
    trace();
    ctx.fillStyle = dark ? "rgba(100, 220, 150, 0.06)" : "rgba(100, 170, 110, 0.18)";
    ctx.fill();
    ctx.strokeStyle = dark ? "rgba(170, 210, 255, 0.35)" : "rgba(40, 80, 140, 0.4)";
    ctx.lineWidth = 1.2;
    ctx.stroke();
  }
  ctx.restore();

  if (harbor) drawHarbor(ctx, harbor, dark);
}

function drawHarbor(ctx: Ctx, harbor: Harbor, dark: boolean) {
  const landmark = LANDMARK[dark ? "dark" : "light"];
  ctx.save();
  // Basin edge and piers
  ctx.strokeStyle = dark ? "rgba(170, 210, 255, 0.45)" : "rgba(40, 70, 120, 0.55)";
  ctx.lineWidth = 1.6;
  ctx.beginPath();
  traceArea(ctx, harbor.basin);
  ctx.stroke();
  for (const pier of harbor.piers) {
    punch(ctx, () => traceArea(ctx, pier));
    ctx.beginPath();
    traceArea(ctx, pier);
    ctx.stroke();
  }
  for (const b of harbor.boats) drawBoatShape(ctx, b.x, b.y, b.angle, dark, 1.2);

  // Cranes: a base on the quay and a boom over the water
  ctx.strokeStyle = `rgba(${landmark}, ${dark ? 0.75 : 0.85})`;
  ctx.fillStyle = `rgba(${landmark}, ${dark ? 0.55 : 0.7})`;
  ctx.lineWidth = 1.6;
  for (const c of harbor.cranes) {
    ctx.beginPath();
    traceRect(ctx, c.x, c.y, 6, 6, c.angle);
    ctx.fill();
    ctx.beginPath();
    ctx.moveTo(c.x - Math.cos(c.angle) * 5, c.y - Math.sin(c.angle) * 5);
    ctx.lineTo(c.x + Math.cos(c.angle) * 20, c.y + Math.sin(c.angle) * 20);
    ctx.stroke();
  }
  ctx.restore();
}

function drawBoatShape(ctx: Ctx, x: number, y: number, angle: number, dark: boolean, scale = 1) {
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(angle);
  ctx.scale(scale, scale);
  ctx.fillStyle = dark ? "rgba(230, 240, 255, 0.7)" : "rgba(255, 255, 255, 0.9)";
  ctx.beginPath();
  ctx.moveTo(6, 0);
  ctx.lineTo(2.5, -2.4);
  ctx.lineTo(-5, -2.4);
  ctx.lineTo(-5, 2.4);
  ctx.lineTo(2.5, 2.4);
  ctx.closePath();
  ctx.fill();
  ctx.fillStyle = dark ? "rgba(101, 245, 255, 0.6)" : "rgba(40, 80, 140, 0.6)";
  ctx.fillRect(-3, -1.2, 3.5, 2.4);
  ctx.restore();
}

// --------------------------------------------------------------- transit

function drawRailway(ctx: Ctx, railway: Railway, dark: boolean) {
  ctx.save();
  ctx.lineCap = "butt";
  ctx.lineJoin = "round";
  // Sleepers
  ctx.strokeStyle = dark ? "rgba(200, 215, 240, 0.28)" : "rgba(70, 80, 100, 0.4)";
  ctx.lineWidth = 6;
  ctx.setLineDash([1.6, 4]);
  strokePath(ctx, railway.points);
  ctx.setLineDash([]);
  // Rails
  ctx.strokeStyle = dark ? "rgba(225, 235, 255, 0.5)" : "rgba(55, 65, 85, 0.75)";
  ctx.lineWidth = 1.5;
  strokePath(ctx, railway.points);

  const station = railway.station;
  if (station) {
    const landmark = LANDMARK[dark ? "dark" : "light"];
    ctx.fillStyle = dark ? "rgba(200, 215, 240, 0.22)" : "rgba(90, 100, 120, 0.3)";
    ctx.beginPath();
    traceArea(ctx, station.platform);
    ctx.fill();
    ctx.fillStyle = `rgba(${landmark}, ${dark ? 0.55 : 0.7})`;
    ctx.beginPath();
    traceArea(ctx, station.building);
    ctx.fill();
    ctx.strokeStyle = `rgba(${landmark}, ${dark ? 0.9 : 0.95})`;
    ctx.lineWidth = 1;
    ctx.stroke();
  }
  ctx.restore();
}

/** The part of a bridge road that spans the water, with a short ramp. */
function bridgeSpan(road: Road, river: River): Point[] {
  const pts = samplePolyline(road.path, 4);
  const over = pts.map((p) => river.isNear(p.x, p.y, 7));
  const first = over.indexOf(true);
  const last = over.lastIndexOf(true);
  return first < 0 ? [] : pts.slice(first, last + 1);
}

function drawRoad(ctx: Ctx, road: Road, river: River, dark: boolean) {
  const major = road.type === "major";

  ctx.save();
  ctx.lineCap = "round";
  ctx.lineJoin = "round";

  if (road.isBridge) {
    // Bridge deck with railings, only over the water
    const span = bridgeSpan(road, river);
    if (span.length > 1) {
      ctx.strokeStyle = dark ? "rgba(200, 230, 255, 0.3)" : "rgba(60, 90, 140, 0.45)";
      ctx.lineWidth = 11;
      ctx.lineCap = "butt";
      strokePath(ctx, span);
      ctx.lineCap = "round";
    }
  }

  ctx.strokeStyle = dark ? "rgba(101, 245, 255, 0.08)" : "rgba(100, 160, 220, 0.2)";
  ctx.lineWidth = major ? 8 : 5;
  strokePath(ctx, road.path);

  ctx.strokeStyle = dark ? "rgba(101, 245, 255, 0.24)" : "rgba(60, 130, 200, 0.6)";
  ctx.lineWidth = major ? 2.6 : 1.25;
  strokePath(ctx, road.path);

  ctx.restore();
}

function drawPlaza(ctx: Ctx, plaza: Plaza, dark: boolean) {
  const landmark = LANDMARK[dark ? "dark" : "light"];
  const circle = () => ctx.arc(plaza.x, plaza.y, plaza.r, 0, Math.PI * 2);
  punch(ctx, circle);
  ctx.save();
  ctx.beginPath();
  circle();
  ctx.fillStyle = dark ? "rgba(190, 170, 255, 0.10)" : "rgba(150, 120, 220, 0.14)";
  ctx.fill();
  ctx.strokeStyle = dark ? "rgba(205, 175, 255, 0.4)" : "rgba(120, 90, 190, 0.45)";
  ctx.lineWidth = 1.4;
  ctx.stroke();
  // Paving pattern
  ctx.beginPath();
  ctx.arc(plaza.x, plaza.y, plaza.r - 6, 0, Math.PI * 2);
  ctx.setLineDash([2, 4]);
  ctx.lineWidth = 1;
  ctx.stroke();
  ctx.setLineDash([]);

  const { nave, transept, tower } = plaza.church;
  ctx.fillStyle = `rgba(${landmark}, ${dark ? 0.6 : 0.75})`;
  ctx.beginPath();
  traceArea(ctx, nave);
  traceArea(ctx, transept);
  ctx.fill();
  ctx.fillStyle = `rgba(${landmark}, ${dark ? 0.85 : 0.95})`;
  ctx.beginPath();
  traceArea(ctx, tower);
  ctx.fill();
  ctx.restore();
}

function drawStadium(ctx: Ctx, st: Stadium, dark: boolean) {
  const landmark = LANDMARK[dark ? "dark" : "light"];
  ctx.save();
  ctx.translate(st.x, st.y);
  ctx.rotate(st.a);
  // Stands
  ctx.beginPath();
  ctx.ellipse(0, 0, st.rx, st.ry, 0, 0, Math.PI * 2);
  ctx.ellipse(0, 0, st.rx - 9, st.ry - 8, 0, 0, Math.PI * 2);
  ctx.fillStyle = `rgba(${landmark}, ${dark ? 0.35 : 0.45})`;
  ctx.fill("evenodd");
  ctx.strokeStyle = `rgba(${landmark}, ${dark ? 0.8 : 0.9})`;
  ctx.lineWidth = 1.2;
  ctx.beginPath();
  ctx.ellipse(0, 0, st.rx, st.ry, 0, 0, Math.PI * 2);
  ctx.stroke();
  // Pitch
  const pw = (st.rx - 12) * 1.5;
  const ph = (st.ry - 11) * 1.4;
  ctx.fillStyle = dark ? "rgba(100, 220, 150, 0.3)" : "rgba(80, 160, 100, 0.45)";
  ctx.fillRect(-pw / 2, -ph / 2, pw, ph);
  ctx.strokeStyle = dark ? "rgba(255, 255, 255, 0.35)" : "rgba(255, 255, 255, 0.8)";
  ctx.lineWidth = 0.8;
  ctx.strokeRect(-pw / 2, -ph / 2, pw, ph);
  ctx.beginPath();
  ctx.moveTo(0, -ph / 2);
  ctx.lineTo(0, ph / 2);
  ctx.moveTo(ph * 0.18, 0);
  ctx.arc(0, 0, ph * 0.18, 0, Math.PI * 2);
  ctx.stroke();
  ctx.restore();
}

/** Night: warm street lamps along major roads. */
function drawLamps(ctx: Ctx, lamps: City["lamps"]) {
  ctx.save();
  ctx.fillStyle = "rgba(255, 200, 120, 0.07)";
  ctx.beginPath();
  for (const l of lamps) {
    ctx.moveTo(l.x + 8, l.y);
    ctx.arc(l.x, l.y, 8, 0, Math.PI * 2);
  }
  ctx.fill();

  ctx.fillStyle = "rgba(255, 222, 160, 0.85)";
  ctx.beginPath();
  for (const l of lamps) {
    ctx.moveTo(l.x + 1.4, l.y);
    ctx.arc(l.x, l.y, 1.4, 0, Math.PI * 2);
  }
  ctx.fill();
  ctx.restore();
}

// ---------------------------------------------------------------- labels

/** Labels use the plain UI font: the display font is hard to read this small. */
const FONT =
  'ui-sans-serif, system-ui, -apple-system, "Segoe UI", Roboto, Helvetica, Arial, sans-serif';

/** Which labels show at which zoom level. */
export function labelVisible(kind: Label["kind"], zoom: number): boolean {
  if (kind === "district") return zoom <= 1.7;
  if (kind === "street") return zoom >= 1.25;
  return true;
}

function labelStyle(kind: Label["kind"], zoom: number) {
  if (kind === "district")
    return { size: 12, font: `${12 / zoom}px ${FONT}`, spacing: 3, upper: true };
  if (kind === "river")
    return { size: 12, font: `italic ${12 / zoom}px ${FONT}`, spacing: 2, upper: false };
  return { size: 10, font: `${10 / zoom}px ${FONT}`, spacing: 0.5, upper: false };
}

/**
 * Map labels at a constant screen size. Labels that would sit under a link
 * marker or overlap an earlier label are left out.
 */
function drawLabels(ctx: Ctx, labels: Label[], view: View, dark: boolean, avoid: Point[]) {
  const placed: Array<{ x: number; y: number; r: number }> = [];
  const order: Label["kind"][] = ["district", "river", "street"];
  ctx.save();
  ctx.textAlign = "center";
  ctx.textBaseline = "middle";
  ctx.lineJoin = "round";
  for (const kind of order) {
    if (!labelVisible(kind, view.zoom)) continue;
    const style = labelStyle(kind, view.zoom);
    ctx.font = style.font;
    if ("letterSpacing" in ctx) ctx.letterSpacing = `${style.spacing / view.zoom}px`;
    ctx.lineWidth = 3 / view.zoom;
    ctx.strokeStyle = dark ? "rgba(6, 10, 24, 0.8)" : "rgba(255, 255, 255, 0.85)";
    ctx.fillStyle =
      kind === "river"
        ? dark
          ? "rgba(170, 215, 255, 0.85)"
          : "rgba(30, 75, 140, 0.9)"
        : kind === "district"
          ? dark
            ? "rgba(215, 200, 255, 0.78)"
            : "rgba(70, 50, 140, 0.85)"
          : dark
            ? "rgba(210, 230, 255, 0.78)"
            : "rgba(30, 50, 90, 0.85)";

    for (const l of labels) {
      if (l.kind !== kind) continue;
      const sx = l.x * view.zoom + view.x;
      const sy = l.y * view.zoom + view.y;
      if (sx < -100 || sy < -40 || sx > view.width + 100 || sy > view.height + 40) continue;
      const text = style.upper ? l.text.toUpperCase() : l.text;
      const r = (ctx.measureText(text).width * view.zoom) / 2 + 6;
      if (
        avoid.some(
          (p) => Math.hypot(p.x * view.zoom + view.x - sx, p.y * view.zoom + view.y - sy) < r + 46,
        )
      )
        continue;
      if (placed.some((p) => Math.hypot(p.x - sx, p.y - sy) < p.r + r)) continue;
      placed.push({ x: sx, y: sy, r });
      ctx.save();
      ctx.translate(l.x, l.y);
      ctx.rotate(l.angle);
      ctx.strokeText(text, 0, 0);
      ctx.fillText(text, 0, 0);
      ctx.restore();
    }
  }
  ctx.restore();
}

/** Picks a round scale-bar length (metres; 1 map px = 1 m) about 60–140 px long. */
export function scaleBarMetres(zoom: number): number {
  for (const m of [10, 20, 25, 50, 100, 200, 250, 500, 1000]) {
    if (m * zoom >= 60) return m;
  }
  return 1000;
}

/** Scale bar and compass rose in the top-right corner (screen space). */
function drawMapFurniture(ctx: Ctx, view: View, dark: boolean) {
  const ink = dark ? "rgba(210, 230, 255, 0.8)" : "rgba(30, 50, 90, 0.85)";
  const halo = dark ? "rgba(6, 10, 24, 0.7)" : "rgba(255, 255, 255, 0.85)";
  const metres = scaleBarMetres(view.zoom);
  const len = metres * view.zoom;
  const right = view.width - 18;
  const y = 26;

  ctx.save();
  ctx.lineCap = "round";
  const bar = () => {
    ctx.beginPath();
    ctx.moveTo(right - len, y - 4);
    ctx.lineTo(right - len, y);
    ctx.lineTo(right, y);
    ctx.lineTo(right, y - 4);
    ctx.moveTo(right - len / 2, y);
    ctx.lineTo(right - len / 2, y - 2.5);
  };
  ctx.strokeStyle = halo;
  ctx.lineWidth = 4;
  bar();
  ctx.stroke();
  ctx.strokeStyle = ink;
  ctx.lineWidth = 1.5;
  bar();
  ctx.stroke();

  ctx.font = `11px ${FONT}`;
  ctx.textAlign = "center";
  ctx.textBaseline = "bottom";
  ctx.lineWidth = 3;
  ctx.strokeStyle = halo;
  ctx.fillStyle = ink;
  const text = metres >= 1000 ? `${metres / 1000} km` : `${metres} m`;
  ctx.strokeText(text, right - len / 2, y - 6);
  ctx.fillText(text, right - len / 2, y - 6);

  // Compass rose
  const cx = right - 12;
  const cy = y + 32;
  ctx.beginPath();
  ctx.arc(cx, cy, 12, 0, Math.PI * 2);
  ctx.fillStyle = halo;
  ctx.fill();
  ctx.strokeStyle = ink;
  ctx.lineWidth = 1;
  ctx.stroke();
  ctx.beginPath();
  ctx.moveTo(cx, cy - 10);
  ctx.lineTo(cx + 3.5, cy);
  ctx.lineTo(cx - 3.5, cy);
  ctx.closePath();
  ctx.fillStyle = ink;
  ctx.fill();
  ctx.beginPath();
  ctx.moveTo(cx, cy + 10);
  ctx.lineTo(cx + 3.5, cy);
  ctx.lineTo(cx - 3.5, cy);
  ctx.closePath();
  ctx.strokeStyle = ink;
  ctx.stroke();
  ctx.font = `10px ${FONT}`;
  ctx.textBaseline = "middle";
  ctx.fillStyle = ink;
  ctx.strokeStyle = halo;
  ctx.lineWidth = 3;
  ctx.strokeText("N", cx, cy - 19);
  ctx.fillText("N", cx, cy - 19);
  ctx.restore();
}

// ---------------------------------------------------------------- motion

/** Dashes drifting downstream; time in ms (frozen with reduced motion). */
function drawRiverFlow(ctx: Ctx, lanes: [Point[], Point[]], dark: boolean, time: number) {
  ctx.save();
  ctx.lineCap = "round";
  ctx.lineJoin = "round";
  ctx.lineWidth = 1.6;
  ctx.setLineDash([14, 46]);
  ctx.strokeStyle = dark ? "rgba(200, 230, 255, 0.22)" : "rgba(255, 255, 255, 0.55)";
  ctx.lineDashOffset = -time * 0.012;
  strokePath(ctx, lanes[0]);
  ctx.lineDashOffset = -time * 0.009 - 23;
  strokePath(ctx, lanes[1]);
  ctx.restore();
}

function drawTraffic(ctx: Ctx, city: City, dark: boolean) {
  const { traffic } = city;
  const n = traffic.active;
  const dots: Array<Point & { r: number }> = [];
  for (let k = 0; k < n; k++) {
    const v = traffic.vehicles[k]!;
    const p = traffic.position(v);
    dots.push({ x: p.x, y: p.y, r: v.r });
  }
  ctx.save();
  ctx.fillStyle = dark ? "rgba(255, 255, 255, 0.12)" : "rgba(100, 160, 220, 0.2)";
  ctx.beginPath();
  traceDots(ctx, dots, 3.2);
  ctx.fill();
  ctx.fillStyle = dark ? "rgba(101, 245, 255, 0.65)" : "rgba(80, 140, 200, 0.7)";
  ctx.beginPath();
  traceDots(ctx, dots);
  ctx.fill();
  ctx.restore();
}

function drawTrain(ctx: Ctx, city: City, dark: boolean) {
  const cars = trainCars(city);
  if (!cars.length) return;
  ctx.save();
  ctx.fillStyle = dark ? "rgba(255, 120, 150, 0.85)" : "rgba(200, 40, 70, 0.85)";
  ctx.beginPath();
  for (const c of cars) traceRect(ctx, c.x, c.y, TRAIN_CAR_LENGTH, 4.6, c.angle);
  ctx.fill();
  if (dark) {
    ctx.fillStyle = "rgba(255, 230, 180, 0.8)";
    ctx.beginPath();
    for (const c of cars) traceRect(ctx, c.x, c.y, TRAIN_CAR_LENGTH - 4, 1.4, c.angle);
    ctx.fill();
  }
  ctx.restore();
}

export interface View {
  x: number;
  y: number;
  zoom: number;
  /** Viewport size in CSS pixels. */
  width: number;
  height: number;
}

/**
 * Draws the city through the camera. The still parts (land, buildings,
 * water, streets, landmarks, lamps, labels) are cached in an offscreen layer
 * that is only redrawn when the camera, the size, the theme or the city
 * changes; every frame then copies that layer and adds the moving parts
 * (water, boats, train, traffic).
 */
export class CityRenderer {
  private readonly layer = document.createElement("canvas");
  private readonly layerCtx = context2d(this.layer);
  private city: City | null = null;
  private key = "";
  private lanes: [Point[], Point[]] = [[], []];
  private avoid: Point[] = [];

  private readonly ctx: CanvasRenderingContext2D;

  constructor(ctx: CanvasRenderingContext2D) {
    this.ctx = ctx;
  }

  /** Map points labels must keep clear of (the link markers). */
  setAvoid(points: Point[]) {
    this.avoid = points;
    this.invalidate();
  }

  /** Forces the still layer to be redrawn, e.g. once web fonts have loaded. */
  invalidate() {
    this.key = "";
  }

  /** time (ms) drives the water; dark mode is night, with lights. */
  render(city: City, view: View, dark: boolean, time: number, dpr: number) {
    const key = `${view.x}|${view.y}|${view.zoom}|${view.width}|${view.height}|${dark}|${dpr}`;
    if (city !== this.city) {
      this.city = city;
      this.lanes = [city.river.lane(-0.36), city.river.lane(0.36)];
      this.key = "";
    }
    if (key !== this.key) {
      this.key = key;
      this.drawStill(city, view, dark, dpr);
    }

    const ctx = this.ctx;
    ctx.clearRect(0, 0, view.width, view.height);
    ctx.drawImage(this.layer, 0, 0, view.width, view.height);

    ctx.save();
    ctx.translate(view.x, view.y);
    ctx.scale(view.zoom, view.zoom);
    drawRiverFlow(ctx, this.lanes, dark, time);
    for (const boat of city.boats) {
      const p = boatPosition(city.river, boat);
      drawBoatShape(ctx, p.x, p.y, p.angle, dark);
    }
    drawTrain(ctx, city, dark);
    drawTraffic(ctx, city, dark);
    ctx.restore();
  }

  private drawStill(city: City, view: View, dark: boolean, dpr: number) {
    const w = Math.floor(view.width * dpr);
    const h = Math.floor(view.height * dpr);
    if (this.layer.width !== w || this.layer.height !== h) {
      this.layer.width = w;
      this.layer.height = h;
    }
    const ctx = this.layerCtx;
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    ctx.clearRect(0, 0, view.width, view.height);
    ctx.fillStyle = dark ? "rgba(0, 0, 0, 0.08)" : "rgba(0, 0, 0, 0.02)";
    ctx.fillRect(0, 0, view.width, view.height);

    ctx.save();
    ctx.translate(view.x, view.y);
    ctx.scale(view.zoom, view.zoom);

    drawBackdrop(ctx, city.width, city.height);
    drawFields(ctx, city.fields, dark);
    drawParks(ctx, city.parks, dark);
    drawShadows(ctx, city.buildings, dark);
    for (const b of city.buildings) drawBuilding(ctx, b, dark);
    drawRiver(ctx, city.river, city.harbor, dark);
    drawRailway(ctx, city.railway, dark);
    for (const r of city.roads) drawRoad(ctx, r, city.river, dark);
    if (city.plaza) drawPlaza(ctx, city.plaza, dark);
    if (city.stadium) drawStadium(ctx, city.stadium, dark);
    drawTrees(ctx, city.trees, dark);
    if (dark) drawLamps(ctx, city.lamps);
    drawLabels(ctx, city.labels, view, dark, this.avoid);

    ctx.restore();
    drawMapFurniture(ctx, view, dark);
  }
}
