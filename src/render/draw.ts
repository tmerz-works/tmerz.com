import type { City } from "../generator/city";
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

function drawBuilding(ctx: CanvasRenderingContext2D, b: Building, dark: boolean) {
  ctx.save();
  ctx.translate(b.x, b.y);
  ctx.rotate(b.a);

  ctx.fillStyle = dark
    ? `rgba(101, 245, 255, ${b.o * 0.32})`
    : `rgba(100, 160, 220, ${b.o * 0.4})`;
  ctx.fillRect(-b.w / 2 - 2, -b.h / 2 - 2, b.w + 4, b.h + 4);

  ctx.fillStyle = dark
    ? `rgba(160, 210, 255, ${b.o})`
    : `rgba(80, 140, 200, ${b.o * 1.2})`;
  ctx.fillRect(-b.w / 2, -b.h / 2, b.w, b.h);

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

/** Draws one frame of the city as seen through the camera. */
export function drawCity(
  ctx: CanvasRenderingContext2D,
  city: City,
  view: View,
  dark: boolean,
) {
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

  ctx.restore();
}

/** Advances moving parts of the city (traffic) by one frame. */
export function stepCity(city: City) {
  for (const r of city.roads) r.step();
}
