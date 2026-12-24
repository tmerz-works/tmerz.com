/**
 * Canvas helpers shared by the map layers: path tracing and the view.
 */
import type { Point } from "../generator/geometry";
import type { Area } from "../generator/landmarks";

export type Ctx = CanvasRenderingContext2D;

export function tracePath(ctx: Ctx, points: Point[]) {
  const first = points[0];
  if (!first) return;
  ctx.moveTo(first.x, first.y);
  for (let i = 1; i < points.length; i++) ctx.lineTo(points[i]!.x, points[i]!.y);
}

export function strokePath(ctx: Ctx, points: Point[]) {
  ctx.beginPath();
  tracePath(ctx, points);
  ctx.stroke();
}

/** Adds a rotated rectangle (centre x, y) to the current path. */
export function traceRect(ctx: Ctx, x: number, y: number, w: number, h: number, a: number) {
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

export function traceArea(ctx: Ctx, a: Area, grow = 0) {
  traceRect(ctx, a.x, a.y, a.w + grow * 2, a.h + grow * 2, a.a);
}

/** Adds circles to the current path (one fill for many trees). */
export function traceDots(ctx: Ctx, dots: Array<Point & { r: number }>, scale = 1) {
  for (const d of dots) {
    ctx.moveTo(d.x + d.r * scale, d.y);
    ctx.arc(d.x, d.y, d.r * scale, 0, Math.PI * 2);
  }
}

export interface View {
  x: number;
  y: number;
  zoom: number;
  /** Viewport size in CSS pixels. */
  width: number;
  height: number;
}

/** Landmarks (church, station, stadium, cranes) stand out in a warm tone. */
export const LANDMARK = { dark: "255, 196, 130", light: "196, 112, 58" };
