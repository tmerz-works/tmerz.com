/**
 * Water: the river with its banks, quays and island, the harbour, boats.
 */
import type { Harbor } from "../generator/landmarks";
import type { River } from "../generator/river";
import { LANDMARK, strokePath, traceArea, tracePath, traceRect, type Ctx } from "./canvas";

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
export function punch(ctx: Ctx, trace: () => void) {
  ctx.save();
  ctx.globalCompositeOperation = "destination-out";
  ctx.fillStyle = "#000";
  ctx.beginPath();
  trace();
  ctx.fill();
  ctx.restore();
}

export function drawRiver(ctx: Ctx, river: River, harbor: Harbor | null, dark: boolean) {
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

export function drawBoatShape(
  ctx: Ctx,
  x: number,
  y: number,
  angle: number,
  dark: boolean,
  scale = 1,
) {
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
