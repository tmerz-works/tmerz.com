/**
 * Landing page: a procedurally generated city map with the profile card in
 * the centre and link markers placed around it.
 */
import "./styles.css";

import { scheduleAnalytics } from "./analytics";
import { PLACES } from "./content/places";
import { generateCity, type City } from "./generator/city";
import { stepCity } from "./generator/motion";
import { CFG } from "./generator/config";
import { placeMarkerPositions } from "./generator/markers";
import { mulberry32, randomSeed } from "./generator/rng";
import {
  camera,
  centerCamera,
  flyToFit,
  isFlying,
  panTo,
  updateFlight,
  world,
} from "./input/camera";
import { attachKeyboard } from "./input/keyboard";
import { attachPointerInput } from "./input/pointer";
import { trafficShare } from "./generator/traffic";
import { CityRenderer } from "./render/draw";
import { createMainCard } from "./ui/card";
import { closestFrom, context2d, requireElement } from "./ui/dom";
import { isMobile } from "./ui/device";
import { openHelp, openLinkList, resetDialogs } from "./ui/dialogs";
import { onMarkerMouseDown, syncEditMode, toggleEditMode } from "./ui/editMode";
import {
  createPlaceMarker,
  getMainCardBounds,
  makeExclusionTest,
  relabelMarkers,
  updateMarkerPositions,
} from "./ui/markers";
import { applyDocumentTexts, onLanguageChange, toggleLanguage } from "./i18n";
import { initializeTheme, isDarkMode, toggleMode, updateToggleLabel } from "./ui/theme";
import { onReducedMotionChange, prefersReducedMotion } from "./ui/motion";

scheduleAnalytics();

const canvas = requireElement("#map", HTMLCanvasElement);
const ctx = context2d(canvas, { alpha: true });
const markersEl = requireElement("#markers", HTMLElement);

requireElement("#year", HTMLElement).innerText = new Date().getFullYear().toString();

const renderer = new CityRenderer(ctx);
let dpr = 1;
let city: City;
let markerPositions: Array<{ x: number; y: number }> = [];

