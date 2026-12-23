import type { City } from "../generator/city";
import type { District } from "../generator/districts";
import type { Point } from "../generator/geometry";
import type { Building, Park } from "../generator/lots";
import type { River } from "../generator/river";
import type { Road } from "../generator/roads";

function strokePath(ctx: CanvasRenderingContext2D, points: Point[]) {
  ctx.beginPath();
  ctx.moveTo(points[0].x, points[0].y);
  for (let i = 1; i < points.length; i++) ctx.lineTo(points[i].x, points[i].y);
  ctx.stroke();
}

function drawBackdrop(ctx: CanvasRenderingContext2D, w: number, h: number) {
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

/** Dashes drifting downstream; time in ms (frozen with reduced motion). */
function drawRiverFlow(
  ctx: CanvasRenderingContext2D,
  river: River,
  dark: boolean,
  time: number,
) {
  ctx.save();
  ctx.lineCap = "round";
  ctx.lineJoin = "round";
  ctx.lineWidth = 1.6;
  ctx.setLineDash([14, 46]);
  ctx.lineDashOffset = -time * 0.012;
  ctx.strokeStyle = dark ? "rgba(200, 230, 255, 0.22)" : "rgba(255, 255, 255, 0.55)";
  // Two lanes, shifted across the river
  const shift = river.width * 0.18;
  const [sx, sy] = river.isVertical ? [shift, 0] : [0, shift];
  ctx.translate(-sx, -sy);
  strokePath(ctx, river.points);
  ctx.lineDashOffset = -time * 0.009 - 23;
  ctx.translate(2 * sx, 2 * sy);
  strokePath(ctx, river.points);
  ctx.restore();
}

function drawRiver(ctx: CanvasRenderingContext2D, river: River, dark: boolean) {
  if (river.points.length < 2) return;
  const colors = dark
    ? ["rgba(150, 200, 255, 0.10)", "rgba(150, 200, 255, 0.22)", "rgba(255, 255, 255, 0.08)"]
    : ["rgba(80, 130, 200, 0.25)", "rgba(60, 110, 180, 0.5)", "rgba(40, 80, 140, 0.3)"];
  const widths = [river.width + 22, river.width, Math.max(3, river.width * 0.22)];

  ctx.save();
  ctx.lineCap = "round";
  ctx.lineJoin = "round";
  for (let i = 0; i < 3; i++) {
    ctx.strokeStyle = colors[i];
    ctx.lineWidth = widths[i];
    strokePath(ctx, river.points);
  }
  ctx.restore();
}

function drawRoad(ctx: CanvasRenderingContext2D, road: Road, dark: boolean) {
  const major = road.type === "major";

  ctx.save();
  ctx.lineCap = "round";
  ctx.lineJoin = "round";

  ctx.strokeStyle = dark ? "rgba(101, 245, 255, 0.08)" : "rgba(100, 160, 220, 0.2)";
  ctx.lineWidth = major ? 8 : 5;
  strokePath(ctx, road.path);

  ctx.strokeStyle = dark ? "rgba(101, 245, 255, 0.24)" : "rgba(60, 130, 200, 0.6)";
  ctx.lineWidth = major ? 2.6 : 1.25;
  strokePath(ctx, road.path);

  ctx.restore();
}

function drawTraffic(ctx: CanvasRenderingContext2D, road: Road, dark: boolean) {
  ctx.save();
  for (const dot of road.dots) {
    const p = road.pointAt(dot.t);
    ctx.fillStyle = dark ? "rgba(255, 255, 255, 0.12)" : "rgba(100, 160, 220, 0.2)";
    ctx.beginPath();
    ctx.arc(p.x, p.y, dot.r * 3.2, 0, Math.PI * 2);
    ctx.fill();

    ctx.fillStyle = dark ? "rgba(101, 245, 255, 0.65)" : "rgba(80, 140, 200, 0.7)";
    ctx.beginPath();
    ctx.arc(p.x, p.y, dot.r, 0, Math.PI * 2);
    ctx.fill();
  }

  ctx.restore();
}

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

function drawBuilding(ctx: CanvasRenderingContext2D, b: Building, dark: boolean) {
  const [glow, body] = BUILDING_COLORS[b.district][dark ? "dark" : "light"];
  ctx.save();
  ctx.translate(b.x, b.y);
  ctx.rotate(b.a);

  ctx.fillStyle = `rgba(${glow}, ${b.o * (dark ? 0.32 : 0.4)})`;
  ctx.fillRect(-b.w / 2 - 2, -b.h / 2 - 2, b.w + 4, b.h + 4);

  ctx.fillStyle = `rgba(${body}, ${b.o * (dark ? 1 : 1.2)})`;
  ctx.fillRect(-b.w / 2, -b.h / 2, b.w, b.h);

  // Night: lit windows
  if (dark && b.windows.length) {
    ctx.fillStyle = "rgba(255, 214, 140, 0.55)";
    for (const w of b.windows) ctx.fillRect(w.x - 1.2, w.y - 1.2, 2.4, 2.4);
  }

  ctx.restore();
}

/** Night: warm street lamps along major roads. */
function drawLamps(ctx: CanvasRenderingContext2D, lamps: City["lamps"]) {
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

function drawPark(ctx: CanvasRenderingContext2D, p: Park, dark: boolean) {
  ctx.save();
  ctx.translate(p.x, p.y);
  ctx.rotate(p.a);

  if (dark) {
    ctx.fillStyle = `rgba(100, 220, 150, ${p.o * 0.35})`;
    ctx.fillRect(-p.w / 2 - 3, -p.h / 2 - 3, p.w + 6, p.h + 6);
    ctx.fillStyle = `rgba(100, 220, 150, ${p.o})`;
    ctx.fillRect(-p.w / 2, -p.h / 2, p.w, p.h);
    ctx.strokeStyle = `rgba(255, 255, 255, ${p.o * 0.28})`;
  } else {
    ctx.fillStyle = `rgba(100, 180, 120, ${p.o * 0.4})`;
    ctx.fillRect(-p.w / 2 - 3, -p.h / 2 - 3, p.w + 6, p.h + 6);
    ctx.fillStyle = `rgba(80, 160, 100, ${p.o * 1.2})`;
    ctx.fillRect(-p.w / 2, -p.h / 2, p.w, p.h);
    ctx.strokeStyle = `rgba(60, 140, 80, ${p.o * 0.4})`;
  }

  ctx.lineWidth = 1;
  for (let i = -p.w / 2; i < p.w / 2; i += 8) {
    ctx.beginPath();
    ctx.moveTo(i, -p.h / 2);
    ctx.lineTo(i + 14, p.h / 2);
    ctx.stroke();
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
 * Draws the city through the camera. The still parts (backdrop, buildings,
 * parks, river, streets, lamps) are cached in an offscreen layer that is only
 * redrawn when the camera, the size, the theme or the city changes; every
 * frame then copies that layer and adds the moving parts (water, traffic).
 */
export class CityRenderer {
  private layer = document.createElement("canvas");
  private layerCtx = this.layer.getContext("2d") as CanvasRenderingContext2D;
  private city: City | null = null;
  private key = "";

  constructor(private ctx: CanvasRenderingContext2D) {}

  /** time (ms) drives the water; dark mode is night, with lights. */
  render(city: City, view: View, dark: boolean, time: number, dpr: number) {
    const key = `${view.x}|${view.y}|${view.zoom}|${view.width}|${view.height}|${dark}|${dpr}`;
    if (city !== this.city || key !== this.key) {
      this.city = city;
      this.key = key;
      this.drawStill(city, view, dark, dpr);
    }

    const ctx = this.ctx;
    ctx.clearRect(0, 0, view.width, view.height);
    ctx.drawImage(this.layer, 0, 0, view.width, view.height);

    ctx.save();
    ctx.translate(view.x, view.y);
    ctx.scale(view.zoom, view.zoom);
    drawRiverFlow(ctx, city.river, dark, time);
    for (const r of city.roads) drawTraffic(ctx, r, dark);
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
    for (const b of city.buildings) drawBuilding(ctx, b, dark);
    for (const p of city.parks) drawPark(ctx, p, dark);
    drawRiver(ctx, city.river, dark);
    for (const r of city.roads) drawRoad(ctx, r, dark);
    if (dark) drawLamps(ctx, city.lamps);

    ctx.restore();
  }
}

/** Advances the traffic by elapsed milliseconds. */
export function stepCity(city: City, ms: number) {
  const frames = ms / (1000 / 60);
  for (const r of city.roads) r.step(frames);
}
