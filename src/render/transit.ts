/**
 * Streets, bridges, the railway, the market square, the stadium, lamps.
 */
import type { City } from "../generator/city";
import type { Point } from "../generator/geometry";
import type { Plaza, Railway, Stadium } from "../generator/landmarks";
import type { River } from "../generator/river";
import type { Road } from "../generator/roads";
import { samplePolyline } from "../generator/spatial";
import { LANDMARK, strokePath, traceArea, type Ctx } from "./canvas";
import { punch } from "./water";

export function drawRailway(ctx: Ctx, railway: Railway, dark: boolean) {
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

export function drawRoad(ctx: Ctx, road: Road, river: River, dark: boolean) {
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

export function drawPlaza(ctx: Ctx, plaza: Plaza, dark: boolean) {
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

export function drawStadium(ctx: Ctx, st: Stadium, dark: boolean) {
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
export function drawLamps(ctx: Ctx, lamps: City["lamps"]) {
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
