/** Dark/light mode, stored in localStorage. */

const STORAGE_KEY = "theme-mode";
let dark = true;

export function isDarkMode() {
  return dark;
}

function apply(isDark: boolean) {
  dark = isDark;
  document.documentElement.classList.toggle("light-mode", !isDark);
  localStorage.setItem(STORAGE_KEY, isDark ? "dark" : "light");
  updateToggleLabel();
}

export function initializeTheme() {
  const saved = localStorage.getItem(STORAGE_KEY);
  if (saved === "light" || saved === "dark") {
    apply(saved === "dark");
  } else {
    apply(window.matchMedia("(prefers-color-scheme: dark)").matches);
  }
}

export function toggleMode() {
  apply(!dark);
}

/** The toggle shows the mode it will switch to. */
export function updateToggleLabel() {
  const label = document.getElementById("mode-toggle-text");
  if (label) label.textContent = dark ? "Light Mode" : "Dark Mode";
}
