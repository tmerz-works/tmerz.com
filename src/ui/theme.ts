/**
 * Dark/light mode. Without a choice of the visitor the page follows the time
 * of day: dark (night) from 19:00 to 7:00 local time, light during the day.
 * Pressing M or the button stores a choice that wins from then on.
 * index.html applies the same rule in an inline script to avoid a flash.
 */

import { t } from "../i18n";

const CHOICE_KEY = "theme-choice";
/** Older versions saved the mode on every visit, not only on a choice. */
const LEGACY_KEY = "theme-mode";
const NIGHT_FROM = 19;
const NIGHT_UNTIL = 7;

let dark = true;

export function isDarkMode() {
  return dark;
}

export function isNightTime(date = new Date()) {
  const h = date.getHours();
  return h >= NIGHT_FROM || h < NIGHT_UNTIL;
}

function storedChoice(): "dark" | "light" | null {
  try {
    const v = localStorage.getItem(CHOICE_KEY);
    return v === "dark" || v === "light" ? v : null;
  } catch {
    return null;
  }
}

function apply(isDark: boolean) {
  dark = isDark;
  document.documentElement.classList.toggle("light-mode", !isDark);
  updateToggleLabel();
}

export function initializeTheme() {
  try {
    localStorage.removeItem(LEGACY_KEY);
  } catch {
    // storage unavailable: nothing to clean up
  }
  const choice = storedChoice();
  apply(choice ? choice === "dark" : isNightTime());

  // Follow sunset/sunrise while the page stays open
  setInterval(() => {
    if (!storedChoice()) {
      const night = isNightTime();
      if (night !== dark) apply(night);
    }
  }, 60_000);
}

export function toggleMode() {
  apply(!dark);
  try {
    localStorage.setItem(CHOICE_KEY, dark ? "dark" : "light");
  } catch {
    // storage unavailable: the choice lasts for this visit only
  }
}

/** The toggle shows the mode it will switch to. */
export function updateToggleLabel() {
  const label = document.getElementById("mode-toggle-text");
  if (label) label.textContent = t(dark ? "card.toLight" : "card.toDark");
}
