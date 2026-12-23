/**
 * Landing page: a procedurally generated city map with the profile card in
 * the centre and link markers placed around it.
 */
import "./styles.css";

import { scheduleAnalytics } from "./analytics";
import { LINKS } from "./content/links";
import { generateCity, type City } from "./generator/city";
import { CFG } from "./generator/config";
import { placeMarkerPositions } from "./generator/markers";
import { mulberry32, randomSeed } from "./generator/rng";
import {
  camera,
  centerCamera,
  flyToFit,
  updateFlight,
  world,
} from "./input/camera";
import { attachKeyboard } from "./input/keyboard";
import { attachPointerInput } from "./input/pointer";
import { drawCity, stepCity } from "./render/draw";
import { createMainCard } from "./ui/card";
import { isMobile } from "./ui/device";
import { onMarkerMouseDown, syncEditMode, toggleEditMode } from "./ui/editMode";
import {
  createLinkMarker,
  getMainCardBounds,
  makeExclusionTest,
  updateMarkerPositions,
} from "./ui/markers";
import {
  initializeTheme,
  isDarkMode,
  toggleMode,
  updateToggleLabel,
} from "./ui/theme";

scheduleAnalytics();

const canvas = document.getElementById("map") as HTMLCanvasElement;
const ctx = canvas.getContext("2d", { alpha: true }) as CanvasRenderingContext2D;
const markersEl = document.getElementById("markers") as HTMLElement;

(document.querySelector("#year") as HTMLElement).innerText = new Date()
  .getFullYear()
  .toString();

let city: City;
let markerPositions: Array<{ x: number; y: number }> = [];

function resize() {
  const dpr = Math.max(1, Math.floor(window.devicePixelRatio || 1));
  world.width = Math.floor(window.innerWidth * CFG.mapScale);
  world.height = Math.floor(window.innerHeight * CFG.mapScale);

  canvas.width = Math.floor(window.innerWidth * dpr);
  canvas.height = Math.floor(window.innerHeight * dpr);
  canvas.style.width = `${window.innerWidth}px`;
  canvas.style.height = `${window.innerHeight}px`;
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);

  centerCamera();
}

const toggleEdit = () => toggleEditMode(markersEl);

function placeMarkers(seed: number) {
  markersEl.innerHTML = "";
  markersEl.appendChild(
    createMainCard({
      onRecreate: recreate,
      onToggleMode: toggleMode,
      onToggleEdit: toggleEdit,
    }),
  );

  const main = getMainCardBounds(world.width, world.height);
  const anchor = { x: main.centerX, y: main.centerY };
  const positions = placeMarkerPositions({
    roads: city.roads,
    count: LINKS.length,
    viewport: {
      minX: (world.width - window.innerWidth) / 2,
      maxX: (world.width + window.innerWidth) / 2,
      minY: (world.height - window.innerHeight) / 2,
      maxY: (world.height + window.innerHeight) / 2,
    },
    padding: CFG.markerPadding,
    minDistance: CFG.markerMinDistance,
    anchors: [anchor],
    isExcluded: makeExclusionTest(world.width, world.height),
    rng: mulberry32(seed ^ 0x9e3779b9),
  });

  markerPositions = [anchor];
  positions.forEach((pos, i) => {
    if (!pos) return;
    markerPositions.push(pos);
    const el = createLinkMarker(LINKS[i], pos);
    if (!isMobile) el.addEventListener("mousedown", onMarkerMouseDown);
    markersEl.appendChild(el);
  });

  updateToggleLabel();
  syncEditMode(markersEl);
}

function generateAll(seed = randomSeed()) {
  city = generateCity({ width: world.width, height: world.height, seed });
  placeMarkers(seed);
}

function recreate() {
  generateAll();
  flyToFit(markerPositions);
}

// ====== DRAW LOOP ======
const lastCamera = { x: NaN, y: NaN, zoom: NaN };

function frame(now: number) {
  updateFlight(now);

  if (
    camera.x !== lastCamera.x ||
    camera.y !== lastCamera.y ||
    camera.zoom !== lastCamera.zoom
  ) {
    Object.assign(lastCamera, camera);
    updateMarkerPositions(markersEl);
  }

  stepCity(city);
  drawCity(
    ctx,
    city,
    { ...camera, width: window.innerWidth, height: window.innerHeight },
    isDarkMode(),
  );

  requestAnimationFrame(frame);
}

// ====== INIT ======
function init() {
  initializeTheme();
  resize();
  generateAll();
  flyToFit(markerPositions);
  requestAnimationFrame(frame);

  window.addEventListener("resize", () => {
    resize();
    generateAll();
  });
  attachKeyboard({ recreate, toggleMode, toggleEdit });
  attachPointerInput(canvas);
}

init();
