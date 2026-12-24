/** Desktop-only mode for dragging link markers around. */
import { t } from "../i18n";
import { camera } from "../input/camera";
import { isDarkMode } from "./theme";
import { isMobile } from "./device";
import { positionMarker } from "./markers";

let editing = false;
let dragged: HTMLElement | null = null;
const dragStart = { x: 0, y: 0 };
const worldStart = { x: 0, y: 0 };

export function isDraggingMarker() {
  return dragged !== null;
}

export function toggleEditMode(container: HTMLElement) {
  if (isMobile) return;
  editing = !editing;
  syncEditMode(container);
}

/** Applies the current edit state to the button and markers (e.g. after a rebuild). */
export function syncEditMode(container: HTMLElement) {
  const label = document.getElementById("edit-mode-text");
  const btn = document.getElementById("btn-edit-mode") as HTMLButtonElement | null;
  if (label) label.textContent = t(editing ? "card.editDone" : "card.edit");
  if (btn) {
    btn.setAttribute("aria-pressed", String(editing));
    if (editing) {
      btn.style.background = isDarkMode()
        ? "rgba(101, 245, 255, 0.15)"
        : "rgba(80, 150, 255, 0.2)";
      btn.style.borderColor = isDarkMode()
        ? "rgba(101, 245, 255, 0.4)"
        : "rgba(80, 150, 255, 0.5)";
    } else {
      btn.style.background = "";
      btn.style.borderColor = "";
    }
  }

  container
    .querySelectorAll(".marker:not(.main)")
    .forEach((m) => m.classList.toggle("edit-mode", editing));
}

/** Attach to each link marker (desktop only). */
export function onMarkerMouseDown(e: MouseEvent) {
  if (!editing || isMobile) return;
  const marker = (e.target as HTMLElement).closest(
    ".marker:not(.main)",
  ) as HTMLElement | null;
  if (!marker) return;

  // Stop link navigation and text selection
  e.preventDefault();
  e.stopPropagation();

  dragged = marker;
  dragStart.x = e.clientX;
  dragStart.y = e.clientY;
  worldStart.x = parseFloat(marker.dataset.worldX || "0");
  worldStart.y = parseFloat(marker.dataset.worldY || "0");
  marker.style.opacity = "0.7";
}

export function onMarkerMouseMove(e: MouseEvent) {
  if (!dragged || !editing) return;
  dragged.dataset.worldX = (worldStart.x + (e.clientX - dragStart.x) / camera.zoom).toString();
  dragged.dataset.worldY = (worldStart.y + (e.clientY - dragStart.y) / camera.zoom).toString();
  positionMarker(dragged);
}

export function onMarkerMouseUp() {
  if (!dragged) return;
  dragged.style.opacity = "";
  dragged = null;
}
