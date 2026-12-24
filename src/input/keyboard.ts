import { isDialogOpen } from "../ui/dialogs";
import { camera, panTo, zoomAt } from "./camera";

export interface KeyActions {
  recreate: () => void;
  toggleMode: () => void;
  toggleEdit: () => void;
  showList: () => void;
  showHelp: () => void;
  toggleLanguage: () => void;
}

const PAN_STEP = 80;

/**
 * Global shortcuts. Ignored with Ctrl/Cmd/Alt (so browser shortcuts such as
 * Ctrl+R still work), while a dialog is open, and while typing in a field.
 */
export function attachKeyboard(actions: KeyActions) {
  window.addEventListener("keydown", (e) => {
    if (e.ctrlKey || e.metaKey || e.altKey || e.defaultPrevented) return;
    if (isDialogOpen()) return;
    if (
      e.target instanceof Element &&
      e.target.closest("input, textarea, select, [contenteditable]")
    )
      return;

    const cx = window.innerWidth / 2;
    const cy = window.innerHeight / 2;
    let handled = true;

    switch (e.key) {
      case "ArrowLeft":
        panTo(camera.x + PAN_STEP, camera.y);
        break;
      case "ArrowRight":
        panTo(camera.x - PAN_STEP, camera.y);
        break;
      case "ArrowUp":
        panTo(camera.x, camera.y + PAN_STEP);
        break;
      case "ArrowDown":
        panTo(camera.x, camera.y - PAN_STEP);
        break;
      case "+":
      case "=":
        zoomAt(cx, cy, 1.2);
        break;
      case "-":
      case "_":
        zoomAt(cx, cy, 1 / 1.2);
        break;
      case "?":
        actions.showHelp();
        break;
      default:
        switch (e.key.toLowerCase()) {
          case "r":
            actions.recreate();
            break;
          case "m":
            actions.toggleMode();
            break;
          case "e":
            actions.toggleEdit();
            break;
          case "l":
            actions.showList();
            break;
          case "s":
            actions.toggleLanguage();
            break;
          default:
            handled = false;
        }
    }

    if (handled) e.preventDefault();
  });
}