function resize() {
  dpr = Math.max(1, Math.floor(window.devicePixelRatio || 1));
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

const cardActions = () => ({
  onRecreate: recreate,
  onToggleMode: toggleMode,
  onToggleEdit: toggleEdit,
  onShowList: openLinkList,
  onShowHelp: openHelp,
  onToggleLanguage: toggleLanguage,
});

function placeMarkers(seed: number) {
  markersEl.innerHTML = "";
  markersEl.appendChild(createMainCard(cardActions()));

  const main = getMainCardBounds(world.width, world.height);
  const anchor = { x: main.centerX, y: main.centerY };
  const positions = placeMarkerPositions({
    roads: city.roads,
    count: PLACES.length,
    viewport: {
      minX: (world.width - window.innerWidth) / 2,
      maxX: (world.width + window.innerWidth) / 2,
      minY: (world.height - window.innerHeight) / 2,
      maxY: (world.height + window.innerHeight) / 2,
    },
    // On phones every marker must be on screen; elsewhere one may peek in.
    padding: window.innerWidth <= 600 ? -48 : CFG.markerPadding,
    minDistance: CFG.markerMinDistance,
    anchors: [anchor],
    isExcluded: makeExclusionTest(world.width, world.height),
    rng: mulberry32(seed ^ 0x9e3779b9),
  });

  markerPositions = [anchor];
  positions.forEach((pos, i) => {
    const place = PLACES[i];
    if (!pos || !place) return;
    markerPositions.push(pos);
    const el = createPlaceMarker(place, pos);
    if (!isMobile) el.addEventListener("mousedown", onMarkerMouseDown);
    markersEl.appendChild(el);
  });

  // Labels keep clear of the card and the link markers.
  renderer.setAvoid(markerPositions);
  updateToggleLabel();
  syncEditMode(markersEl);
}

function generateAll(seed = randomSeed()) {
  city = generateCity({ width: world.width, height: world.height, seed });
  city.traffic.share = trafficShare();
  placeMarkers(seed);
}

function recreate() {
  generateAll();
  flyToFit(markerPositions, prefersReducedMotion());
  requestRedraw();
}

// ====== DRAW LOOP ======
// With reduced motion nothing moves on its own, so a frame is only drawn
// when the camera, the city or the theme changed.
const lastCamera = { x: NaN, y: NaN, zoom: NaN };
let needsRedraw = true;
let lastDark = true;
let lastFrame = 0;
/** Animation clock; only runs while motion is allowed. */
let motionTime = 0;

function requestRedraw() {
  needsRedraw = true;
}

function frame(now: number) {
  // Cap the step so a tab coming back from the background does not jump.
  const elapsed = lastFrame ? Math.min(100, now - lastFrame) : 0;
  lastFrame = now;
  updateFlight(now);

  const cameraMoved =
    camera.x !== lastCamera.x || camera.y !== lastCamera.y || camera.zoom !== lastCamera.zoom;
  if (cameraMoved) {
    Object.assign(lastCamera, camera);
    updateMarkerPositions(markersEl);
  }

  const dark = isDarkMode();
  const animate = !prefersReducedMotion();
  if (animate || cameraMoved || needsRedraw || isFlying() || dark !== lastDark) {
    if (animate) {
      motionTime += elapsed;
      stepCity(city, elapsed);
    }
    renderer.render(
      city,
      { ...camera, width: window.innerWidth, height: window.innerHeight },
      dark,
      motionTime,
      dpr,
    );
    needsRedraw = false;
    lastDark = dark;
  }

  requestAnimationFrame(frame);
}

/**
 * Keeps a link marker that receives keyboard focus on screen: pans just far
 * enough to bring it inside the viewport (centring it would hide it behind
 * the profile card).
 */
function revealFocusedMarker(e: FocusEvent) {
  const marker = closestFrom(e.target, ".marker:not(.main)");
  if (!marker) return;
  const rect = marker.getBoundingClientRect();
  const margin = 40;
  const shift = (start: number, end: number, size: number) =>
    start < margin ? margin - start : end > size - margin ? size - margin - end : 0;
  const dx = shift(rect.left, rect.right, window.innerWidth);
  const dy = shift(rect.top, rect.bottom, window.innerHeight);
  if (dx || dy) panTo(camera.x + dx, camera.y + dy);
}

/**
 * After a language switch: new card and dialogs, re-labelled markers. The
 * map and the marker positions stay; focus returns to the language button.
 */
function relabel() {
  const hadFocus = document.activeElement?.id === "btn-lang";
  markersEl.querySelector(".marker.main")?.replaceWith(createMainCard(cardActions()));
  relabelMarkers(markersEl);
  resetDialogs();
  updateToggleLabel();
  syncEditMode(markersEl);
  if (hadFocus) document.getElementById("btn-lang")?.focus();
}

// ====== INIT ======
function init() {
  document.documentElement.classList.toggle("is-mobile", isMobile);
  applyDocumentTexts();
  onLanguageChange(relabel);
  initializeTheme();
  resize();
  generateAll();
  flyToFit(markerPositions, prefersReducedMotion());
  requestAnimationFrame(frame);

  window.addEventListener("resize", () => {
    resize();
    generateAll();
    requestRedraw();
  });
  onReducedMotionChange(requestRedraw);
  // Rush hour and quiet nights: follow the clock while the page stays open.
  setInterval(() => {
    city.traffic.share = trafficShare();
  }, 60_000);

  markersEl.addEventListener("focusin", revealFocusedMarker);
  attachKeyboard({
    recreate,
    toggleMode,
    toggleEdit,
    showList: openLinkList,
    showHelp: openHelp,
    toggleLanguage,
  });
  attachPointerInput(canvas);
}

init();
