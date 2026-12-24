import { ICONS } from "../content/icons";
import { iconOf, isExternal, PLACES, type Place } from "../content/places";
import type { Point } from "../generator/geometry";
import { dist } from "../generator/geometry";
import { localized, t } from "../i18n";
import { camera, worldToScreen } from "../input/camera";

const DRAG_HANDLE = `
  <div class="drag-handle" aria-hidden="true">
    <svg width="18" height="18" viewBox="0 0 24 24" fill="none" xmlns="http://www.w3.org/2000/svg">
      <path d="M12 2L12 22M12 2L9 5M12 2L15 5M12 22L9 19M12 22L15 19M2 12L22 12M2 12L5 9M2 12L5 15M22 12L19 9M22 12L19 15" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"/>
    </svg>
  </div>`;

/** Accessible name of a place's link, in the current language. */
function linkLabel(place: Place): string {
  const title = localized(place.title);
  return isExternal(place) ? `${title} ${t("marker.newTab")}` : title;
}

/** Creates the marker of a place at a world position. */
export function createPlaceMarker(place: Place, pos: Point): HTMLElement {
  const el = document.createElement("div");
  el.className = `marker marker-${place.kind}`;
  el.dataset.place = place.id;
  el.dataset.worldX = pos.x.toString();
  el.dataset.worldY = pos.y.toString();
  el.innerHTML = `
    ${DRAG_HANDLE}
    <div class="tooltip" aria-hidden="true"></div>
    <a href="${place.url}"${isExternal(place) ? ' target="_blank" rel="noopener"' : ""}>
      <div class="pin">
        <div class="pin-icon">${ICONS[iconOf(place)]}</div>
      </div>
    </a>`;
  labelMarker(el, place);
  positionMarker(el);
  return el;
}

function labelMarker(el: HTMLElement, place: Place) {
  el.querySelector(".tooltip")!.textContent = localized(place.title);
  el.querySelector("a")!.setAttribute("aria-label", linkLabel(place));
}

/** Re-labels all markers after a language switch (positions stay). */
export function relabelMarkers(container: HTMLElement) {
  container.querySelectorAll<HTMLElement>(".marker[data-place]").forEach((el) => {
    const place = PLACES.find((p) => p.id === el.dataset.place);
    if (place) labelMarker(el, place);
  });
}

/** Places a marker element on screen from its stored world position. */
export function positionMarker(el: HTMLElement) {
  const x = parseFloat(el.dataset.worldX || "");
  const y = parseFloat(el.dataset.worldY || "");
  if (isNaN(x) || isNaN(y)) return;
  const s = worldToScreen(x, y);
  el.style.left = `${s.x}px`;
  el.style.top = `${s.y}px`;
  el.style.transform = `translate(-50%, -100%) scale(${camera.zoom})`;
}

export function updateMarkerPositions(container: HTMLElement) {
  container.querySelectorAll<HTMLElement>(".marker:not(.main)").forEach(positionMarker);
}

// ---- Areas covered by UI, where markers must not be placed ----

function getPinSize() {
  return (
    parseInt(getComputedStyle(document.documentElement).getPropertyValue("--pin-size").trim()) || 68
  );
}

function getLegendBounds() {
  const legendEl = document.querySelector(".legend");
  if (!legendEl) return null;
  const rect = legendEl.getBoundingClientRect();
  // Hidden on phones: nothing to keep clear of.
  if (rect.width === 0) return null;
  const padding = 10;
  return {
    left: rect.left - padding,
    right: rect.right + padding,
    top: rect.top - padding,
    bottom: rect.bottom + padding,
  };
}

/**
 * The centred profile card in world space, as a rectangle grown by the
 * size of a marker: markers hang above their point, so the rectangle
 * reaches further down than up.
 */
export function getMainCardBounds(mapWidth: number, mapHeight: number) {
  const centerX = mapWidth / 2;
  const centerY = mapHeight / 2;
  const cardEl = document.querySelector(".card");
  const rect = cardEl?.getBoundingClientRect();
  const halfW = rect ? rect.width / 2 : 300;
  const halfH = rect ? rect.height / 2 : 250;
  const pin = getPinSize();
  const gap = Math.max(16, pin / 2);

  return {
    centerX,
    centerY,
    left: centerX - halfW - pin / 2 - gap,
    right: centerX + halfW + pin / 2 + gap,
    top: centerY - halfH - gap,
    bottom: centerY + halfH + pin + gap,
  };
}

/**
 * Returns a test for world points covered by the card or the legend in the
 * initial, centred view. The legend is measured on screen and shifted into
 * world space by the initial camera offset.
 */
export function makeExclusionTest(mapWidth: number, mapHeight: number) {
  const main = getMainCardBounds(mapWidth, mapHeight);
  const legend = getLegendBounds();
  const markerRadius = getPinSize() / 2;
  const offsetX = (mapWidth - window.innerWidth) / 2;
  const offsetY = (mapHeight - window.innerHeight) / 2;

  return (x: number, y: number) => {
    if (x > main.left && x < main.right && y > main.top && y < main.bottom) return true;
    if (!legend) return false;
    const cx = Math.max(legend.left + offsetX, Math.min(x, legend.right + offsetX));
    const cy = Math.max(legend.top + offsetY, Math.min(y, legend.bottom + offsetY));
    return dist(x, y, cx, cy) < markerRadius + 10;
  };
}
