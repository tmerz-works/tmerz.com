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
      const [t0, t1] = [e.touches[0], e.touches[1]];
      if (e.touches.length === 2 && t0 && t1) {
        stopFlight();
        isPanning = false;
        lastPinchDistance = pinchDistance(t0, t1);
      } else if (e.touches.length === 1 && t0) {
        beginPan(t0.clientX, t0.clientY);
      }
    },
    { passive: false },
  );

  canvas.addEventListener(
    "touchmove",
    (e) => {
      const [t0, t1] = [e.touches[0], e.touches[1]];
      if (e.touches.length === 2 && t0 && t1) {
        e.preventDefault();
        const d = pinchDistance(t0, t1);
        if (lastPinchDistance > 0) {
          const rect = canvas.getBoundingClientRect();
          const cx = (t0.clientX + t1.clientX) / 2 - rect.left;
          const cy = (t0.clientY + t1.clientY) / 2 - rect.top;
          zoomAt(cx, cy, d / lastPinchDistance);
        }
        lastPinchDistance = d;
      } else if (e.touches.length === 1 && t0 && isPanning) {
        e.preventDefault();
        panTo(
          cameraStart.x + t0.clientX - dragStart.x,
          cameraStart.y + t0.clientY - dragStart.y,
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
