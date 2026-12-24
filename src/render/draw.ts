/**
 * The map renderer. The layers live in their own modules: land, buildings,
 * water, transit (streets, railway, square, stadium, lamps), labels and
 * moving (river flow, traffic, train); canvas has the shared helpers.
 */
import type { City } from "../generator/city";
import type { Point } from "../generator/geometry";
import { boatPosition } from "../generator/motion";
import { context2d } from "../ui/dom";
import { drawBuilding, drawShadows } from "./buildings";
import type { View } from "./canvas";
import { drawLabels, drawMapFurniture } from "./labels";
import { drawBackdrop, drawFields, drawParks, drawTrees } from "./land";
import { drawRiverFlow, drawTraffic, drawTrain } from "./moving";
import { drawLamps, drawPlaza, drawRailway, drawRoad, drawStadium } from "./transit";
import { drawBoatShape, drawRiver } from "./water";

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
