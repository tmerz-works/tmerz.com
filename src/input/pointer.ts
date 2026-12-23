/** Mouse, wheel and touch input for panning and zooming the map. */
import {
  isDraggingMarker,
  onMarkerMouseMove,
  onMarkerMouseUp,
} from "../ui/editMode";
import { camera, panTo, stopFlight, zoomAt } from "./camera";

let isPanning = false;
const dragStart = { x: 0, y: 0 };
const cameraStart = { x: 0, y: 0 };
let lastPinchDistance = 0;

function beginPan(x: number, y: number) {
  stopFlight();
  isPanning = true;
  dragStart.x = x;
  dragStart.y = y;
  cameraStart.x = camera.x;
  cameraStart.y = camera.y;
}

function pinchDistance(a: Touch, b: Touch) {
  return Math.hypot(b.clientX - a.clientX, b.clientY - a.clientY);
}

export function attachPointerInput(canvas: HTMLCanvasElement) {
  canvas.style.cursor = "grab";

  canvas.addEventListener("mousedown", (e) => {
    if (isDraggingMarker() || e.target !== canvas) return;
    beginPan(e.clientX, e.clientY);
    canvas.style.cursor = "grabbing";
  });

  window.addEventListener("mousemove", (e) => {
    if (isDraggingMarker()) {
      onMarkerMouseMove(e);
      return;
    }
    if (!isPanning) return;
    panTo(
      cameraStart.x + e.clientX - dragStart.x,
      cameraStart.y + e.clientY - dragStart.y,
    );
  });

  window.addEventListener("mouseup", () => {
    onMarkerMouseUp();
    isPanning = false;
    canvas.style.cursor = "grab";
  });

  canvas.addEventListener(
    "wheel",
    (e) => {
      e.preventDefault();
      const rect = canvas.getBoundingClientRect();
      zoomAt(e.clientX - rect.left, e.clientY - rect.top, e.deltaY > 0 ? 0.9 : 1.1);
    },
    { passive: false },
  );

  canvas.addEventListener(
    "touchstart",
    (e) => {
      if (e.target !== canvas) return;
      if (e.touches.length === 2) {
        stopFlight();
        isPanning = false;
        lastPinchDistance = pinchDistance(e.touches[0], e.touches[1]);
      } else if (e.touches.length === 1) {
        beginPan(e.touches[0].clientX, e.touches[0].clientY);
      }
    },
    { passive: false },
  );

  canvas.addEventListener(
    "touchmove",
    (e) => {
      if (e.touches.length === 2) {
        e.preventDefault();
        const d = pinchDistance(e.touches[0], e.touches[1]);
        if (lastPinchDistance > 0) {
          const rect = canvas.getBoundingClientRect();
          const cx = (e.touches[0].clientX + e.touches[1].clientX) / 2 - rect.left;
          const cy = (e.touches[0].clientY + e.touches[1].clientY) / 2 - rect.top;
          zoomAt(cx, cy, d / lastPinchDistance);
        }
        lastPinchDistance = d;
      } else if (e.touches.length === 1 && isPanning) {
        e.preventDefault();
        panTo(
          cameraStart.x + e.touches[0].clientX - dragStart.x,
          cameraStart.y + e.touches[0].clientY - dragStart.y,
        );
      }
    },
    { passive: false },
  );

  canvas.addEventListener("touchend", (e) => {
    if (e.touches.length < 2) lastPinchDistance = 0;
    if (e.touches.length === 0) isPanning = false;
  });
}
