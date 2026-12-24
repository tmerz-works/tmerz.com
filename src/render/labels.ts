/**
 * Names on the map, the scale bar and the compass.
 */
import type { Point } from "../generator/geometry";
import type { Label } from "../generator/labels";
import { type Ctx, type View } from "./canvas";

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
export function drawLabels(ctx: Ctx, labels: Label[], view: View, dark: boolean, avoid: Point[]) {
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
export function drawMapFurniture(ctx: Ctx, view: View, dark: boolean) {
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
