/**
 * Language: German or English. Without a choice the browser's preferred
 * languages decide (German if German comes first among de/en, else English).
 * The switch (S or the button) stores the choice. index.html applies the
 * same rule to <html lang> in an inline script before the first paint.
 */
import { isStringKey, STRINGS, type Lang, type StringKey } from "./strings";

export type { Lang, StringKey };

const CHOICE_KEY = "lang-choice";

/** A text in both languages, or one text used for both. */
export type Localized = string | Record<Lang, string>;

/** Picks the page language from a stored choice and the browser's languages. */
export function detectLanguage(stored: string | null, preferred: readonly string[]): Lang {
  if (stored === "de" || stored === "en") return stored;
  for (const tag of preferred) {
    if (typeof tag !== "string") continue;
    const base = tag.toLowerCase().split("-")[0];
    if (base === "de" || base === "en") return base;
  }
  return "en";
}

function storedChoice(): string | null {
  try {
    return localStorage.getItem(CHOICE_KEY);
  } catch {
    return null;
  }
}

function browserLanguages(): readonly string[] {
  if (typeof navigator === "undefined") return [];
  // Typed as always present, but missing outside browsers (e.g. in tests).
  // oxlint-disable-next-line typescript/no-unnecessary-condition
  return navigator.languages?.length ? navigator.languages : [navigator.language];
}

let lang: Lang = detectLanguage(storedChoice(), browserLanguages());

const listeners: Array<() => void> = [];

export function getLanguage(): Lang {
  return lang;
}

export function t(key: StringKey): string {
  return STRINGS[lang][key];
}

export function localized(value: Localized): string {
  return typeof value === "string" ? value : value[lang];
}

/** Calls fn after every language switch. */
export function onLanguageChange(fn: () => void) {
  listeners.push(fn);
}

/** Texts in index.html marked with data-i18n, plus <html lang>, title and description. */
export function applyDocumentTexts() {
  document.documentElement.lang = lang;
  document.title = t("meta.title");
  document
    .querySelector('meta[name="description"]')
    ?.setAttribute("content", t("meta.description"));
  document.querySelectorAll<HTMLElement>("[data-i18n]").forEach((el) => {
    const key = el.dataset.i18n;
    if (key && isStringKey(key)) el.textContent = t(key);
  });
}

export function setLanguage(next: Lang) {
  lang = next;
  try {
    localStorage.setItem(CHOICE_KEY, next);
  } catch {
    // storage unavailable: the choice lasts for this visit only
  }
  applyDocumentTexts();
  for (const fn of listeners) fn();
}

export function toggleLanguage() {
  setLanguage(lang === "de" ? "en" : "de");
}
