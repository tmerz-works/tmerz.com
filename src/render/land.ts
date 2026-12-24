/**
 * Land: the backdrop hatching, fields, parks and trees.
 */
import type { Point } from "../generator/geometry";
import type { Field, Park } from "../generator/lots";
import { traceDots, type Ctx } from "./canvas";

export function drawBackdrop(ctx: Ctx, w: number, h: number) {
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

const CROPS = {
  dark: ["150, 200, 120", "190, 200, 120", "120, 190, 160"],
  light: ["190, 170, 90", "130, 170, 90", "170, 140, 100"],
};

export function drawFields(ctx: Ctx, fields: Field[], dark: boolean) {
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

export function drawParks(ctx: Ctx, parks: Park[], dark: boolean) {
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

export function drawTrees(ctx: Ctx, trees: Array<Point & { r: number }>, dark: boolean) {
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
