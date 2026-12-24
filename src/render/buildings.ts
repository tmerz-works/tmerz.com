/**
 * Buildings with their shadows and, at night, lit windows.
 */
import type { District } from "../generator/districts";
import type { Building } from "../generator/lots";
import { traceRect, type Ctx } from "./canvas";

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

/** Shadows fall to the lower right, longer for taller buildings. */
export function drawShadows(ctx: Ctx, buildings: Building[], dark: boolean) {
  ctx.save();
  ctx.fillStyle = dark ? "rgba(0, 0, 0, 0.32)" : "rgba(20, 40, 80, 0.12)";
  ctx.beginPath();
  for (const b of buildings) {
    traceRect(ctx, b.x + b.height * 0.9, b.y + b.height * 1.2, b.w, b.h, b.a);
  }
  ctx.fill();
  ctx.restore();
}

export function drawBuilding(ctx: Ctx, b: Building, dark: boolean) {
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
