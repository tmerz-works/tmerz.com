export interface KeyActions {
  recreate: () => void;
  toggleMode: () => void;
  toggleEdit: () => void;
}

/** Global shortcuts: R recreate, M dark/light, E edit markers. */
export function attachKeyboard(actions: KeyActions) {
  window.addEventListener("keydown", (e) => {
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
    }
  });
}
