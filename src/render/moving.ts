/**
 * Moving parts drawn every frame: river flow, traffic and the train.
 */
import type { City } from "../generator/city";
import type { Point } from "../generator/geometry";
import { trainCars, TRAIN_CAR_LENGTH } from "../generator/motion";
import { strokePath, traceDots, traceRect, type Ctx } from "./canvas";

/** Dashes drifting downstream; time in ms (frozen with reduced motion). */
export function drawRiverFlow(ctx: Ctx, lanes: [Point[], Point[]], dark: boolean, time: number) {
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

export function drawTraffic(ctx: Ctx, city: City, dark: boolean) {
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

export function drawTrain(ctx: Ctx, city: City, dark: boolean) {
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
